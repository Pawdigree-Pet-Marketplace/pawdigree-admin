import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VendorDirectoryPage } from "../pages/VendorDirectoryPage";
import { adminApi } from "../services/adminApi";

vi.mock("../services/adminApi", () => ({
  adminApi: { getVendorApplications: vi.fn() },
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
  reviewed_at: "2026-11-30T10:00:00Z",
  created_at: "2026-11-20T10:00:00Z",
};

describe("VendorDirectoryPage", () => {
  beforeEach(() => {
    vi.mocked(adminApi.getVendorApplications).mockReset();
    vi.mocked(adminApi.getVendorApplications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [vendor],
    });
  });

  it("fits vendor columns without horizontal scrolling and preserves all details", async () => {
    render(<VendorDirectoryPage />);

    const table = await screen.findByRole("table");
    const wrapper = table.parentElement;
    expect(wrapper).toHaveClass("vendor-directory-table-scroll");
    expect(table).toHaveClass("vendor-directory-table");

    for (const heading of ["Business", "Vendor", "Contact", "Business type", "Location", "Approved"]) {
      expect(within(table).getByRole("columnheader", { name: heading })).toBeInTheDocument();
    }
    expect(within(table).getByText(vendor.description)).toBeInTheDocument();
    expect(Array.from(table.querySelectorAll("tbody td[data-label]"), (cell) => cell.getAttribute("data-label")))
      .toEqual(["Business", "Vendor", "Contact", "Business type", "Location", "Approved"]);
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
