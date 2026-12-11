import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "../src/components/ProtectedRoute";
import { AuthProvider } from "../src/context/AuthContext";
import { ToastProvider } from "../src/context/ToastContext";
import { AdminDashboardPage } from "../src/pages/AdminDashboardPage";
import { MyBookingsPage } from "../src/pages/MyBookingsPage";
import { authApi, bookingsApi, eventsApi } from "../src/services/api";
import type { Booking } from "../src/types";

vi.mock("../src/services/api", async () => {
  const actual = await vi.importActual<typeof import("../src/services/api")>(
    "../src/services/api"
  );
  return {
    ...actual,
    authApi: {
      getMe: vi.fn(),
    },
    bookingsApi: {
      getMine: vi.fn(),
      cancel: vi.fn(),
    },
    eventsApi: {
      getAllAdmin: vi.fn(),
    },
  };
});

const futureIso = new Date(Date.now() + 86400000 * 5).toISOString();

const sampleBooking: Booking = {
  id: 77,
  user_id: 1,
  event_id: 10,
  tickets: 2,
  total_price: "150.00",
  booked_at: new Date().toISOString(),
  status: "confirmed",
  event: {
    id: 10,
    event_code: "EVT-77",
    name: "Jazz Gala",
    venue: "Opera House",
    category: "concert",
    event_datetime: futureIso,
    ticket_price: "75.00",
    total_seats: 100,
    available_seats: 98,
    created_at: futureIso,
    updated_at: futureIso,
  },
};

describe("MyBookingsPage and ProtectedRoute", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("cancels a confirmed booking after confirmation dialog", async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.getMine).mockResolvedValueOnce([sampleBooking]);
    vi.mocked(bookingsApi.cancel).mockResolvedValueOnce({
      ...sampleBooking,
      status: "cancelled",
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <MyBookingsPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Jazz Gala")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /cancel booking/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith(77);
      expect(screen.getByText("cancelled")).toBeInTheDocument();
    });
  });

  it("blocks non-admin user from accessing admin route", async () => {
    localStorage.setItem("eventsphere_token", "cust-token");
    localStorage.setItem(
      "eventsphere_user",
      JSON.stringify({
        id: 2,
        name: "Customer",
        email: "cust@example.com",
        is_admin: false,
        created_at: futureIso,
      })
    );
    vi.mocked(authApi.getMe).mockResolvedValueOnce({
      id: 2,
      name: "Customer",
      email: "cust@example.com",
      is_admin: false,
      created_at: futureIso,
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/" element={<div>Home Redirected</div>} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Home Redirected")).toBeInTheDocument();
    });
  });

  it("allows admin user to view AdminDashboardPage", async () => {
    localStorage.setItem("eventsphere_token", "admin-token");
    localStorage.setItem(
      "eventsphere_user",
      JSON.stringify({
        id: 1,
        name: "Admin",
        email: "admin@example.com",
        is_admin: true,
        created_at: futureIso,
      })
    );
    vi.mocked(authApi.getMe).mockResolvedValueOnce({
      id: 1,
      name: "Admin",
      email: "admin@example.com",
      is_admin: true,
      created_at: futureIso,
    });
    vi.mocked(eventsApi.getAllAdmin).mockResolvedValueOnce([sampleBooking.event]);

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Admin Dashboard")).toBeInTheDocument();
      expect(screen.getByText("Jazz Gala")).toBeInTheDocument();
    });
  });
});
