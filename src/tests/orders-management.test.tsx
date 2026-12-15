import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrdersManagementPage } from "../pages/admin/OrdersManagementPage";
import { ordersApi, type AdminOrder } from "../services/ordersApi";

vi.mock("../services/ordersApi", () => ({
  ordersApi: {
    getOrders: vi.fn(),
    updateOrderStatus: vi.fn(),
  },
}));

const order: AdminOrder = {
  id: 501,
  order_number: "ORD-501",
  status: "PENDING",
  order_type: "MERCHANDISE",
  customer: "Amina",
  business_name: "Paw Supplies",
  total_amount: 25000,
  created_at: "2026-12-01",
};

const mockGetOrders = vi.mocked(ordersApi.getOrders);

describe("OrdersManagementPage loading states", () => {
  beforeEach(() => {
    mockGetOrders.mockReset().mockResolvedValue([order]);
    vi.mocked(ordersApi.updateOrderStatus).mockReset();
  });

  it("shows a table skeleton while keeping page controls visible", () => {
    mockGetOrders.mockReturnValue(new Promise(() => {}));
    const { container } = render(<OrdersManagementPage />);

    expect(screen.getByRole("status", { name: "Loading orders…" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /all orders/i })).toBeInTheDocument();
    const table = container.querySelector("table[aria-hidden='true']");
    expect(table?.querySelectorAll("thead th")).toHaveLength(8);
    expect(table?.querySelectorAll("tbody tr")).toHaveLength(6);
  });

  it("shows the empty state only for a successful empty response", async () => {
    mockGetOrders.mockResolvedValueOnce([]);
    render(<OrdersManagementPage />);

    expect(await screen.findByText("No orders found")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders orders returned by a successful request", async () => {
    render(<OrdersManagementPage />);

    expect(await screen.findByText("ORD-501")).toBeInTheDocument();
    expect(screen.getByText("Amina")).toBeInTheDocument();
  });

  it("does not show an empty state after failure and can retry", async () => {
    const user = userEvent.setup();
    mockGetOrders
      .mockRejectedValueOnce(new Error("Orders endpoint unavailable"))
      .mockResolvedValueOnce([order]);
    render(<OrdersManagementPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Orders endpoint unavailable");
    expect(screen.queryByText("No orders found")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /refresh/i }));
    expect(await screen.findByText("ORD-501")).toBeInTheDocument();
  });
});
