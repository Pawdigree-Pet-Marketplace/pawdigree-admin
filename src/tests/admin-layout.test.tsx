import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminLayout from "../components/layout/AdminLayout";

vi.mock("../services/adminApi", () => ({
  adminApi: { getUnreadNotificationCount: vi.fn().mockResolvedValue({ unread: 2 }) },
}));

function renderLayout(currentPath = "/admin/dashboard", onLogout = vi.fn()) {
  return render(
    <MemoryRouter initialEntries={[currentPath]}>
      <AdminLayout currentPath={currentPath} onLogout={onLogout} roleLabel="Admin" title="Dashboard">
        <p>Page contents</p>
      </AdminLayout>
    </MemoryRouter>,
  );
}

describe("AdminLayout", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("role", "ADMIN");
  });

  it("renders the shared shell, page content, active navigation and notification entry", async () => {
    renderLayout();
    expect(screen.getByRole("banner")).toHaveTextContent("Dashboard");
    expect(screen.getByRole("main")).toHaveTextContent("Page contents");
    const navigationRegions = screen.getAllByRole("navigation", { name: "Admin navigation" });
    const currentDashboardLinks = navigationRegions.flatMap((region) => within(region).getAllByRole("link", { name: "Dashboard" })).filter((link) => link.getAttribute("aria-current") === "page");
    expect(currentDashboardLinks.length).toBeGreaterThan(0);
    expect(await screen.findByRole("link", { name: "Notifications, 2 unread" })).toBeInTheDocument();
  });

  it("opens and closes the responsive navigation", async () => {
    const user = userEvent.setup();
    renderLayout();
    const sidebar = screen.getByRole("complementary");
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    expect(sidebar).toHaveClass("open");
    await user.click(within(sidebar).getByRole("button", { name: "Close menu" }));
    expect(sidebar).not.toHaveClass("open");
  });

  it("exposes sidebar collapse state and toggles it", async () => {
    const user = userEvent.setup();
    const { container } = renderLayout();
    const shell = container.querySelector(".admin-shell")!;
    const collapse = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(collapse).toHaveAttribute("aria-expanded", "true");
    await user.click(collapse);
    expect(shell).toHaveClass("sidebar-collapsed");
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps logout delegated to the existing authentication handler", async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();
    renderLayout("/admin/dashboard", onLogout);
    await user.click(screen.getByRole("button", { name: "Log out" }));
    expect(onLogout).toHaveBeenCalledOnce();
  });
});
