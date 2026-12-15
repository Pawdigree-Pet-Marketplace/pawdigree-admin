import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminApi, type Category } from "../services/adminApi";
import { ApiError } from "../services/api";
import { CategoriesManagement } from "../pages/CategoriesManagement";
import { confirmAction } from "../utils/notifications";

vi.mock("../services/adminApi", () => ({ adminApi: {
  getCategories: vi.fn(), createCategory: vi.fn(), updateCategory: vi.fn(),
  deactivateCategory: vi.fn(), activateCategory: vi.fn(),
} }));

vi.mock("../utils/notifications", () => ({
  confirmAction: vi.fn(),
}));

const categories: Category[] = [
  { id: 1, name: "Grooming", description: "Baths and trims", kind: "services", is_active: true },
  { id: 2, name: "Boarding", description: "Overnight stays", kind: "pets", is_active: false },
];

describe("CategoriesManagement", () => {
  beforeEach(() => {
    vi.mocked(confirmAction).mockReset().mockResolvedValue(true);
    vi.mocked(adminApi.getCategories).mockResolvedValue([...categories]);
    vi.mocked(adminApi.createCategory).mockResolvedValue({ ...categories[0], id: 3 });
    vi.mocked(adminApi.updateCategory).mockResolvedValue(categories[0]);
    vi.mocked(adminApi.deactivateCategory).mockResolvedValue(undefined);
    vi.mocked(adminApi.activateCategory).mockResolvedValue(categories[1]);
  });

  it("loads, searches, filters by kind, and shows an empty result", async () => {
    const user = userEvent.setup();
    render(<CategoriesManagement />);
    expect(await screen.findByText("Grooming")).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox", { name: "Filter categories by kind" }), "pets");
    expect(screen.getByText("Boarding")).toBeInTheDocument();
    expect(screen.queryByText("Grooming")).not.toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Search categories" }), "no match");
    expect(screen.getByText("No matching categories")).toBeInTheDocument();
  });

  it("shows a table skeleton while categories are loading", () => {
    vi.mocked(adminApi.getCategories).mockReturnValue(new Promise(() => {}));
    const { container } = render(<CategoriesManagement />);

    expect(screen.getByRole("status", { name: "Loading categories…" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add category/i })).toBeInTheDocument();
    const table = container.querySelector("table[aria-hidden='true']");
    expect(table?.querySelectorAll("thead th")).toHaveLength(5);
    expect(table?.querySelectorAll("tbody tr")).toHaveLength(6);
  });

  it("shows the empty state only after a successful empty response", async () => {
    vi.mocked(adminApi.getCategories).mockResolvedValueOnce([]);
    render(<CategoriesManagement />);

    expect(await screen.findByText("No categories yet")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("creates a category with the selected kind and trimmed fields", async () => {
    const user = userEvent.setup();
    render(<CategoriesManagement />);
    await screen.findByText("Grooming");
    await user.click(screen.getByRole("button", { name: /add category/i }));
    await user.type(screen.getByLabelText("Category name"), " Training ");
    await user.selectOptions(screen.getByRole("combobox", { name: "Category kind" }), "pets");
    await user.type(screen.getByLabelText(/Description/), " Classes ");
    await user.click(screen.getByRole("button", { name: "Create category" }));
    await waitFor(() => expect(adminApi.createCategory).toHaveBeenCalledWith({ name: "Training", description: "Classes", kind: "pets" }));
    expect(adminApi.getCategories).toHaveBeenCalledTimes(2);
  });


it("edits categories and confirms status changes", async () => {
  const user = userEvent.setup();

  render(<CategoriesManagement />);

  await screen.findByText("Grooming");

  await user.click(screen.getByRole("button", { name: "Edit Grooming" }));
  await user.clear(screen.getByLabelText("Category name"));
  await user.type(screen.getByLabelText("Category name"), "Pet spa");
  await user.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() =>
    expect(adminApi.updateCategory).toHaveBeenCalledWith(1, {
      name: "Pet spa",
      description: "Baths and trims",
      kind: "services",
    }),
  );

  await user.click(
    await screen.findByRole("button", { name: "Deactivate Grooming" }),
  );

  expect(confirmAction).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Deactivate category?",
      text: 'Are you sure you want to deactivate "Grooming"?',
      confirmButtonText: "Yes, deactivate",
      cancelButtonText: "Cancel",
      danger: true,
    }),
  );

  await waitFor(() =>
    expect(adminApi.deactivateCategory).toHaveBeenCalledWith(1),
  );

  await user.click(
    await screen.findByRole("button", { name: "Activate Boarding" }),
  );

  expect(confirmAction).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({
      title: "Activate category?",
      text: 'Are you sure you want to activate "Boarding"?',
      confirmButtonText: "Yes, activate",
      cancelButtonText: "Cancel",
      danger: false,
    }),
  );

  await waitFor(() =>
    expect(adminApi.activateCategory).toHaveBeenCalledWith(2),
  );
});


  it("surfaces a load error without showing an empty state and keeps retry available", async () => {
    const user = userEvent.setup();
    vi.mocked(adminApi.getCategories).mockRejectedValueOnce(new ApiError("Could not load categories", 500));
    render(<CategoriesManagement />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load categories");
    expect(screen.queryByText("No categories yet")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Refresh categories" }));
    expect(await screen.findByText("Grooming")).toBeInTheDocument();
  });
});
