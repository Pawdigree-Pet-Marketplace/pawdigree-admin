import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UserManagement from "../pages/auth/UserManagement";
import { adminApi, type ManagedUser } from "../services/adminApi";

vi.mock("../services/adminApi", () => ({
  adminApi: {
    getUsers: vi.fn(),
    activateUser: vi.fn(),
    deactivateUser: vi.fn(),
    suspendUser: vi.fn(),
  },
}));

const userRecord: ManagedUser = {
  id: 44,
  username: "amina",
  first_name: "Amina",
  last_name: "Nabirye",
  email: "amina@example.test",
  role: "CUSTOMER",
  status: "active",
  is_active: true,
};

const mockGetUsers = vi.mocked(adminApi.getUsers);

describe("UserManagement loading states", () => {
  beforeEach(() => {
    mockGetUsers.mockReset().mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [userRecord],
    });
  });

  it("shows a five-column skeleton while keeping filters available", () => {
    mockGetUsers.mockReturnValue(new Promise(() => {}));
    const { container } = render(<UserManagement />);

    expect(screen.getByRole("status", { name: "Loading users…" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Search by name, username or email...")).toBeInTheDocument();
    const table = container.querySelector("table[aria-hidden='true']");
    expect(table?.querySelectorAll("thead th")).toHaveLength(5);
    expect(table?.querySelectorAll("tbody tr")).toHaveLength(6);
  });

  it("shows the empty state for a successful empty response", async () => {
    mockGetUsers.mockResolvedValueOnce({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    render(<UserManagement />);

    expect(await screen.findByText("No users found")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders users returned by a successful request", async () => {
    render(<UserManagement />);

    expect(await screen.findByText("Amina Nabirye")).toBeInTheDocument();
    expect(screen.getByText("amina@example.test")).toBeInTheDocument();
  });

  it("does not show an empty state after failure and can retry", async () => {
    const user = userEvent.setup();
    mockGetUsers
      .mockRejectedValueOnce(new Error("User directory unavailable"))
      .mockResolvedValueOnce({
        count: 1,
        next: null,
        previous: null,
        results: [userRecord],
      });
    render(<UserManagement />);

    expect(await screen.findByRole("alert")).toHaveTextContent("User directory unavailable");
    expect(screen.queryByText("No users found")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /refresh/i }));
    expect(await screen.findByText("Amina Nabirye")).toBeInTheDocument();
  });
});
