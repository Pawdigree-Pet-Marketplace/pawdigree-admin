import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MarketplacePerformancePage from "../pages/admin/MarketplacePerformancePage";
import { apiRequest } from "../services/api";

vi.mock("../services/api", () => ({
  apiRequest: vi.fn(),
  unwrapList: (payload: unknown) => Array.isArray(payload) ? payload : [],
}));

const mockApiRequest = vi.mocked(apiRequest);

function resolveAllEmpty() {
  mockApiRequest
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([]);
}

describe("MarketplacePerformancePage loading states", () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
    resolveAllEmpty();
  });

  it("keeps the header and tabs visible with an accessible skeleton while loading", () => {
    mockApiRequest.mockReturnValue(new Promise(() => {}));
    const { container } = render(<MarketplacePerformancePage />);

    expect(screen.getByRole("status", { name: "Loading marketplace data…" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Marketplace Performance" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Overview" })).toBeInTheDocument();
    expect(container.querySelectorAll(".mp-stat-card")).toHaveLength(4);
    expect(container.querySelector(".mp-content > div[aria-hidden='true']")).toBeInTheDocument();
  });

  it("shows successful zero values and a success empty state for empty datasets", async () => {
    const user = userEvent.setup();
    render(<MarketplacePerformancePage />);

    expect(await screen.findByText("Pet Listings")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Merchandise" }));
    expect(screen.getByText("No low-stock products detected in the loaded data.")).toBeInTheDocument();
    expect(screen.getByText("Total Products").closest("article")).toHaveTextContent("0");
  });

  it("renders metrics from successful responses", async () => {
    mockApiRequest
      .mockReset()
      .mockResolvedValueOnce([{
        pet_id: 1,
        name: "Milo",
        listing_type: "ADOPTION",
        approved: true,
        is_active: true,
      }])
      .mockResolvedValueOnce([{
        id: 2,
        name: "Pet food",
        stock_quantity: 3,
        approved: true,
        is_active: true,
      }])
      .mockResolvedValueOnce([{ id: 3, name: "Food", is_active: true }])
      .mockResolvedValueOnce([{
        service_id: 4,
        name: "Grooming",
        approved: false,
        is_active: true,
      }]);
    const { container } = render(<MarketplacePerformancePage />);

    expect(await screen.findByText("Pet Listings")).toBeInTheDocument();
    const cards = container.querySelectorAll(".mp-stats-grid .mp-stat-card");
    expect(cards[0]).toHaveTextContent("1");
    expect(cards[1]).toHaveTextContent("1");
    expect(cards[2]).toHaveTextContent("1");
    expect(cards[3]).toHaveTextContent("1");
  });

  it("reports partial failures instead of showing failed datasets as empty and can retry", async () => {
    const user = userEvent.setup();
    mockApiRequest
      .mockReset()
      .mockResolvedValueOnce([{ pet_id: 1, name: "Milo", listing_type: "ADOPTION" }])
      .mockRejectedValueOnce(new Error("Products unavailable"))
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ pet_id: 1, name: "Milo", listing_type: "ADOPTION" }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const { container } = render(<MarketplacePerformancePage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load products");
    const productCard = container.querySelectorAll(".mp-stat-card")[1];
    expect(productCard).toHaveTextContent("—");
    expect(productCard).toHaveTextContent("Product data unavailable");

    await user.click(screen.getByRole("button", { name: /refresh/i }));
    expect(await screen.findByText("Pet Listings")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Merchandise" }));
    expect(screen.getByText("No low-stock products detected in the loaded data.")).toBeInTheDocument();
  });
});
