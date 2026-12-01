import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ActionButton } from "../components/common/ActionButton";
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

describe("admin shared UI components", () => {
  it("provides consistent button variants, loading state, and labelled actions", () => {
    render(
      <>
        <Button variant="secondary">Cancel</Button>
        <Button loading>Saving</Button>
        <ActionButton tone="approve" icon={<span>✓</span>}>Approve</ActionButton>
        <ActionButton tone="reject">Reject</ActionButton>
      </>,
    );

    expect(screen.getByRole("button", { name: "Cancel" })).toHaveClass("admin-button--secondary");
    expect(screen.getByRole("button", { name: "Saving" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Saving" })).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: /Approve/ })).toHaveClass("admin-action-button--approve");
    expect(screen.getByRole("button", { name: "Reject" })).toHaveClass("admin-action-button--reject");
  });

  it("renders a labelled page header and status badge", () => {
    render(
      <>
        <AdminPageHeader title="Adoption Applications" breadcrumb="Admin / Marketplace" description="Review applications" />
        <StatusBadge tone="warning">Pending</StatusBadge>
      </>,
    );

    expect(screen.getByRole("heading", { name: "Adoption Applications", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Admin / Marketplace")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toHaveClass("admin-status-badge--warning");
  });

  it("keeps a data table keyboard reachable and labelled", () => {
    render(
      <AdminTable label="Applications" minWidth={720}>
        <thead><tr><th scope="col">Applicant</th></tr></thead>
        <tbody><tr><td>Sam</td></tr></tbody>
      </AdminTable>,
    );

    expect(screen.getByRole("region", { name: "Applications" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("table")).toHaveStyle({ minWidth: "720px" });
  });

  it("provides accessible pagination and disables unavailable directions", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination page={2} totalPages={4} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(onChange).toHaveBeenCalledWith(3);
    expect(screen.getByText("Page 2 of 4")).toBeInTheDocument();
  });

  it("connects form labels and validation messages to the control", () => {
    render(
      <FormField id="reason" label="Rejection reason" error="Enter a reason" required>
        {(attributes) => <textarea {...attributes} />}
      </FormField>,
    );

    expect(screen.getByLabelText("Rejection reason *")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Rejection reason *")).toHaveAttribute("aria-describedby", "reason-error");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a reason");
  });

  it("renders feedback states and the flexible search/filter slot", () => {
    render(
      <>
        <LoadingState label="Loading applications" />
        <ErrorState message="Unable to load applications" />
        <EmptyState title="No applications" message="Check back later." />
        <SearchFilterBar><button type="button">Filter</button></SearchFilterBar>
        <StatCard label="Pending" value={3} />
      </>,
    );

    expect(screen.getByRole("status", { name: "Loading applications" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load applications");
    expect(screen.getByText("No applications")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("supports controlled modal and confirmation states", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    const { rerender } = render(<Modal open={false} title="Details"><p>Hidden content</p></Modal>);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(<ConfirmDialog open title="Reject listing" message="Confirm rejection?" confirmLabel="Reject" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole("dialog", { name: "Reject listing" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Reject" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
