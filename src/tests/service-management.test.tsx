import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceManagementPage } from "../pages/ServiceManagementPage";
import { adminApi, type AdminService } from "../services/adminApi";
import { ApiError } from "../services/api";

vi.mock("../services/adminApi", () => ({
  adminApi: {
    getVendorApplications: vi.fn(),
    getServicesPage: vi.fn(),
  },
}));

const service: AdminService = {
  service_id: 21,
  business: "business-1",
  category: 4,
  category_status: "active",
  name: "Paw grooming",
  service_type: "Grooming",
  description: "Baths and trims",
  image: null,
  price: "25000",
  duration: 60,
  availability_status: "Available",
  is_active: true,
  approved: false,
  rejection_reason: "",
  reviewed_at: null,
  created_at: "2026-12-01",
  updated_at: "2026-12-01",
};

const mockVendors = vi.mocked(adminApi.getVendorApplications);
const mockServices = vi.mocked(adminApi.getServicesPage);

describe("ServiceManagementPage loading states", () => {
  beforeEach(() => {
    mockVendors.mockReset().mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [{
        id: "business-1",
        name: "Paw Services",
        verification_status: "approved",
        is_active: true,
        created_at: "2026-12-01",
      }],
    });
    mockServices.mockReset().mockImplementation(({ status }) => {
      const results = status === "pending" ? [service] : [];
      return Promise.resolve({
        count: results.length,
        next: null,
        previous: null,
        results,
      });
    });
  });

  it("keeps the page controls visible and shows a seven-column skeleton while loading", () => {
    mockVendors.mockReturnValue(new Promise(() => {}));
    mockServices.mockReturnValue(new Promise(() => {}));
    const { container } = render(<ServiceManagementPage />);

    expect(screen.getByRole("status", { name: "Loading pending services…" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add service/i })).toBeInTheDocument();
    const table = container.querySelector("table[aria-hidden='true']");
    expect(table?.querySelectorAll("thead th")).toHaveLength(7);
    expect(table?.querySelectorAll("tbody tr")).toHaveLength(6);
  });

  it("shows a successful empty state without an error", async () => {
    mockServices.mockImplementation(() => Promise.resolve({
      count: 0,
      next: null,
      previous: null,
      results: [],
    }));
    render(<ServiceManagementPage />);

    expect(await screen.findByText("No pending services")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows service records after a successful response", async () => {
    render(<ServiceManagementPage />);

    expect(await screen.findByText("Paw grooming")).toBeInTheDocument();
    expect(screen.getByText("Paw Services")).toBeInTheDocument();
  });

  it("does not show an empty state after the service request fails", async () => {
    mockServices.mockRejectedValue(new ApiError("Service endpoint unavailable", 500));
    render(<ServiceManagementPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Service endpoint unavailable");
    expect(screen.queryByText("No pending services")).not.toBeInTheDocument();
    await waitFor(() => expect(mockServices).toHaveBeenCalled());
  });
});
