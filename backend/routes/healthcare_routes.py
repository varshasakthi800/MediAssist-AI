
import json
import math
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from fastapi import APIRouter, HTTPException, Query


router = APIRouter(
    prefix="/healthcare",
    tags=["Healthcare Directory"]
)

# Public OpenStreetMap services.
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"

OVERPASS_SERVERS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

# Identify the application when accessing public services.
USER_AGENT = "MediAssistAI/1.0 (healthcare directory)"

# Search radii in metres.
SEARCH_RADII = [5000, 10000, 15000]

# In-memory cache: successful results are retained for 6 hours.
CACHE_TTL = 6 * 60 * 60
cache = {}

# Protect cache and Nominatim request timing.
cache_lock = threading.Lock()
geocoding_lock = threading.Lock()
last_geocoding_time = 0.0


def get_cached(key):
    with cache_lock:
        item = cache.get(key)

        if item and time.time() - item["time"] < CACHE_TTL:
            return item["data"]

        if item:
            cache.pop(key, None)

    return None


def save_cache(key, data):
    with cache_lock:
        cache[key] = {
            "time": time.time(),
            "data": data,
        }


def get_coordinates(location: str):
    global last_geocoding_time

    # Nominatim public service requires limited request frequency.
    with geocoding_lock:
        elapsed = time.time() - last_geocoding_time

        if elapsed < 1:
            time.sleep(1 - elapsed)

        parameters = urlencode({
            "q": location,
            "format": "jsonv2",
            "limit": 1,
        })

        request = Request(
            f"{NOMINATIM_URL}?{parameters}",
            headers={
                "User-Agent": USER_AGENT,
                "Accept": "application/json",
            },
        )

        try:
            with urlopen(request, timeout=20) as response:
                data = json.loads(response.read().decode("utf-8"))

            last_geocoding_time = time.time()

        except (HTTPError, URLError, TimeoutError, ValueError):
            raise HTTPException(
                status_code=503,
                detail="Location search is temporarily unavailable."
            )

    if not data:
        raise HTTPException(
            status_code=404,
            detail="Location not found. Try entering a full city or district name."
        )

    return float(data[0]["lat"]), float(data[0]["lon"])


def calculate_distance(lat1, lon1, lat2, lon2):
    earth_radius = 6371

    lat1 = math.radians(lat1)
    lat2 = math.radians(lat2)

    latitude_difference = lat2 - lat1
    longitude_difference = math.radians(lon2 - lon1)

    a = (
        math.sin(latitude_difference / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(longitude_difference / 2) ** 2
    )

    return (
        2
        * earth_radius
        * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    )


def fetch_overpass_data(server, query):
    body = urlencode({"data": query}).encode("utf-8")

    request = Request(
        server,
        data=body,
        headers={
            "User-Agent": USER_AGENT,
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
        },
        method="POST",
    )

    with urlopen(request, timeout=45) as response:
        response_text = response.read().decode("utf-8")

    data = json.loads(response_text)

    if not isinstance(data, dict) or not isinstance(
        data.get("elements"), list
    ):
        raise ValueError("Invalid Overpass response.")

    return data["elements"]


def search_overpass(latitude, longitude, radius):
    query = f"""
    [out:json][timeout:40];
    (
      nwr["amenity"~"^(hospital|clinic|doctors|dentist)$"]
        (around:{radius},{latitude},{longitude});

      nwr["healthcare"]
        (around:{radius},{latitude},{longitude});
    );
    out center tags;
    """

    last_error = None

    for server in OVERPASS_SERVERS:
        for attempt in range(2):
            try:
                return fetch_overpass_data(server, query)

            except (
                HTTPError,
                URLError,
                TimeoutError,
                ValueError,
                json.JSONDecodeError,
            ) as error:
                last_error = error

                # Exponential backoff: 1 second.
                if attempt == 0:
                    time.sleep(1)

    raise RuntimeError(
        "All healthcare data servers are temporarily unavailable."
    ) from last_error


def format_places(elements, latitude, longitude):
    unique_places = {}

    for element in elements:
        tags = element.get("tags") or {}

        coordinates = element.get("center") or element

        lat = coordinates.get("lat")
        lon = coordinates.get("lon")

        if lat is None or lon is None:
            continue

        lat = float(lat)
        lon = float(lon)

        category = (
            tags.get("amenity")
            or tags.get("healthcare")
            or "Healthcare facility"
        )

        address_parts = [
            tags.get("addr:housenumber"),
            tags.get("addr:street"),
            tags.get("addr:suburb"),
            tags.get("addr:city"),
            tags.get("addr:state"),
        ]

        address = ", ".join(
            part for part in address_parts if part
        ) or "Address not listed"

        place_id = element.get("id")

        place = {
            "id": place_id,
            "name": (
                tags.get("name")
                or tags.get("name:en")
                or "Unnamed healthcare facility"
            ),
            "latitude": lat,
            "longitude": lon,
            "category": category,
            "address": address,
            "distance_km": round(
                calculate_distance(
                    latitude,
                    longitude,
                    lat,
                    lon,
                ),
                2,
            ),
        }

        unique_places[place_id] = place

    return sorted(
        unique_places.values(),
        key=lambda place: place["distance_km"],
    )


@router.get("/search")
def search_healthcare(
    location: str = Query(min_length=2, max_length=200)
):
    normalized_location = location.strip().lower()

    if not normalized_location:
        raise HTTPException(
            status_code=400,
            detail="Please enter a location."
        )

    # Reuse complete cached search results.
    cache_key = f"healthcare:{normalized_location}"

    cached_result = get_cached(cache_key)

    if cached_result is not None:
        return cached_result

    latitude, longitude = get_coordinates(location.strip())

    last_error = None

    # Search progressively larger areas.
    for radius in SEARCH_RADII:
        radius_key = (
            f"healthcare:{round(latitude, 4)}:"
            f"{round(longitude, 4)}:{radius}"
        )

        elements = get_cached(radius_key)

        if elements is None:
            try:
                elements = search_overpass(
                    latitude,
                    longitude,
                    radius,
                )

                save_cache(radius_key, elements)

            except RuntimeError as error:
                last_error = error
                continue

        places = format_places(
            elements,
            latitude,
            longitude,
        )

        if places:
            result = {
                "location": location,
                "latitude": latitude,
                "longitude": longitude,
                "search_radius_km": radius // 1000,
                "total_results": len(places),
                "places": places,
            }

            save_cache(cache_key, result)
            return result

    if last_error:
        raise HTTPException(
            status_code=503,
            detail=(
                "Healthcare directory is temporarily unavailable. "
                "Please try again later."
            ),
        )

    result = {
        "location": location,
        "latitude": latitude,
        "longitude": longitude,
        "search_radius_km": 15,
        "total_results": 0,
        "places": [],
    }

    save_cache(cache_key, result)

    return result
