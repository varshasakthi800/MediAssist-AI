
import { useState, useEffect, useMemo } from "react";
import axios from "axios";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";
import {
  Search,
  MapPin,
  Hospital,
  RefreshCw,
  SlidersHorizontal,
  Navigation,
} from "lucide-react";
import "leaflet/dist/leaflet.css";

import {
  healthcareApi,
  type HealthcarePlace,
} from "../services/api";

type Coordinates = {
  latitude: number;
  longitude: number;
};

type CategoryFilter =
  | "all"
  | "hospital"
  | "clinic"
  | "pharmacy"
  | "centre";

const DEFAULT_LOCATION: Coordinates = {
  latitude: 11.0168,
  longitude: 76.9558,
};

const FILTERS: {
  value: CategoryFilter;
  label: string;
}[] = [
  { value: "all", label: "All facilities" },
  { value: "hospital", label: "Hospitals" },
  { value: "clinic", label: "Clinics" },
  { value: "pharmacy", label: "Pharmacies" },
  { value: "centre", label: "Healthcare centres" },
];

function normalizeCategory(category: string): CategoryFilter {
  const value = category.toLowerCase();

  if (value.includes("hospital")) return "hospital";
  if (value.includes("clinic") || value.includes("doctors")) {
    return "clinic";
  }
  if (value.includes("pharmacy") || value.includes("chemist")) {
    return "pharmacy";
  }
  if (
    value.includes("centre") ||
    value.includes("center") ||
    value.includes("health")
  ) {
    return "centre";
  }

  return "all";
}

function MapUpdater({ center }: { center: Coordinates }) {
  const map = useMap();

  useEffect(() => {
    map.setView(
      [center.latitude, center.longitude],
      14,
      { animate: true }
    );
  }, [center, map]);

  return null;
}

function DoctorMap() {
  const [location, setLocation] = useState(
    "Coimbatore, Tamil Nadu, India"
  );

  const [center, setCenter] = useState(DEFAULT_LOCATION);

  const [places, setPlaces] = useState<HealthcarePlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [searchRadius, setSearchRadius] = useState(0);

  const [activeFilter, setActiveFilter] =
    useState<CategoryFilter>("all");

  const filteredPlaces = useMemo(() => {
    if (activeFilter === "all") return places;

    return places.filter(
      (place) => normalizeCategory(place.category) === activeFilter
    );
  }, [places, activeFilter]);

  const filterCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: places.length,
      hospital: 0,
      clinic: 0,
      pharmacy: 0,
      centre: 0,
    };

    places.forEach((place) => {
      const category = normalizeCategory(place.category);

      if (category !== "all") {
        counts[category]++;
      }
    });

    return counts;
  }, [places]);

  const searchHealthcarePlaces = async () => {
    if (!location.trim()) {
      setError("Please enter a city or location.");
      return;
    }

    setLoading(true);
    setError("");
    setPlaces([]);
    setSearched(false);
    setSearchRadius(0);
    setActiveFilter("all");

    try {
      const response = await healthcareApi.search(
        location.trim()
      );

      const data = response.data;

      setCenter({
        latitude: data.latitude,
        longitude: data.longitude,
      });

      setPlaces(data.places);
      setSearchRadius(data.search_radius_km);
      setSearched(true);

      if (data.total_results === 0) {
        setError(
          "No healthcare facilities were found within the searched radius. OpenStreetMap may have limited listings in this area. Try a nearby locality."
        );
      }
    } catch (err: unknown) {
      let errorMessage =
        "Unable to search healthcare facilities. Please try again.";

      if (axios.isAxiosError(err)) {
        const serverMessage = err.response?.data?.detail;

        if (typeof serverMessage === "string") {
          errorMessage = serverMessage;
        } else if (
          err.code === "ECONNABORTED" ||
          err.code === "ETIMEDOUT"
        ) {
          errorMessage =
            "The healthcare search took too long. Please try again.";
        } else if (!err.response) {
          errorMessage =
            "Unable to connect to MediAssist AI backend. Please check that the backend server is running.";
        }
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const showPlaceOnMap = (place: HealthcarePlace) => {
    setCenter({
      latitude: place.latitude,
      longitude: place.longitude,
    });
  };

  return (
    <div className="doctor-map-page">

      {/* SEARCH SECTION */}

      <div className="doctor-search-card">
        <div className="doctor-search-heading">
          <div>
            <h2>Find nearby healthcare facilities</h2>
            <p>
              Discover hospitals, clinics, pharmacies and
              healthcare centres around your preferred location.
            </p>
          </div>

          <div className="doctor-search-icon">
            <Hospital size={23} />
          </div>
        </div>

        <form
          className="doctor-search-form"
          onSubmit={(event) => {
            event.preventDefault();
            void searchHealthcarePlaces();
          }}
        >
          <div className="doctor-location-input">
            <MapPin size={18} />

            <input
              value={location}
              onChange={(event) =>
                setLocation(event.target.value)
              }
              placeholder="Enter city or location"
              aria-label="Search location"
            />
          </div>

          <button
            type="submit"
            className="primary-button"
            disabled={loading}
          >
            {loading ? (
              <RefreshCw size={17} className="spinning" />
            ) : (
              <Search size={17} />
            )}

            {loading ? "Searching..." : "Find nearby"}
          </button>
        </form>

        <p className="doctor-map-note">
          Searches progressively within 5 km, 10 km and
          15 km using OpenStreetMap community data.
          Results depend on available listings.
        </p>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div
          className="doctor-map-error"
          role="alert"
        >
          {error}
        </div>
      )}

      {/* CATEGORY FILTERS */}

      {searched && places.length > 0 && (
        <div className="doctor-filter-card">
          <div className="doctor-filter-heading">
            <SlidersHorizontal size={19} />
            <strong>Filter facilities</strong>
          </div>

          <div
            className="doctor-filter-buttons"
            role="group"
            aria-label="Filter healthcare facilities"
          >
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className={
                  activeFilter === filter.value
                    ? "doctor-filter-button active"
                    : "doctor-filter-button"
                }
                onClick={() => setActiveFilter(filter.value)}
                aria-pressed={activeFilter === filter.value}
              >
                {filter.label}
                <span>
                  {filterCounts[filter.value]}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* MAP AND RESULTS */}

      <div className="doctor-map-layout">

        <div className="doctor-map-container">
          <MapContainer
            key={`${center.latitude}-${center.longitude}`}
            center={[
              center.latitude,
              center.longitude,
            ]}
            zoom={13}
            scrollWheelZoom
            style={{
              height: "450px",
              width: "100%",
            }}
          >
            <MapUpdater center={center} />

            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* SEARCH LOCATION */}

            <CircleMarker
              center={[
                center.latitude,
                center.longitude,
              ]}
              radius={9}
              pathOptions={{
                color: "#2563eb",
                fillColor: "#3b82f6",
                fillOpacity: 0.9,
              }}
            >
              <Popup>
                Selected search location
              </Popup>
            </CircleMarker>

            {/* FILTERED HEALTHCARE MARKERS */}

            {filteredPlaces.map((place) => (
              <CircleMarker
                key={`${place.id}-${place.latitude}`}
                center={[
                  place.latitude,
                  place.longitude,
                ]}
                radius={8}
                pathOptions={{
                  color: "#15803d",
                  fillColor: "#22c55e",
                  fillOpacity: 0.85,
                }}
              >
                <Popup>
                  <strong>{place.name}</strong>
                  <br />
                  {place.category}
                  <br />
                  {place.address}
                  <br />
                  {place.distance_km} km away
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>

        {/* RESULTS LIST */}

        <div className="doctor-results-card">
          <div className="section-heading">
            <div>
              <h2>Nearby facilities</h2>

              <p>
                {searched
                  ? `${filteredPlaces.length} of ${places.length} facility/facilities shown`
                  : "Search a location to discover facilities."}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">
              <RefreshCw size={25} />
              <p>Searching healthcare directory...</p>
            </div>
          ) : filteredPlaces.length > 0 ? (
            <div className="doctor-results-list">
              {filteredPlaces.map((place) => (
                <div
                  className="doctor-result-item"
                  key={`${place.id}-${place.latitude}`}
                >
                  <div className="doctor-result-icon">
                    <Hospital size={19} />
                  </div>

                  <div>
                    <strong>{place.name}</strong>

                    <p>{place.category}</p>

                    <small>{place.address}</small>

                    <small>
                      {place.distance_km} km away
                    </small>

                    <button
                      type="button"
                      className="text-action"
                      onClick={() => showPlaceOnMap(place)}
                    >
                      <Navigation size={14} />
                      Show on map
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : searched && places.length > 0 ? (
            <div className="empty-state">
              <Hospital size={28} />
              <h2>No matching facilities</h2>
              <p>
                No facilities were found in this category.
                Try selecting another filter.
              </p>
            </div>
          ) : (
            <div className="empty-state">
              <MapPin size={28} />
              <h2>No facilities to display</h2>
              <p>
                {searched
                  ? "Try searching a nearby locality."
                  : "Search for a city to see available healthcare locations."}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* SEARCH INFORMATION */}

      {searched && places.length > 0 && (
        <p className="doctor-map-note">
          Search radius used: {searchRadius} km.
          Showing {filteredPlaces.length} of {places.length}
          available facilities. Results are based on
          OpenStreetMap community data.
        </p>
      )}

      {/* DISCLAIMER */}

      <p className="disclaimer">
        OpenStreetMap listings are community-maintained and
        are not verified medical recommendations. This
        directory does not confirm doctor qualifications,
        availability, consultation fees, or appointment slots.
        Always verify details directly with the facility.
      </p>
    </div>
  );
}

export default DoctorMap;
