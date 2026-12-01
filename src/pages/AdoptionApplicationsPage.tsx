import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, RefreshCw, X } from "lucide-react";
import { ActionButton } from "../components/common/ActionButton";
import { AdminPageHeader } from "../components/common/AdminPageHeader";
import { AdminTable } from "../components/common/AdminTable";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { FormField } from "../components/common/FormField";
import { LoadingState } from "../components/common/LoadingState";
import { Modal } from "../components/common/Modal";
import { StatusBadge } from "../components/common/StatusBadge";
import { adminApi, type AdoptionApplication } from "../services/adminApi";
import { ApiError } from "../services/api";
import "./AdoptionApplicationsPage.css";

const errorText = (error: unknown) => error instanceof ApiError ? error.message : "Could not load adoption applications.";
const readable = (value: string) => value.toLowerCase().replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase());
const statusTone = (status: AdoptionApplication["status"]) => {
  if (status === "APPROVED") return "success" as const;
  if (status === "REJECTED") return "danger" as const;
  if (status === "PENDING" || status === "INFO_REQUESTED") return "warning" as const;
  return "neutral" as const;
};

export function AdoptionApplicationsPage() {
  const [applications, setApplications] = useState<AdoptionApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<AdoptionApplication | null>(null);
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setApplications(await adminApi.getAdoptionApplications());
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function submitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await adminApi.decideAdoptionApplication(selected.application_id, decision, reason.trim());
      setSelected(null);
      setReason("");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not update the application.");
    } finally {
      setBusy(false);
    }
  }

  function openDecision(application: AdoptionApplication, nextDecision: "APPROVED" | "REJECTED") {
    setSelected(application);
    setDecision(nextDecision);
    setReason("");
    setError("");
  }

  return (
    <section className="adoption-applications-page">
      <AdminPageHeader
        title="Adoption Applications"
        breadcrumb="Admin / Marketplace Operations"
        description="Review applications for pets across the marketplace."
        actions={<Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={16} aria-hidden="true" />{loading ? "Loading…" : "Refresh"}</Button>}
      />
      {error && !selected && <ErrorState message={error}><Button variant="secondary" onClick={() => void load()} disabled={loading}>Try again</Button></ErrorState>}

      <section className="adoption-applications-card" aria-labelledby="adoption-applications-table-heading">
        <div className="adoption-applications-card__heading">
          <div>
            <h2 id="adoption-applications-table-heading">Applications</h2>
            {!loading && !error && <p>{applications.length} applications returned by the marketplace API.</p>}
          </div>
        </div>

        {loading ? <LoadingState label="Loading adoption applications…" /> : error ? null : applications.length === 0 ? (
          <EmptyState title="No adoption applications" message="New applications will appear here when customers apply to adopt a pet." />
        ) : (
          <AdminTable label="Adoption applications" minWidth={960} className="adoption-applications-table">
            <thead><tr>
              <th scope="col">Applicant</th><th scope="col">Pet</th><th scope="col">Home</th><th scope="col">Experience</th><th scope="col">Status</th><th scope="col">Submitted</th><th scope="col">Decision</th>
            </tr></thead>
            <tbody>{applications.map((application) => {
              const actionable = application.status === "PENDING" || application.status === "INFO_REQUESTED";
              return <tr key={application.application_id}>
                <td><div className="adoption-applications-table__person"><strong>{application.customer_username}</strong><span>{application.customer_email}</span></div></td>
                <td><strong>{application.pet_name || `Pet #${application.pet}`}</strong><span className="adoption-applications-table__secondary">{application.has_other_pets ? `Other pets: ${application.other_pets_details || "Yes"}` : "No other pets"}</span></td>
                <td>{readable(application.home_type)}{application.has_outdoor_space ? " · Outdoor space" : ""}</td>
                <td>{readable(application.previous_pet_experience)}</td>
                <td><StatusBadge tone={statusTone(application.status)}>{readable(application.status)}</StatusBadge></td>
                <td>{application.created_at ? new Date(application.created_at).toLocaleDateString() : "—"}</td>
                <td>{actionable ? <div className="adoption-applications-table__actions">
                  <ActionButton tone="approve" icon={<Check size={15} />} onClick={() => openDecision(application, "APPROVED")}>Approve</ActionButton>
                  <ActionButton tone="reject" icon={<X size={15} />} onClick={() => openDecision(application, "REJECTED")}>Reject</ActionButton>
                </div> : application.decision_reason || "—"}</td>
              </tr>;
            })}</tbody>
          </AdminTable>
        )}
      </section>

      <Modal
        open={Boolean(selected)}
        title={`${decision === "APPROVED" ? "Approve" : "Reject"} application`}
        onClose={() => { if (!busy) setSelected(null); }}
        footer={<>
          <Button type="submit" form="adoption-decision-form" variant={decision === "APPROVED" ? "primary" : "danger"} loading={busy}>{busy ? "Saving…" : `Confirm ${decision === "APPROVED" ? "approval" : "rejection"}`}</Button>
          <Button variant="secondary" onClick={() => setSelected(null)} disabled={busy}>Cancel</Button>
        </>}
      >
        {selected && <>
          <p className="adoption-applications-dialog__summary"><strong>{selected.customer_username}</strong><span>{selected.pet_name || `Pet #${selected.pet}`}</span></p>
          {selected.message && <p className="adoption-applications-dialog__message">{selected.message}</p>}
          {error && <ErrorState message={error} />}
          <form id="adoption-decision-form" onSubmit={submitDecision}>
            <FormField id="adoption-decision-reason" label="Decision reason" hint="Optional. Add context for the applicant." >
              {(attributes) => <textarea {...attributes} rows={4} maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} disabled={busy} />}
            </FormField>
          </form>
        </>}
      </Modal>
    </section>
  );
}
