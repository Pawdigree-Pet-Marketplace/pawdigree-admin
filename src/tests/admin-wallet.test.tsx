import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AdminWalletPage } from "../pages/admin/AdminWalletPage";
import { walletApi } from "../services/walletApi";
import { reportsApi } from "../services/reportsApi";
import { confirmAction, requestReason, showSuccess } from "../utils/notifications";

vi.mock("../services/walletApi", () => ({
  walletApi: {
    getWithdrawals: vi.fn(),
    getPayments: vi.fn(),
    getRefundRequests: vi.fn(),
    getAllWithdrawals: vi.fn(),
    approveWithdrawal: vi.fn(),
    rejectWithdrawal: vi.fn(),
    markWithdrawalPaid: vi.fn(),
  },
}));

vi.mock("../services/reportsApi", () => ({
  reportsApi: { getReport: vi.fn() },
}));

vi.mock("../utils/notifications", () => ({
  confirmAction: vi.fn(),
  requestReason: vi.fn(),
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

const withdrawal = {
  id: 41,
  vendor: 7,
  vendor_email: "vendor@example.com",
  business: "business-1",
  business_name: "Happy Paws",
  amount: "250000.00",
  currency: "UGX",
  status: "REQUESTED" as const,
  payout_kind: "MOBILE_MONEY" as const,
  payout_provider: "MTN",
  payout_account_name: "Happy Paws",
  masked_account: "****1234",
  reviewed_by: null,
  reviewed_by_email: null,
  reviewed_at: null,
  rejection_reason: "",
  transfer_reference: "",
  paid_at: null,
  created_at: "2026-12-10T10:00:00Z",
  updated_at: "2026-12-10T10:00:00Z",
};

function renderPage() {
  return render(<MemoryRouter><AdminWalletPage /></MemoryRouter>);
}

describe("AdminWalletPage", () => {
  beforeEach(() => {
    vi.mocked(walletApi.getWithdrawals).mockReset().mockResolvedValue({ count: 1, next: null, previous: null, results: [withdrawal] });
    vi.mocked(walletApi.getPayments).mockReset().mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    vi.mocked(walletApi.getRefundRequests).mockReset().mockResolvedValue([]);
    vi.mocked(walletApi.getAllWithdrawals).mockReset().mockResolvedValue([withdrawal]);
    vi.mocked(reportsApi.getReport).mockReset().mockResolvedValue({
      report: "overview",
      title: "Platform overview",
      generated_at: "2026-12-14T10:00:00Z",
      currency: "UGX",
      filters: {},
      summary: [
        { key: "product_net_sales", label: "Product net sales", value: "125000.00", format: "money" },
        { key: "pet_net_sales", label: "Pet net sales", value: "800000.00", format: "money" },
      ],
      sections: [],
    });
    vi.mocked(confirmAction).mockReset().mockResolvedValue(true);
    vi.mocked(requestReason).mockReset().mockResolvedValue("Verified payout");
  });

  it("shows supported report and withdrawal totals and clearly unavailable platform metrics", async () => {
    renderPage();
    expect(await screen.findByText("UGX 125,000")).toBeInTheDocument();
    expect(screen.getByText("UGX 800,000")).toBeInTheDocument();
    expect(screen.getByText("Customer payments received")).toBeInTheDocument();
    expect(screen.getAllByText("Unavailable")).toHaveLength(3);
  });

  it("loads withdrawal requests and approves a supported withdrawal", async () => {
    vi.mocked(walletApi.approveWithdrawal).mockResolvedValue({ ...withdrawal, status: "APPROVED" });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Withdrawals" }));
    expect(await screen.findByText("vendor@example.com")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View" }));
    await user.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(walletApi.approveWithdrawal).toHaveBeenCalledWith(41));
    expect(showSuccess).toHaveBeenCalled();
  });

  it("filters withdrawals by status through the API", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Withdrawals" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Status" }), "PAID");
    await waitFor(() => expect(walletApi.getWithdrawals).toHaveBeenCalledWith({ page: 1, page_size: 20, status: "PAID" }));
  });

  it("shows empty transaction and refund states", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Transactions" }));
    expect(await screen.findByText("No transactions")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Refunds & adjustments" }));
    expect(await screen.findByText("No refund requests")).toBeInTheDocument();
  });

  it("shows an API error and keeps unavailable metrics separate", async () => {
    vi.mocked(walletApi.getWithdrawals).mockRejectedValueOnce(new Error("Wallet service unavailable"));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Wallet service unavailable");
  });
});
