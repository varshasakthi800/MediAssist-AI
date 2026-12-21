
import axios from "axios";

export const VAPID_PUBLIC_KEY =
  import.meta.env.VITE_VAPID_PUBLIC_KEY ||
  "BHgEg_m7dhD9Ok6w8T7LLtiUTVXTAFBxy8bKfsulKL6Bh6LamX53bm-4AFBjSRdyQipze5xzTAhLDx_SkqjoRDk";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000",
  timeout: 120000,
});

// Attach the current session's JWT to API requests.
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("mediassist_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Notification response type.
export type NotificationItem = {
  id: number;
  user_id: number;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
};

// Notification API operations.
export const notificationApi = {
  getAll: () =>
    api.get<NotificationItem[]>("/notifications"),

  getUnreadCount: () =>
    api.get<{ unread_count: number }>(
      "/notifications/unread-count"
    ),

  create: (notification: {
    title: string;
    message: string;
    notification_type?: string;
  }) =>
    api.post<NotificationItem>(
      "/notifications",
      notification
    ),

  update: (
    notificationId: number,
    updates: { is_read: boolean }
  ) =>
    api.patch<NotificationItem>(
      `/notifications/${notificationId}`,
      updates
    ),

  markAllAsRead: () =>
    api.patch("/notifications/mark-all-read"),

  delete: (notificationId: number) =>
    api.delete(`/notifications/${notificationId}`),

  deleteAll: () =>
    api.delete("/notifications"),
};

// Web Push subscription types.
export type PushSubscriptionPayload = {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
};

// Web Push API operations.
export const pushApi = {
  subscribe: (subscription: PushSubscriptionPayload) =>
    api.post("/push/subscribe", subscription),

  unsubscribe: (endpoint: string) =>
    api.delete("/push/unsubscribe", {
      params: { endpoint },
    }),
};

// Appointment API operations.
export const appointmentApi = {
  getAll: () => api.get("/appointments"),

  create: (appointment: {
    doctor_name?: string | null;
    hospital_name: string;
    speciality?: string | null;
    appointment_date: string;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    notes?: string | null;
    booking_type?: "manual" | "demo" | "external";
    reminder_minutes?: number;
  }) => api.post("/appointments", appointment),

  update: (
    appointmentId: number,
    updates: Record<string, unknown>
  ) => api.put(`/appointments/${appointmentId}`, updates),

  delete: (appointmentId: number) =>
    api.delete(`/appointments/${appointmentId}`),
};

// Healthcare directory response types.
export type HealthcarePlace = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  category: string;
  address: string;
  distance_km: number;
};

export type HealthcareSearchResponse = {
  location: string;
  latitude: number;
  longitude: number;
  search_radius_km: number;
  total_results: number;
  places: HealthcarePlace[];
};

// Healthcare directory API operations.
export const healthcareApi = {
  search: (location: string) =>
    api.get<HealthcareSearchResponse>(
      "/healthcare/search",
      {
        params: { location },
      }
    ),
};

export default api;
