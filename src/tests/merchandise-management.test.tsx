import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MerchandiseManagementPage } from "../pages/MerchandiseManagementPage";
import { adminApi } from "../services/adminApi";

vi.mock("../services/adminApi", () => ({
  adminApi: {
    getMerchandise: vi.fn(),
    getCategories: vi.fn(),
    getVendorApplications: vi.fn(),
    getPendingMerchandisePage: vi.fn(),
  },
}));

const product = {
  id: 12,
  business: 7,
  category: 3,
  name: "Extraordinary long product name for wrapping across the table column",
  description: "A product description that should wrap in the available product column.",
  price: "125000",
  stock_quantity: 8,
  is_active: true,
  approved: true,
  rejection_reason: "",
  created_at: "2026-11-30",
  updated_at: "2026-11-30",
};

describe("MerchandiseManagementPage", () => {
  beforeEach(() => {
    vi.mocked(adminApi.getMerchandise).mockResolvedValue([product]);
    vi.mocked(adminApi.getCategories).mockResolvedValue([
      { id: 3, name: "Pet Food", description: "", kind: "merchandise", is_active: true },
    ]);
    vi.mocked(adminApi.getVendorApplications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [{ id: "7", name: "Paw Supplies", verification_status: "approved", is_active: false, created_at: "2026-11-30" }],
    });
    vi.mocked(adminApi.getPendingMerchandisePage).mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
  });

  it("shows all merchandise fields in a flexible table and keeps actions accessible", async () => {
    render(<MerchandiseManagementPage />);

   const tableRegion = await screen.findByRole("region", { name: "Marketplace products" });
await screen.findByText(product.name);
const table = within(tableRegion).getByRole("table");
    expect(tableRegion).toHaveClass("merchandise-table-scroll");
    expect(table).toHaveClass("merchandise-table");
    expect(table).not.toHaveStyle({ minWidth: "920px" });
    for (const heading of ["Product", "Business", "Category", "Price", "Stock", "Status", "Actions"]) {
      expect(within(table).getByRole("columnheader", { name: heading })).toBeInTheDocument();
    }
    expect(Array.from(table.querySelectorAll("tbody td"), (cell) => cell.getAttribute("data-label")))
      .toEqual(["Product", "Business", "Category", "Price", "Stock", "Status", "Actions"]);
    expect(within(table).getByText(product.name)).toBeInTheDocument();
    expect(within(table).getByText(product.description)).toBeInTheDocument();
    expect(within(table).getByText("Paw Supplies")).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: `Edit ${product.name}` })).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: `Deactivate ${product.name}` })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Merchandise", level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(/Admin \/ Marketplace Management/)).not.toBeInTheDocument();
  });

  it("filters products by name while preserving the merchandise table", async () => {
    const user = userEvent.setup();
    render(<MerchandiseManagementPage />);
    await screen.findByText(product.name);

    await user.type(screen.getByRole("searchbox", { name: "Search merchandise" }), "no match");

    expect(screen.getByText("No matching products")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Marketplace products" })).not.toBeInTheDocument();
  });
});
