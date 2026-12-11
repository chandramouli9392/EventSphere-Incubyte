import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../src/context/AuthContext";
import { ToastProvider } from "../src/context/ToastContext";
import { EventDetailsPage } from "../src/pages/EventDetailsPage";
import { authApi, bookingsApi, eventsApi } from "../src/services/api";
import type { EventItem } from "../src/types";

vi.mock("../src/services/api", async () => {
  const actual = await vi.importActual<typeof import("../src/services/api")>(
    "../src/services/api"
  );
  return {
    ...actual,
    authApi: {
      getMe: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
    },
    eventsApi: {
      getById: vi.fn(),
    },
    bookingsApi: {
      book: vi.fn(),
    },
  };
});

const futureIso = new Date(Date.now() + 86400000 * 5).toISOString();

const baseEvent: EventItem = {
  id: 10,
  event_code: "EVT-10",
  name: "Cloud Native Summit",
  venue: "Tech Hub",
  category: "conference",
  event_datetime: futureIso,
  ticket_price: "50.00",
  total_seats: 100,
  available_seats: 20,
  created_at: futureIso,
  updated_at: futureIso,
};

function renderEventDetails() {
  return render(
    <MemoryRouter initialEntries={["/events/10"]}>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/events/:id" element={<EventDetailsPage />} />
            <Route path="/my-bookings" element={<div>My Bookings View</div>} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("EventDetailsPage", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("disables booking and shows sign-in prompt when unauthenticated", async () => {
    vi.mocked(eventsApi.getById).mockResolvedValueOnce(baseEvent);
    renderEventDetails();

    await waitFor(() => {
      expect(screen.getByText("Cloud Native Summit")).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /book tickets/i })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(/please sign in/i);
  });

  it("updates total price preview and books tickets when authenticated", async () => {
    const user = userEvent.setup();
    localStorage.setItem("eventsphere_token", "valid-token");
    localStorage.setItem(
      "eventsphere_user",
      JSON.stringify({
        id: 1,
        name: "Alice",
        email: "alice@example.com",
        is_admin: false,
        created_at: futureIso,
      })
    );

    vi.mocked(authApi.getMe).mockResolvedValueOnce({
      id: 1,
      name: "Alice",
      email: "alice@example.com",
      is_admin: false,
      created_at: futureIso,
    });
    vi.mocked(eventsApi.getById).mockResolvedValueOnce(baseEvent);
    vi.mocked(bookingsApi.book).mockResolvedValueOnce({
      id: 99,
      user_id: 1,
      event_id: 10,
      tickets: 2,
      total_price: "100.00",
      booked_at: futureIso,
      status: "confirmed",
      event: { ...baseEvent, available_seats: 18 },
    });

    renderEventDetails();

    await waitFor(() => {
      expect(screen.getByText("Cloud Native Summit")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /increase ticket quantity/i }));
    expect(screen.getByText("$100.00")).toBeInTheDocument();

    const bookBtn = screen.getByRole("button", { name: /book tickets/i });
    expect(bookBtn).toBeEnabled();
    await user.click(bookBtn);

    await waitFor(() => {
      expect(bookingsApi.book).toHaveBeenCalledWith(10, 2);
      expect(screen.getByText("My Bookings View")).toBeInTheDocument();
    });
  });

  it("disables booking when event is sold out", async () => {
    localStorage.setItem("eventsphere_token", "valid-token");
    vi.mocked(authApi.getMe).mockResolvedValueOnce({
      id: 1,
      name: "Alice",
      email: "alice@example.com",
      is_admin: false,
      created_at: futureIso,
    });
    vi.mocked(eventsApi.getById).mockResolvedValueOnce({
      ...baseEvent,
      available_seats: 0,
    });

    renderEventDetails();

    await waitFor(() => {
      expect(screen.getByText("Cloud Native Summit")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /book tickets/i })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(/sold out/i);
  });
});
