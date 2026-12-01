import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FormEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { ActionButton } from "../components/common/ActionButton";
import { IconActionButton } from "../components/common/IconActionButton";
import { AdminPageHeader } from "../components/common/AdminPageHeader";
import { AdminTable } from "../components/common/AdminTable";
import { Button } from "../components/common/Button";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { FormField } from "../components/common/FormField";
import { LoadingState } from "../components/common/LoadingState";
import { Modal } from "../components/common/Modal";
import { Pagination } from "../components/common/Pagination";
import { SearchFilterBar } from "../components/common/SearchFilterBar";
import { StatCard } from "../components/common/StatCard";
import { StatusBadge } from "../components/common/StatusBadge";

describe("Button", () => {
  it("defaults to a non-submit button and forwards native attributes", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    const onClick = vi.fn();
    render(<form onSubmit={onSubmit}><Button onClick={onClick} className="custom">Save</Button></form>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("admin-button--primary", "custom");
    await user.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(["primary", "secondary", "danger", "ghost"] as const)("supports the %s variant", (variant) => {
    render(<Button variant={variant}>Action</Button>);
    expect(screen.getByRole("button", { name: "Action" })).toHaveClass(`admin-button--${variant}`);
  });

  it("disables while loading and exposes its busy state", () => {
    render(<Button loading>Saving</Button>);
    expect(screen.getByRole("button", { name: "Saving" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Saving" })).toHaveAttribute("aria-busy", "true");
  });

  it("respects disabled and an explicit button type", () => {
    render(<Button type="submit" disabled>Submit</Button>);
    expect(screen.getByRole("button", { name: "Submit" })).toHaveAttribute("type", "submit");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  });
});

describe("ActionButton", () => {
  it.each(["approve", "reject", "neutral"] as const)("renders a labelled %s action", (tone) => {
    render(<ActionButton tone={tone}>Continue</ActionButton>);
    const button = screen.getByRole("button", { name: "Continue" });
    expect(button).toHaveClass(`admin-action-button--${tone}`);
    expect(button).not.toHaveTextContent(/[✓✕]/);
    expect(button.querySelector("svg")).not.toBeInTheDocument();
  });

  it("passes loading, disabled, and click behavior through", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<ActionButton tone="approve" loading onClick={onClick}>Approve</ActionButton>);
    const button = screen.getByRole("button", { name: "Approve" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("IconActionButton", () => {
  it("provides a consistent accessible icon button with a tooltip", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<IconActionButton icon={<span>icon</span>} label="Edit Milo" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Edit Milo" });
    expect(button).toHaveAttribute("title", "Edit Milo");
    expect(button).toHaveClass("admin-icon-action");
    await user.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("can show a short label and a destructive tone", () => {
    render(<IconActionButton icon={<span>trash</span>} label="Deactivate Milo" visibleLabel="Deactivate" tone="danger" />);
    const button = screen.getByRole("button", { name: "Deactivate Milo" });
    expect(button).toHaveAttribute("title", "Deactivate Milo");
    expect(button).toHaveClass("admin-icon-action--danger", "admin-icon-action--labeled");
    expect(within(button).getByText("Deactivate")).toBeInTheDocument();
  });
});

describe("StatusBadge and AdminPageHeader", () => {
  it.each(["success", "warning", "danger", "info", "neutral"] as const)("supports the %s status tone", (tone) => {
    render(<StatusBadge tone={tone}>Current</StatusBadge>);
    expect(screen.getByText("Current")).toHaveClass(`admin-status-badge--${tone}`);
  });

  it("defaults status badges to neutral", () => {
    render(<StatusBadge>Pending</StatusBadge>);
    expect(screen.getByText("Pending")).toHaveClass("admin-status-badge--neutral");
  });

  it("renders optional page header content and actions", () => {
    const { container } = render(<AdminPageHeader title="Applications" description="Review applications" actions={<button type="button">Export</button>} />);
    expect(screen.getByRole("heading", { name: "Applications", level: 1 })).toBeInTheDocument();
    expect(container.querySelector(".admin-page-header__breadcrumb")).not.toBeInTheDocument();
    expect(screen.getByText("Review applications")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
  });

  it("omits optional header elements when they are not supplied", () => {
    const { container } = render(<AdminPageHeader title="Overview" />);
    expect(screen.getByRole("heading", { name: "Overview" })).toBeInTheDocument();
    expect(container.querySelector(".admin-page-header__breadcrumb")).not.toBeInTheDocument();
    expect(container.querySelector(".admin-page-header__description")).not.toBeInTheDocument();
    expect(container.querySelector(".admin-page-header__actions")).not.toBeInTheDocument();
  });
});

describe("AdminTable and Pagination", () => {
  it("provides an accessible horizontal-scroll region and applies table props", () => {
    render(<AdminTable label="Applications" minWidth={720} className="compact" data-testid="applications"><thead><tr><th scope="col">Applicant</th></tr></thead><tbody><tr><td>Sam</td></tr></tbody></AdminTable>);
    expect(screen.getByRole("region", { name: "Applications" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("table")).toHaveClass("admin-table", "compact");
    expect(screen.getByRole("table")).toHaveStyle({ minWidth: "720px" });
    expect(screen.getByRole("columnheader", { name: "Applicant" })).toBeInTheDocument();
  });

  it("preserves caller styles when no minimum width is requested", () => {
    render(<AdminTable label="Users" wrapperClassName="users-table-scroll" style={{ width: "50%" }}><tbody><tr><td>Jo</td></tr></tbody></AdminTable>);
    expect(screen.getByRole("table")).toHaveStyle({ width: "50%" });
    expect(screen.getByRole("table")).not.toHaveStyle({ minWidth: "720px" });
    expect(screen.getByRole("region", { name: "Users" })).toHaveClass("users-table-scroll");
  });

  it("changes page and disables unavailable directions", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<Pagination page={1} totalPages={3} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(onChange).toHaveBeenCalledWith(2);

    rerender(<Pagination page={3} totalPages={3} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
  });

  it("respects disabled pagination and hides when there is one page", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<Pagination page={2} totalPages={4} onChange={onChange} disabled />);
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(onChange).not.toHaveBeenCalled();
    rerender(<Pagination page={1} totalPages={1} onChange={onChange} />);
    expect(screen.queryByRole("navigation", { name: "Pagination" })).not.toBeInTheDocument();
  });
});

describe("FormField", () => {
  it("connects the label, required semantics, hint and control", () => {
    render(<FormField id="email" label="Email" hint="Use your work address" required>{(attributes) => <input type="email" {...attributes} />}</FormField>);
    const input = screen.getByLabelText("Email *");
    expect(input).toHaveAttribute("id", "email");
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("aria-describedby", "email-hint");
    expect(screen.getByText("Use your work address")).toHaveAttribute("id", "email-hint");
  });

  it("associates validation errors and lets the error replace the hint description", () => {
    render(<FormField id="reason" label="Reason" hint="Optional guidance" error="Enter a reason">{(attributes) => <textarea {...attributes} />}</FormField>);
    const field = screen.getByLabelText("Reason");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAttribute("aria-describedby", "reason-error");
    expect(field).not.toBeRequired();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a reason");
    expect(screen.queryByText("Optional guidance")).not.toBeInTheDocument();
  });
});

describe("feedback and content components", () => {
  it("renders loading, error, empty and search/filter states accessibly", () => {
    render(<><LoadingState label="Loading applications" /><ErrorState message="Unable to load" /><EmptyState title="No applications" message="Check back later" icon={<span>paw</span>}><button type="button">Refresh</button></EmptyState><SearchFilterBar><button type="button">Filter</button></SearchFilterBar></>);
    expect(screen.getByRole("status", { name: "Loading applications" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load");
    expect(screen.getByRole("status", { name: "No applications" })).toHaveTextContent("Check back later");
    expect(screen.getByText("paw").parentElement).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", { name: "Refresh" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();
  });

  it("renders stat card values, optional icon and detail", () => {
    const { rerender } = render(<StatCard label="Pending" value={3} icon={<span>chart</span>} detail="Awaiting review" />);
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("3")).toHaveClass("admin-stat-card__value");
    expect(screen.getByText("Awaiting review")).toBeInTheDocument();
    expect(screen.getByText("chart").parentElement).toHaveAttribute("aria-hidden", "true");
    rerender(<StatCard label="Active" value="—" />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("Awaiting review")).not.toBeInTheDocument();
  });
});

describe("Modal and ConfirmDialog", () => {
  it("renders no dialog while closed and labels an open dialog", () => {
    const { rerender } = render(<Modal open={false} title="Details">Hidden</Modal>);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    rerender(<Modal open title="Details"><p>Visible content</p></Modal>);
    expect(screen.getByRole("dialog", { name: "Details" })).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("Visible content")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close dialog" })).not.toBeInTheDocument();
  });

  it("only closes from the backdrop when explicitly enabled", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { rerender, container } = render(<Modal open title="Details" onClose={onClose}>Body</Modal>);
    await user.click(container.querySelector(".admin-modal-backdrop")!);
    expect(onClose).not.toHaveBeenCalled();
    rerender(<Modal open title="Details" onClose={onClose} closeOnBackdrop>Body</Modal>);
    await user.click(container.querySelector(".admin-modal-backdrop")!);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("supports close button and optional footer", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Modal open title="Details" onClose={onClose} footer={<button type="button">Done</button>}>Body</Modal>);
    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
  });

  it.each(["approve", "reject"] as const)("confirms a %s action and allows cancellation", async (tone) => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    const { rerender } = render(<ConfirmDialog open title="Confirm change" message="Proceed?" confirmLabel="Confirm" tone={tone} onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole("dialog", { name: "Confirm change" })).toHaveTextContent("Proceed?");
    expect(screen.getByRole("button", { name: "Confirm" })).toHaveClass(`admin-action-button--${tone}`);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    rerender(<ConfirmDialog open={false} title="Confirm change" message="Proceed?" confirmLabel="Confirm" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("disables confirmation and cancellation while busy", () => {
    render(<ConfirmDialog open title="Delete record" message="This cannot be undone." confirmLabel="Delete" busy onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete" })).toHaveAttribute("aria-busy", "true");
  });
});
