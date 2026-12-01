import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminApi, type AdminNotification } from "../services/adminApi";
import { ApiError } from "../services/api";
import { AdminNotificationsPage } from "../pages/AdminNotificationsPage";

vi.mock("../services/adminApi", () => ({ adminApi: {
  getMyNotifications: vi.fn(), getUnreadNotificationCount: vi.fn(),
  markNotificationRead: vi.fn(), markAllNotificationsRead: vi.fn(),
} }));

const notices: AdminNotification[] = [
  { notification_id: 8, type: "REFUND_REQUIRED", message: "A refund needs review.", business_id: null, business_name: null, reference_type: "vendor_order", reference_id: "41", is_read: false, created_at: "2026-11-01T10:00:00Z", updated_at: "2026-11-01T10:00:00Z" },
  { notification_id: 7, type: "PAYMENT_CONFIRMED", message: "Payment confirmed.", business_id: null, business_name: null, reference_type: "order", reference_id: "40", is_read: true, created_at: "2026-10-31T10:00:00Z", updated_at: "2026-10-31T10:00:00Z" },
];

function renderPage() {
  return render(<MemoryRouter><AdminNotificationsPage /></MemoryRouter>);
}

describe("AdminNotificationsPage", () => {
  beforeEach(() => {
    vi.mocked(adminApi.getMyNotifications).mockReset().mockResolvedValue({ count: 2, next: null, previous: null, results: notices });
    vi.mocked(adminApi.getUnreadNotificationCount).mockReset().mockResolvedValue({ unread: 1 });
    vi.mocked(adminApi.markNotificationRead).mockReset().mockResolvedValue({ ...notices[0], is_read: true });
    vi.mocked(adminApi.markAllNotificationsRead).mockReset().mockResolvedValue({ unread: 0 });
  });

  it("loads API-shaped notifications and routes supported references", async () => {
    renderPage();
    expect(await screen.findByText("A refund needs review.")).toBeInTheDocument();
    expect(screen.getByText("Your account has 1 unread notification.")).toBeInTheDocument();
    const relatedLinks = screen.getAllByRole("link", { name: "Open related page" });
    expect(relatedLinks).toHaveLength(2);
    expect(relatedLinks[0]).toHaveAttribute("href", "/admin/orders");
    expect(relatedLinks[1]).toHaveAttribute("href", "/admin/orders");
    expect(screen.getByText("A refund needs review.").closest("li")).toHaveClass("is-unread");
    expect(screen.getByText("Payment confirmed.").closest("li")).toHaveClass("is-read");
    expect(screen.getByRole("button", { name: "Mark as read" })).toBeInTheDocument();
  });

  it("marks one or all notifications read and refreshes the topbar indicator", async () => {
    const dispatch = vi.spyOn(window, "dispatchEvent");
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("A refund needs review.");
    await user.click(screen.getByRole("button", { name: "Mark as read" }));
    await waitFor(() => expect(adminApi.markNotificationRead).toHaveBeenCalledWith(8));
    expect(screen.getByText("Your account has 0 unread notifications.")).toBeInTheDocument();
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "admin-notifications-updated" }));
    expect(screen.getByRole("button", { name: "Mark all read" })).toBeDisabled();
  });

  it("applies notification type and read-status filters through the API", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("A refund needs review.");

    await user.selectOptions(screen.getByRole("combobox", { name: "Filter notifications by type" }), "REFUND_REQUIRED");
    await waitFor(() => expect(adminApi.getMyNotifications).toHaveBeenLastCalledWith(1, { type: "REFUND_REQUIRED", is_read: undefined }));

    await user.selectOptions(screen.getByRole("combobox", { name: "Filter notifications by read status" }), "unread");
    await waitFor(() => expect(adminApi.getMyNotifications).toHaveBeenLastCalledWith(1, { type: "REFUND_REQUIRED", is_read: false }));
  });

  it("paginates based on the backend count", async () => {
    vi.mocked(adminApi.getMyNotifications)
      .mockResolvedValueOnce({ count: 21, next: "?page=2", previous: null, results: [notices[0]] })
      .mockResolvedValueOnce({ count: 21, next: null, previous: "?page=1", results: [notices[1]] });
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("A refund needs review.");
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(await screen.findByText("Payment confirmed.")).toBeInTheDocument();
    expect(adminApi.getMyNotifications).toHaveBeenLastCalledWith(2, { type: undefined, is_read: undefined });
  });

  it("does not offer a link for unsupported references", async () => {
    vi.mocked(adminApi.getMyNotifications).mockResolvedValueOnce({
      count: 1, next: null, previous: null,
      results: [{ ...notices[0], type: "CONVERSATION_MESSAGE", reference_type: "conversation" }],
    });
    renderPage();
    expect(await screen.findByText("A refund needs review.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open related page" })).not.toBeInTheDocument();
  });

  it("routes each supported reference type to an existing admin page", async () => {
    const mappings = [
      ["BUSINESS_VERIFICATION", "business", "/admin/vendors/list"],
      ["LISTING_REJECTED", "pet", "/admin/listings/pets"],
      ["NEW_ORDER", "product", "/admin/listings/merch"],
      ["LISTING_APPROVED", "service", "/admin/listings/services"],
      ["ORDER_STATUS", "order", "/admin/orders"],
      ["NEW_ORDER", "vendor_order", "/admin/orders"],
      ["BOOKING_NEW", "booking", "/admin/bookings"],
      ["ADOPTION_UPDATE", "adoption", "/admin/adoptions"],
      ["NEW_REVIEW", "pet", "/admin/reviews"],
    ] as const;
    const records: AdminNotification[] = mappings.map(([type, reference_type], index) => ({
      notification_id: index + 1,
      type,
      message: `Notice ${index + 1}`,
      business_id: null,
      business_name: null,
      reference_type,
      reference_id: String(index + 1),
      is_read: true,
      created_at: "2026-11-01T10:00:00Z",
      updated_at: "2026-11-01T10:00:00Z",
    }));
    vi.mocked(adminApi.getMyNotifications).mockResolvedValueOnce({ count: records.length, next: null, previous: null, results: records });
    renderPage();
    await screen.findByText("Notice 1");

    for (const [index, [, , destination]] of mappings.entries()) {
      const notificationRow = screen.getByText(`Notice ${index + 1}`).closest("li");
      expect(notificationRow).not.toBeNull();
      expect(within(notificationRow as HTMLElement).getByRole("link", { name: "Open related page" })).toHaveAttribute("href", destination);
    }
  });

  it("marks all notifications read", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("A refund needs review.");
    await user.click(screen.getByRole("button", { name: "Mark all read" }));

    await waitFor(() => expect(adminApi.markAllNotificationsRead).toHaveBeenCalledOnce());
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    rows.forEach((row) => expect(within(row).getByText("Read")).toBeInTheDocument());
    expect(screen.getByText("Your account has 0 unread notifications.")).toBeInTheDocument();
  });

  it("renders loading, empty, and API error states", async () => {
    let finishLoad!: (value: { count: number; next: null; previous: null; results: AdminNotification[] }) => void;
    vi.mocked(adminApi.getMyNotifications).mockReturnValueOnce(new Promise((resolve) => { finishLoad = resolve; }));
    const { unmount } = renderPage();
    expect(screen.getByText("Loading notifications…")).toBeInTheDocument();
    finishLoad({ count: 0, next: null, previous: null, results: [] });
    expect(await screen.findByText("No notifications")).toBeInTheDocument();
    unmount();

    vi.mocked(adminApi.getMyNotifications).mockRejectedValueOnce(new ApiError("Notifications unavailable", 503));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Notifications unavailable");
    expect(screen.queryByText("No notifications")).not.toBeInTheDocument();
  });
});
