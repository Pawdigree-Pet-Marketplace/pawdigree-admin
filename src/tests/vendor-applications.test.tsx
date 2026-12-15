
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import VendorApplicationsPage from "../pages/VendorApplicationsPage";
import {
  adminApi,
  type PaginatedVendorApplications,
} from "../services/adminApi";
import { apiDownload } from "../services/api";

vi.mock("../services/api", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../services/api")>();
  return { ...actual, apiDownload: vi.fn() };
});

vi.mock("../services/adminApi", () => ({
  adminApi: {
    getVendorApplications: vi.fn(),
    getVendorApplicationTotals: vi.fn(),
    getVendorApplication: vi.fn(),
    decideVendorApplication: vi.fn(),
    getVendorDecisionHistory: vi.fn(),
  },
}));

const mockGetApplications = vi.mocked(adminApi.getVendorApplications);
const mockGetTotals = vi.mocked(adminApi.getVendorApplicationTotals);
const mockDecideApplication = vi.mocked(adminApi.decideVendorApplication);
const mockApiDownload = vi.mocked(apiDownload);

const applicationsResponse: PaginatedVendorApplications = {
  count: 2,
  next: null,
  previous: null,
  results: [
    {
      id: "vendor-1",
      name: "Happy Paws",
      owner_name: "Jane Doe",
      email: "jane@example.com",
      contact_number: "0700000000",
      address: "Kampala, Uganda",
      verification_status: "pending", is_active: false,
      created_at: "2026-10-20T10:00:00Z",
      updated_at: "2026-10-20T10:00:00Z",
      categories: [
        {
          category_id: "category-1",
          name: "Pet Supplies",
          approval_status: "pending",
          can_sell: false,
        },
      ],
      documents: [
        {
          document_id: "registration-document",
          document_type: "REGISTRATION",
          original_filename: "Trading Licence 2026.pdf",
          content_type: "application/pdf",
          size_bytes: 1536,
          review_status: "PENDING",
          correction_reason: "",
          version: 1,
          reviewed_at: null,
          created_at: "2026-10-20T10:00:00Z",
          download_url: "/api/documents/registration-document/download/",
          preview_url:
            "/api/documents/registration-document/download/?disposition=inline",
          can_replace: false,
        },
        {
          document_id: "tax-document",
          document_type: "TAX",
          original_filename: "Tax Records.png",
          content_type: "image/png",
          size_bytes: 4096,
          review_status: "APPROVED",
          correction_reason: "",
          version: 2,
          reviewed_at: "2026-10-21T10:00:00Z",
          created_at: "2026-10-20T10:00:00Z",
          download_url: "/api/documents/tax-document/download/",
          preview_url: "/api/documents/tax-document/download/?disposition=inline",
          can_replace: false,
        },
        {
          document_id: "old-registration-document",
          document_type: "PROFESSIONAL_CERTIFICATE",
          original_filename: "Old Certificate.jpg",
          content_type: "image/jpeg",
          size_bytes: 0,
          review_status: "SUPERSEDED",
          correction_reason: "",
          version: 1,
          reviewed_at: null,
          created_at: "2026-10-19T10:00:00Z",
          download_url: "/api/documents/old-registration-document/download/",
          preview_url:
            "/api/documents/old-registration-document/download/?disposition=inline",
          can_replace: false,
        },
      ],
    },
    {
      id: "vendor-2",
      name: "Furry Friends",
      owner_name: "John Doe",
      email: "john@example.com",
      contact_number: "0711111111",
      address: "Entebbe, Uganda",
      verification_status: "approved", is_active: false,
      created_at: "2026-10-19T10:00:00Z",
      updated_at: "2026-10-19T10:00:00Z",
      categories: [],
      documents: [],
    },
  ],
};

describe("VendorApplicationsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    mockGetApplications.mockResolvedValue(applicationsResponse);
    mockGetTotals.mockResolvedValue({ totalVendors: 1, totalBusinesses: 2 });
    mockApiDownload.mockResolvedValue();
    mockDecideApplication.mockResolvedValue({} as Awaited<
      ReturnType<typeof adminApi.decideVendorApplication>
    >);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads and displays vendor applications", async () => {
    render(<VendorApplicationsPage />);

    expect(await screen.findByText("Happy Paws")).toBeInTheDocument();
    expect(screen.getByText("Furry Friends")).toBeInTheDocument();

    expect(mockGetApplications).toHaveBeenCalled();
  });

  it("displays an error when loading applications fails", async () => {
    mockGetApplications.mockRejectedValueOnce(
      new Error("Unable to load vendor applications"),
    );

    render(<VendorApplicationsPage />);

    expect(
      await screen.findByText(/unable to load vendor applications/i),
    ).toBeInTheDocument();
  });

  it("filters applications by search text", async () => {
    render(<VendorApplicationsPage />);

    expect(await screen.findByText("Happy Paws")).toBeInTheDocument();
    expect(screen.getByText("Furry Friends")).toBeInTheDocument();

    fireEvent.change(
      screen.getByRole("searchbox", {
        name: /search vendor applications/i,
      }),
      { target: { value: "Happy Paws" } },
    );

    expect(screen.getByText("Happy Paws")).toBeInTheDocument();
    expect(screen.queryByText("Furry Friends")).not.toBeInTheDocument();
  });

  it("submits an approval decision for a vendor application", async () => {
    render(<VendorApplicationsPage />);

    expect(await screen.findByText("Happy Paws")).toBeInTheDocument();

    // Open the application review panel first.
   fireEvent.click(
  screen.getAllByRole("button", { name: /^view$/i })[0],
);

    // Wait for the review panel before looking for its Approve button.
    expect(
      await screen.findByRole("heading", { name: /review vendor/i }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /^approve$/i }),
    );

    await waitFor(() => {
      expect(mockDecideApplication).toHaveBeenCalledWith(
        "vendor-1",
        "approve",
        undefined,
      );
    });
  });

  it("lists document filenames, readable types, sizes, statuses, and superseded versions", async () => {
    render(<VendorApplicationsPage />);
    await screen.findByText("Happy Paws");
    fireEvent.click(screen.getAllByRole("button", { name: /^view$/i })[0]);

    expect(await screen.findByText("Business Trading Licence")).toBeInTheDocument();
    expect(screen.getByText("Trading Licence 2026.pdf")).toBeInTheDocument();
    expect(screen.getByText("1.5 KiB · Version 1")).toBeInTheDocument();
    expect(screen.getByText("Status: Pending")).toBeInTheDocument();
    expect(screen.getByText("Tax Records")).toBeInTheDocument();
    expect(screen.getByText("Superseded version")).toBeInTheDocument();
    expect(screen.getByText("Professional Certificate")).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Preview Trading Licence 2026.pdf",
      }),
    ).toBeInTheDocument();
  });

  it("downloads a selected document through the authenticated download helper", async () => {
    render(<VendorApplicationsPage />);
    await screen.findByText("Happy Paws");
    fireEvent.click(screen.getAllByRole("button", { name: /^view$/i })[0]);
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Download Trading Licence 2026.pdf",
      }),
    );

    await waitFor(() => {
      expect(mockApiDownload).toHaveBeenCalledWith(
        "/api/documents/registration-document/download/",
        "Trading Licence 2026.pdf",
      );
    });
  });

  it("uses the shared accessible table and status badge", async () => {
    render(<VendorApplicationsPage />);

    const region = await screen.findByRole("region", { name: "Vendor applications" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(within(region).getByRole("table")).toBeInTheDocument();
    expect(within(region).getByText("Pending")).toHaveClass("admin-status-badge--warning");
    expect(within(region).getByRole("columnheader", { name: "Business" })).toBeInTheDocument();
  });

  it("requires a review note before requesting vendor changes", async () => {
    render(<VendorApplicationsPage />);
    expect(await screen.findByText("Happy Paws")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: /^view$/i })[0]);
    expect(await screen.findByRole("dialog", { name: "Review Vendor" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /request changes/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Please explain what the vendor needs to change.");
    expect(mockDecideApplication).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Review Notes"), { target: { value: "Please upload a current business permit." } });
    fireEvent.click(screen.getByRole("button", { name: /request changes/i }));
    await waitFor(() => expect(mockDecideApplication).toHaveBeenCalledWith("vendor-1", "request_changes", "Please upload a current business permit."));
  });

  it("shows an empty state when search filtering has no matches", async () => {
    render(<VendorApplicationsPage />);
    expect(await screen.findByText("Happy Paws")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: /search vendor applications/i }), { target: { value: "no match" } });
    expect(screen.getByRole("status", { name: "No matching vendor applications" })).toHaveTextContent("Try changing the search text or selected status.");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("displays an accessible six-column skeleton while applications are loading", () => {
    mockGetApplications.mockReturnValue(new Promise(() => {}));

    const { container } = render(<VendorApplicationsPage />);

    expect(
      screen.getByRole("status", {
        name: "Loading vendor applications…",
      }),
    ).toBeInTheDocument();

    const skeletonTable = container.querySelector(
      ".vendor-applications-table",
    );

    expect(skeletonTable).toBeInTheDocument();
    expect(skeletonTable?.querySelectorAll("thead th")).toHaveLength(6);
    expect(skeletonTable).toHaveAttribute("aria-hidden", "true");

    const skeletonRows = container.querySelectorAll(
      ".vendor-applications-table tbody tr",
    );

    expect(skeletonRows).toHaveLength(5);
  });
});
