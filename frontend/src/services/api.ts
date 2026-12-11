import axios, { AxiosError } from "axios";
import type {
  AuthResponse,
  Booking,
  EventCreatePayload,
  EventItem,
  EventSearchParams,
  EventUpdatePayload,
  User,
} from "../types";

const TOKEN_STORAGE_KEY = "eventsphere_token";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiError(error: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ detail?: string | Array<{ msg?: string }> }>;
    const detail = axiosErr.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0 && detail[0]?.msg) {
      return detail[0].msg;
    }
    if (axiosErr.message) {
      return axiosErr.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export const authApi = {
  async register(name: string, email: string, password: string): Promise<User> {
    const { data } = await apiClient.post<User>("/auth/register", {
      name,
      email,
      password,
    });
    return data;
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>("/auth/login", {
      email,
      password,
    });
    return data;
  },

  async getMe(): Promise<User> {
    const { data } = await apiClient.get<User>("/auth/me");
    return data;
  },
};

export const eventsApi = {
  async getUpcoming(): Promise<EventItem[]> {
    const { data } = await apiClient.get<EventItem[]>("/events");
    return data;
  },

  async getAllAdmin(): Promise<EventItem[]> {
    const { data } = await apiClient.get<EventItem[]>("/events/admin/all");
    return data;
  },

  async search(params: EventSearchParams): Promise<EventItem[]> {
    const cleanParams: Record<string, string> = {};
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        cleanParams[key] = String(val).trim();
      }
    });
    const { data } = await apiClient.get<EventItem[]>("/events/search", {
      params: cleanParams,
    });
    return data;
  },

  async getById(id: number): Promise<EventItem> {
    const { data } = await apiClient.get<EventItem>(`/events/${id}`);
    return data;
  },

  async create(payload: EventCreatePayload): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>("/events", payload);
    return data;
  },

  async update(id: number, payload: EventUpdatePayload): Promise<EventItem> {
    const { data } = await apiClient.put<EventItem>(`/events/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/events/${id}`);
  },

  async addSeats(id: number, seats: number): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>(`/events/${id}/add-seats`, { seats });
    return data;
  },
};

export const bookingsApi = {
  async book(eventId: number, tickets: number): Promise<Booking> {
    const { data } = await apiClient.post<Booking>(`/events/${eventId}/book`, { tickets });
    return data;
  },

  async getMine(): Promise<Booking[]> {
    const { data } = await apiClient.get<Booking[]>("/bookings/me");
    return data;
  },

  async cancel(bookingId: number): Promise<Booking> {
    const { data } = await apiClient.post<Booking>(`/bookings/${bookingId}/cancel`);
    return data;
  },
};
