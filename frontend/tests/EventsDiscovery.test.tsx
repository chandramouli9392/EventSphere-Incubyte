import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { EventCard } from "../src/components/EventCard";
import { EventsPage } from "../src/pages/EventsPage";
import { eventsApi } from "../src/services/api";
import type { EventItem } from "../src/types";

vi.mock("../src/services/api", async () => {
  const actual = await vi.importActual<typeof import("../src/services/api")>(
    "../src/services/api"
  );
  return {
    ...actual,
    eventsApi: {
      getUpcoming: vi.fn(),
      search: vi.fn(),
      getById: vi.fn(),
    },
  };
});

const futureIso = new Date(Date.now() + 86400000 * 7).toISOString();

const sampleEvent: EventItem = {
  id: 1,
  event_code: "EVT-101",
  name: "Symphony Under the Stars",
  venue: "Grand Hall",
  category: "concert",
  event_datetime: futureIso,
  ticket_price: "75.00",
  total_seats: 100,
  available_seats: 42,
  created_at: futureIso,
  updated_at: futureIso,
};

describe("EventCard", () => {
  it("renders event details and disables booking when sold out", () => {
    render(
      <MemoryRouter>
        <EventCard event={{ ...sampleEvent, available_seats: 0 }} />
      </MemoryRouter>
    );

    expect(screen.getByText("Symphony Under the Stars")).toBeInTheDocument();
    expect(screen.getByText("Grand Hall")).toBeInTheDocument();
    const btn = screen.getByRole("button", { name: /sold out/i });
    expect(btn).toBeDisabled();
  });
});

describe("EventsPage", () => {
  it("loads upcoming events and executes search with combined filters", async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.getUpcoming).mockResolvedValueOnce([sampleEvent]);
    vi.mocked(eventsApi.search).mockResolvedValueOnce([sampleEvent]);

    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Symphony Under the Stars")).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/event name/i), "Symphony");
    await user.selectOptions(screen.getByLabelText(/category/i), "concert");
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Symphony",
          category: "concert",
        })
      );
    });
  });
});
