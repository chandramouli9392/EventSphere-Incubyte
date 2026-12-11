export interface User {
  id: number;
  name: string;
  email: string;
  is_admin: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface EventItem {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_datetime: string;
  ticket_price: string | number;
  total_seats: number;
  available_seats: number;
  created_at: string;
  updated_at: string;
}

export interface EventCreatePayload {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_datetime: string;
  ticket_price: number;
  total_seats: number;
}

export interface EventUpdatePayload {
  event_code?: string;
  name?: string;
  venue?: string;
  category?: string;
  event_datetime?: string;
  ticket_price?: number;
  total_seats?: number;
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  start_date?: string;
  end_date?: string;
  min_price?: string;
  max_price?: string;
}

export type BookingStatus = "confirmed" | "cancelled";

export interface Booking {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: string | number;
  booked_at: string;
  status: BookingStatus;
  event: EventItem;
}
