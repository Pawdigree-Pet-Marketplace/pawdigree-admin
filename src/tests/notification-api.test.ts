import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminApi } from "../services/adminApi";
import { apiRequest } from "../services/api";

vi.mock("../services/api", () => ({
  apiRequest: vi.fn(),
  unwrapList: vi.fn(),
  ApiError: class ApiError extends Error {},
}));

describe("notification API methods", () => {
  beforeEach(() => vi.mocked(apiRequest).mockReset());

  it("fetches a typed paginated page and encodes type/read filters", async () => {
    const response = { count: 21, next: "?page=2", previous: null, results: [] };
    vi.mocked(apiRequest).mockResolvedValueOnce(response);

    await expect(adminApi.getMyNotifications(1, { type: "REFUND_REQUIRED", is_read: false })).resolves.toBe(response);
    expect(apiRequest).toHaveBeenCalledWith("/notification/?page=1&is_read=false&type=REFUND_REQUIRED");
  });

  it("fetches the unread count", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ unread: 5 });
    await expect(adminApi.getUnreadNotificationCount()).resolves.toEqual({ unread: 5 });
    expect(apiRequest).toHaveBeenCalledWith("/notification/unread-count/");
  });

  it("uses bodyless POSTs for individual and bulk read actions", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ notification_id: 12, is_read: true });
    vi.mocked(apiRequest).mockResolvedValueOnce({ unread: 0 });

    await adminApi.markNotificationRead(12);
    await adminApi.markAllNotificationsRead();

    expect(apiRequest).toHaveBeenNthCalledWith(1, "/notification/12/read/", { method: "POST" });
    expect(apiRequest).toHaveBeenNthCalledWith(2, "/notification/mark-all-read/", { method: "POST" });
  });

  it("propagates API errors for the page to display", async () => {
    const error = new Error("Notifications unavailable");
    vi.mocked(apiRequest).mockRejectedValueOnce(error);
    await expect(adminApi.getMyNotifications()).rejects.toBe(error);
  });
});
