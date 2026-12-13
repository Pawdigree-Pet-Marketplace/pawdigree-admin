import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminDashboard } from "../pages/AdminDashboard";
import { adminApi } from "../services/adminApi";

vi.mock("../services/adminApi", () => ({
  adminApi: {
    getVendorApplications: vi.fn(),
    getPendingPets: vi.fn(),
  },
}));

const getVendors = vi.mocked(adminApi.getVendorApplications);
const getPets = vi.mocked(adminApi.getPendingPets);

describe("AdminDashboard", () => {
  beforeEach(() => {
    getVendors.mockReset();
    getPets.mockReset();
    getVendors.mockResolvedValue({ count: 1, next: null, previous: null, results: [{ id: "vendor-1", name: "Happy Paws", verification_status: "pending", is_active: false, created_at: "2026-11-30" }] });
    getPets.mockResolvedValue([{ pet_id: 8, vendor: 3, business: 4, listing_type: "ADOPTION", name: "Milo", species: "DOG", breed: "Mixed", age: 24, gender: "UNKNOWN", size: "MEDIUM", description: "Friendly", approved: false, review_status: "PENDING", rejection_reason: "", reviewed_at: null, is_active: true, price: null, adoption_status: "AVAILABLE", images: [], created_at: "2026-11-29", updated_at: "2026-11-29" }]);
  });

  it("renders real pending queues in an accessible responsive table", async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);

    const region = await screen.findByRole("region", { name: "Items awaiting review" });
    expect(within(region).getByText("Happy Paws")).toBeInTheDocument();
    expect(within(region).getByText("Milo")).toBeInTheDocument();
    expect(within(region).getAllByText("Pending").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Merchandise Management/ })).toHaveAttribute("href", "/admin/listings/merch");
    expect(screen.getByRole("link", { name: /Orders Management/ })).toHaveAttribute("href", "/admin/orders");
  });

  it("refreshes both dashboard queues", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    await screen.findByRole("region", { name: "Items awaiting review" });

    await user.click(screen.getByRole("button", { name: /refresh/i }));
    await waitFor(() => {
      expect(getVendors).toHaveBeenCalledTimes(2);
      expect(getPets).toHaveBeenCalledTimes(2);
    });
  });

  it("displays accessible skeletons while dashboard data is loading", () => {
    getVendors.mockReturnValue(new Promise(() => {}));
    getPets.mockReturnValue(new Promise(() => {}));

    const { container } = render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("status", {
        name: "Loading pending vendor applications",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("status", {
        name: "Loading pet listings awaiting review",
      }),
    ).toBeInTheDocument();

    const queueLoading = screen.getByRole("status", {
      name: "Loading review items…",
    });

    expect(queueLoading).toBeInTheDocument();

    const skeletonTable = container.querySelector(
      'table[aria-hidden="true"]',
    );

    expect(skeletonTable).toBeInTheDocument();
    expect(skeletonTable?.querySelectorAll("thead th")).toHaveLength(5);
    expect(skeletonTable?.querySelectorAll("tbody tr")).toHaveLength(5);
  });
})