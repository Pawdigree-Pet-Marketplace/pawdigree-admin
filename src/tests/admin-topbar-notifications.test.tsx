import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminTopbar from "../components/admin/AdminTopbar";
import { adminApi } from "../services/adminApi";

vi.mock("../services/adminApi", () => ({
  adminApi: { getUnreadNotificationCount: vi.fn() },
}));

function renderTopbar() {
  return render(<MemoryRouter><AdminTopbar onMenuClick={vi.fn()} onLogout={vi.fn()} /></MemoryRouter>);
}

describe("AdminTopbar notifications", () => {
  beforeEach(() => {
    vi.mocked(adminApi.getUnreadNotificationCount).mockReset().mockResolvedValue({ unread: 2 });
  });

  it("shows the unread count and links to the notifications page", async () => {
    renderTopbar();
    const link = await screen.findByRole("link", { name: "Notifications, 2 unread" });
    expect(link).toHaveAttribute("href", "/admin/notifications");
    expect(screen.getByText("2")).toHaveClass("admin-notification-badge");
  });

  it("hides the badge when there are no unread notifications", async () => {
    vi.mocked(adminApi.getUnreadNotificationCount).mockResolvedValueOnce({ unread: 0 });
    renderTopbar();
    expect(await screen.findByRole("link", { name: "Notifications" })).toBeInTheDocument();
    expect(document.querySelector(".admin-notification-badge")).not.toBeInTheDocument();
  });

  it("caps the visible badge at 99+ while keeping the actual count accessible", async () => {
    vi.mocked(adminApi.getUnreadNotificationCount).mockResolvedValueOnce({ unread: 127 });
    renderTopbar();
    expect(await screen.findByRole("link", { name: "Notifications, 127 unread" })).toBeInTheDocument();
    expect(screen.getByText("99+")).toBeInTheDocument();
  });

  it("keeps the bell available when the unread-count API fails", async () => {
    vi.mocked(adminApi.getUnreadNotificationCount).mockRejectedValueOnce(new Error("Network unavailable"));
    renderTopbar();
    expect(await screen.findByRole("link", { name: "Notifications" })).toHaveAttribute("href", "/admin/notifications");
    expect(document.querySelector(".admin-notification-badge")).not.toBeInTheDocument();
  });

  it("refreshes the count after a notification read event", async () => {
    vi.mocked(adminApi.getUnreadNotificationCount)
      .mockResolvedValueOnce({ unread: 1 })
      .mockResolvedValueOnce({ unread: 0 });
    renderTopbar();
    expect(await screen.findByRole("link", { name: "Notifications, 1 unread" })).toBeInTheDocument();

    await act(async () => {
      window.dispatchEvent(new Event("admin-notifications-updated"));
    });
    expect(await screen.findByRole("link", { name: "Notifications" })).toBeInTheDocument();
    expect(adminApi.getUnreadNotificationCount).toHaveBeenCalledTimes(2);
  });
});
