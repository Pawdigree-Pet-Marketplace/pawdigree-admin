import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VendorDirectoryPage } from "../pages/VendorDirectoryPage";
import { adminApi } from "../services/adminApi";
import { ApiError } from "../services/api";
import {
  confirmAction,
  showError,
  showSuccess,
} from "../utils/notifications";

vi.mock("../services/adminApi", () => ({
  adminApi: { getVendorApplications: vi.fn(), updateBusinessStatus: vi.fn() },
}));

vi.mock("../utils/notifications", () => ({
  confirmAction: vi.fn().mockResolvedValue(true),
  showSuccess: vi.fn(),
  showError: vi.fn(),
}));

const vendor = {
  id: "vendor-1",
  name: "Happy Paws Grooming and Pet Care",
  description: "A long vendor description that should wrap within the available table cell.",
  vendor_username: "happy-paws",
  vendor_email: "hello@happypaws.example",
  contact: "+256 700 000 000",
  business_type: "service_provider",
  city_district: "Kampala",
  address: "A long road name with additional location information",
  verification_status: "approved" as const,
  is_active: true,
  reviewed_at: "2026-11-30T10:00:00Z",
  created_at: "2026-11-20T10:00:00Z",
};

describe("VendorDirectoryPage", () => {
  beforeEach(() => {
    vi.mocked(adminApi.getVendorApplications).mockReset();
    vi.mocked(adminApi.updateBusinessStatus).mockReset();
    vi.mocked(confirmAction).mockReset().mockResolvedValue(true);
    vi.mocked(showSuccess).mockReset();
    vi.mocked(showError).mockReset();
    vi.mocked(adminApi.getVendorApplications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [vendor],
    });
  });

  it("fits vendor columns without horizontal scrolling and preserves all details", async () => {
    render(<VendorDirectoryPage />);

    expect(await screen.findByText(vendor.name)).toBeInTheDocument();
    const table = screen.getByRole("table");
    const wrapper = table.parentElement;
    expect(wrapper).toHaveClass("vendor-directory-table-scroll");
    expect(table).toHaveClass("vendor-directory-table");

    for (const heading of ["Business", "Vendor", "Contact", "Business type", "Location", "Approved", "Status", "Action"]) {
      expect(within(table).getByRole("columnheader", { name: heading })).toBeInTheDocument();
    }
    expect(await within(table).findByText(vendor.description)).toBeInTheDocument();
    expect(Array.from(table.querySelectorAll("tbody td[data-label]"), (cell) => cell.getAttribute("data-label")))
      .toEqual(["Business", "Vendor", "Contact", "Business type", "Location", "Approved", "Status", "Action"]);
  });

  it("shows a responsive eight-column skeleton while the directory loads", () => {
    vi.mocked(adminApi.getVendorApplications).mockReturnValue(new Promise(() => {}));
    const { container } = render(<VendorDirectoryPage />);

    expect(screen.getByRole("status", { name: "Loading approved vendors…" })).toBeInTheDocument();
    const table = container.querySelector("table[aria-hidden='true']");
    expect(table?.querySelectorAll("thead th")).toHaveLength(8);
    expect(table?.querySelectorAll("tbody tr")).toHaveLength(5);
    const columnLabels = ["Business", "Vendor", "Contact", "Business type", "Location", "Approved", "Status", "Action"];
    expect(Array.from(table?.querySelectorAll("tbody td") ?? [], (cell) => cell.getAttribute("data-label")))
      .toEqual(Array.from({ length: 5 }, () => columnLabels).flat());
  });

  it("shows an empty state only for a successful empty response", async () => {
    vi.mocked(adminApi.getVendorApplications).mockResolvedValueOnce({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    render(<VendorDirectoryPage />);

    expect(await screen.findByText("No approved vendors found")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a request error without an empty state and retries from the page header", async () => {
    const user = userEvent.setup();
    vi.mocked(adminApi.getVendorApplications)
      .mockRejectedValueOnce(new ApiError("Vendor directory unavailable", 500))
      .mockResolvedValueOnce({
        count: 1,
        next: null,
        previous: null,
        results: [vendor],
      });
    render(<VendorDirectoryPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Vendor directory unavailable");
    expect(screen.queryByText("No approved vendors found")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /refresh/i }));
    expect(await screen.findByText(vendor.name)).toBeInTheDocument();
  });

  it("deactivates an active business after confirmation", async () => {
    const user = userEvent.setup();
    vi.mocked(adminApi.updateBusinessStatus).mockResolvedValue({
      ...vendor,
      is_active: false,
    });

    render(<VendorDirectoryPage />);

    expect(await screen.findByText("Active")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Deactivate" }));

    expect(confirmAction).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Deactivate business?",
        danger: true,
      })
    );
    expect(adminApi.updateBusinessStatus).toHaveBeenCalledWith(
      vendor.id,
      false
    );
    expect(await screen.findByText("Inactive")).toBeInTheDocument();
    expect(showSuccess).toHaveBeenCalled();
  });

  it("activates an inactive business after confirmation", async () => {
    const user = userEvent.setup();
    vi.mocked(adminApi.getVendorApplications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [{ ...vendor, is_active: false }],
    });
    vi.mocked(adminApi.updateBusinessStatus).mockResolvedValue({
      ...vendor,
      is_active: true,
    });

    render(<VendorDirectoryPage />);

    expect(await screen.findByText("Inactive")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Activate" }));

    expect(adminApi.updateBusinessStatus).toHaveBeenCalledWith(
      vendor.id,
      true
    );
    expect(await screen.findByText("Active")).toBeInTheDocument();
    expect(showSuccess).toHaveBeenCalled();
  });

  it("does not update a business when confirmation is cancelled", async () => {
    const user = userEvent.setup();
    vi.mocked(confirmAction).mockResolvedValue(false);

    render(<VendorDirectoryPage />);

    expect(await screen.findByText("Active")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Deactivate" }));

    expect(adminApi.updateBusinessStatus).not.toHaveBeenCalled();
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("preserves the current status and shows an error when the update fails", async () => {
    const user = userEvent.setup();
    vi.mocked(adminApi.updateBusinessStatus).mockRejectedValue(
      new Error("Network error")
    );

    render(<VendorDirectoryPage />);

    expect(await screen.findByText("Active")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Deactivate" }));

    expect(await screen.findByText("Active")).toBeInTheDocument();
    expect(showError).toHaveBeenCalledWith(
      "Could not deactivate this business."
    );
  });

  it("loads the next page without changing the directory layout", async () => {
    const user = userEvent.setup();
    vi.mocked(adminApi.getVendorApplications)
      .mockResolvedValueOnce({ count: 2, next: "?page=2", previous: null, results: [vendor] })
      .mockResolvedValueOnce({ count: 2, next: null, previous: "?page=1", results: [vendor] });
    render(<VendorDirectoryPage />);

    await screen.findByText(vendor.name);
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(await screen.findByText("Page 2")).toBeInTheDocument();
    expect(adminApi.getVendorApplications).toHaveBeenLastCalledWith("approved", 2);
    expect(screen.getByRole("table")).toHaveClass("vendor-directory-table");
  });
});
