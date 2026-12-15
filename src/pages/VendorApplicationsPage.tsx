import { useCallback, useEffect, useMemo, useState } from "react";
import {
  adminApi,
  type VendorApplicationApi,
  type VendorApiStatus,
  type VendorDecision,
  type VendorDocument,
} from "../services/adminApi";
import { confirmAction } from "../utils/notifications";
import { ApiError, apiDownload } from "../services/api";
import { ActionButton } from "../components/common/ActionButton";
import { AdminPageHeader } from "../components/common/AdminPageHeader";
import { AdminTable } from "../components/common/AdminTable";
import { Button } from "../components/common/Button";
import { VendorDocumentPreview } from "../components/admin/VendorDocumentPreview";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { SkeletonBlock, SkeletonRegion } from "../components/common/skeletons";
import { Modal } from "../components/common/Modal";
import { SearchFilterBar } from "../components/common/SearchFilterBar";
import { StatusBadge } from "../components/common/StatusBadge";
import {
  Search,
  Eye,
  CheckCircle,
  Clock,
  FileText,
  Building2,
  Store,
  MapPin,
  Phone,
  Mail,
  AlertTriangle,
  LoaderCircle,
  Download,
} from "lucide-react";
import "./VendorApplicationsPage.css";

type VendorStatus =
  | "Pending"
  | "Approved"
  | "Changes Requested"
  | "Suspended"
  | "Rejected"
  | "Draft";

type BusinessType =
  | "Product Seller"
  | "Service Provider"
  | "Pet Sale / Adoption";

const documentTypeLabels: Record<string, string> = {
  REGISTRATION: "Business Trading Licence",
  TAX: "Tax Records",
  OTHER: "Other",
  PROFESSIONAL_CERTIFICATE: "Professional Certificate",
  SUPPORTING_DOCUMENT: "Supporting Document",
};

function formatDocumentType(value: string): string {
  return (
    documentTypeLabels[value] ??
    value
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/\b\w/g, (character) => character.toUpperCase())
  );
}

function formatDocumentStatus(value: string): string {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatFileSize(sizeBytes: number | null): string {
  if (sizeBytes === null || !Number.isFinite(sizeBytes) || sizeBytes < 0) {
    return "Size unavailable";
  }
  if (sizeBytes < 1024) return `${sizeBytes} B`;

  const units = ["KiB", "MiB", "GiB"];
  let size = sizeBytes;
  let unitIndex = -1;
  do {
    size /= 1024;
    unitIndex += 1;
  } while (size >= 1024 && unitIndex < units.length - 1);

  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

type VendorApplication = {
  id: string;
  businessName: string;
  businessTypes: string[];
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  documents: VendorDocument[];
  images: Array<{
    id: string | number;
    image?: string;
    alt_text?: string;
  }>;
  submittedDate: string;
  status: VendorStatus;
  reviewMessage: string;
};

// Convert API status values into readable labels.
function mapApiStatus(status: VendorApiStatus): VendorStatus {
  switch (status) {
    case "changes_requested":
      return "Changes Requested";
    case "approved":
      return "Approved";
    case "suspended":
      return "Suspended";
    case "rejected":
      return "Rejected";
    case "draft":
      return "Draft";
    case "pending":
    default:
      return "Pending";
  }
}

// Convert API business type values into readable labels.
function formatBusinessType(value: unknown): string {
  if (typeof value !== "string") return "";

  const normalized = value.toLowerCase().trim();

  const knownTypes: Record<string, BusinessType> = {
    product_seller: "Product Seller",
    "product seller": "Product Seller",
    service_provider: "Service Provider",
    "service provider": "Service Provider",
    pet_sale_adoption: "Pet Sale / Adoption",
    pet_sale_and_adoption: "Pet Sale / Adoption",
    pet_sales_and_adoption: "Pet Sale / Adoption",
    "pet sale / adoption": "Pet Sale / Adoption",
    "pet sale and adoption": "Pet Sale / Adoption",
    pet_sale: "Pet Sale / Adoption",
    adoption: "Pet Sale / Adoption",
  };

  if (knownTypes[normalized]) {
    return knownTypes[normalized];
  }

  // Preserve an unfamiliar API value instead of hiding it.
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

// Support multiple business types and the previous single-type API field.
function getBusinessTypes(application: VendorApplicationApi): string[] {
  const extendedApplication = application as VendorApplicationApi & {
    business_types?: unknown;
    business_type?: unknown;
  };

  const apiTypes =
    extendedApplication.business_types ??
    extendedApplication.business_type;

  if (Array.isArray(apiTypes)) {
    return [
      ...new Set(
        apiTypes
          .map((item) => {
            if (typeof item === "string") {
              return formatBusinessType(item);
            }

            if (item && typeof item === "object") {
              const typeObject = item as {
                value?: unknown;
                name?: unknown;
                business_type?: unknown;
              };

              return formatBusinessType(
                typeObject.value ??
                  typeObject.name ??
                  typeObject.business_type,
              );
            }

            return "";
          })
          .filter(Boolean),
      ),
    ];
  }

  const singleType = formatBusinessType(apiTypes);

  return singleType ? [singleType] : [];
}

function mapVendorApplication(
  application: VendorApplicationApi,
): VendorApplication {
  return {
    id: application.id,
    businessName: application.name,
    businessTypes: getBusinessTypes(application),
    ownerName: application.vendor_username || "Owner not provided",
    email:
      application.email || application.vendor_email || "Email not provided",
    phone: application.contact || "Phone not provided",
    address:
      [application.address, application.city_district]
        .filter(Boolean)
        .join(", ") || "Address not provided",
    documents: application.documents ?? [],
    images: application.images ?? [],
    submittedDate: application.created_at
      ? new Date(application.created_at).toLocaleDateString()
      : "Date not provided",
    status: mapApiStatus(application.verification_status),
    reviewMessage:
      application.decision_reason || application.vendor_response || "",
  };
}

const statusOptions: Array<"All" | VendorStatus> = [
  "All",
  "Pending",
  "Approved",
  "Changes Requested",
  "Suspended",
  "Rejected",
];

export function VendorApplicationsPage() {
  const [applications, setApplications] = useState<VendorApplication[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | VendorStatus>("All");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewMessage, setReviewMessage] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(true);
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [previewDocumentId, setPreviewDocumentId] = useState<string | null>(null);
  const [downloadingDocumentId, setDownloadingDocumentId] = useState<string | null>(null);
  const [documentDownloadError, setDocumentDownloadError] = useState<{
    documentId: string;
    message: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [totalVendors, setTotalVendors] = useState(0);
  const [totalBusinesses, setTotalBusinesses] = useState(0);
  const [nextPage, setNextPage] = useState<string | null>(null);
  const [previousPage, setPreviousPage] = useState<string | null>(null);

  // Fetch vendor applications in one place.
  const loadApplications = useCallback(async () => {
    try {
      const response = await adminApi.getVendorApplications("all", page);

      // Draft applications are not ready for the admin review queue.
      const submittedApplications = response.results.filter(
        (application) => application.verification_status !== "draft",
      );

      setApplications(submittedApplications.map(mapVendorApplication));
      setNextPage(response.next);
      setPreviousPage(response.previous);
      setError("");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load vendor applications. Please try again.",
      );
      setApplications([]);
      setNextPage(null);
      setPreviousPage(null);
    } finally {
      setLoading(false);
    }
  }, [page]);

  // Load unique vendor and total business counts across every API page.
  useEffect(() => {
    let cancelled = false;

    const fetchTotals = async () => {
      try {
        const totals = await adminApi.getVendorApplicationTotals();

        if (cancelled) return;

        setTotalVendors(totals.totalVendors);
        setTotalBusinesses(totals.totalBusinesses);
      } catch (err) {
        if (!cancelled) {
          console.error("Unable to load vendor and business totals:", err);
        }
      }
    };

    void fetchTotals();

    return () => {
      cancelled = true;
    };
  }, []);

  // Reload when the page changes.
  useEffect(() => {
    let cancelled = false;

    Promise.resolve().then(() => {
      if (!cancelled) {
        void loadApplications();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [loadApplications]);

  // Search and status filtering.
  const filteredApplications = useMemo(() => {
    const search = searchTerm.toLowerCase().trim();

    return applications.filter((application) => {
      const searchableBusinessTypes = application.businessTypes
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        application.businessName.toLowerCase().includes(search) ||
        application.ownerName.toLowerCase().includes(search) ||
        application.email.toLowerCase().includes(search) ||
        searchableBusinessTypes.includes(search);

      const matchesStatus =
        statusFilter === "All" || application.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [applications, searchTerm, statusFilter]);

  const selectedApplication =
    applications.find((application) => application.id === selectedId) ?? null;

  // Status counts are based on the currently loaded API page.
  const counts = {
    vendors: totalVendors,
    businesses: totalBusinesses,
    pending: applications.filter((item) => item.status === "Pending").length,
    approved: applications.filter((item) => item.status === "Approved").length,
    suspended: applications.filter((item) => item.status === "Suspended").length,
  };

  function selectStatusFilter(status: "All" | VendorStatus) {
    setStatusFilter(status);
    setSearchTerm("");
  }

  function openReview(application: VendorApplication) {
    setSelectedId(application.id);
    setReviewMessage(application.reviewMessage);
    setFeedback("");
    setPreviewDocumentId(null);
    setDocumentDownloadError(null);
  }

  function closeReview() {
    if (submittingDecision) return;

    setSelectedId(null);
    setReviewMessage("");
    setFeedback("");
    setPreviewDocumentId(null);
    setDocumentDownloadError(null);
  }

  async function submitDecision(
    action: VendorDecision,
    successStatus: VendorStatus,
    reason = "",
  ) {
    if (!selectedApplication || submittingDecision) return;

    if (
      (action === "request_changes" || action === "suspend") &&
      !reason.trim()
    ) {
      setFeedback(
        action === "request_changes"
          ? "Please explain what the vendor needs to change."
          : "Please provide a reason for suspending this vendor.",
      );
      return;
    }

    if (action === "suspend") {
  const confirmed = await confirmAction({
    title: "Suspend vendor?",
    text: `Are you sure you want to suspend ${selectedApplication.businessName}?`,
    confirmButtonText: "Yes, suspend vendor",
    cancelButtonText: "Cancel",
    danger: true,
  });

  if (!confirmed) return;
}
    setSubmittingDecision(true);
    setFeedback("");

    try {
      await adminApi.decideVendorApplication(
        selectedApplication.id,
        action,
        reason.trim() || undefined,
      );

      const businessName = selectedApplication.businessName;

      setSelectedId(null);
      setReviewMessage("");
      setPreviewDocumentId(null);
      setDocumentDownloadError(null);
      setFeedback(
        `${businessName} was successfully updated to "${successStatus}".`,
      );

      await loadApplications();
    } catch (err) {
      setFeedback(
        err instanceof ApiError
          ? err.message
          : "The decision could not be submitted. Please try again.",
      );
    } finally {
      setSubmittingDecision(false);
    }
  }

  function requestChanges() {
    void submitDecision("request_changes", "Changes Requested", reviewMessage);
  }

  function suspendVendor() {
    void submitDecision("suspend", "Suspended", reviewMessage);
  }

  function approveVendor() {
    void submitDecision("approve", "Approved");
  }

  function reapproveVendor() {
    void submitDecision("reapprove", "Approved");
  }

  async function downloadDocument(document: VendorDocument) {
    if (downloadingDocumentId !== null) return;

    setDownloadingDocumentId(document.document_id);
    setDocumentDownloadError(null);

    try {
      await apiDownload(document.download_url, document.original_filename);
    } catch (downloadError) {
      setDocumentDownloadError({
        documentId: document.document_id,
        message:
          downloadError instanceof Error
            ? downloadError.message
            : "Unable to download this document. Please try again.",
      });
    } finally {
      setDownloadingDocumentId(null);
    }
  }

  function getStatusTone(status: VendorStatus) {
    switch (status) {
      case "Pending": return "warning" as const;
      case "Approved": return "success" as const;
      case "Changes Requested": return "info" as const;
      case "Suspended":
      case "Rejected": return "danger" as const;
      default: return "neutral" as const;
    }
  }

  return (
    <section className="vendor-applications-page">
      <AdminPageHeader
        title="Vendor Applications"
        description="Review vendor applications, verify documents, and manage vendor approval status."
      />

      {!loading && error && (
        <ErrorState message={error}><Button variant="secondary" onClick={() => void loadApplications()}>Try again</Button></ErrorState>
      )}

      {feedback && !selectedApplication && (
        <div className="vendor-feedback" role="status">
          <CheckCircle size={18} />
          <span>{feedback}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback("")}
          >
            ×
          </button>
        </div>
      )}
            {/* Clickable vendor statistics cards */}
      <div className="vendor-stats-grid">
        <button
          type="button"
          className={`vendor-stat-card vendor-stat-card-clickable ${
            statusFilter === "All" ? "vendor-stat-card-active" : ""
          }`}
          aria-pressed={statusFilter === "All"}
          onClick={() => selectStatusFilter("All")}
        >
          <div className="vendor-stat-icon">
            <Building2 size={22} />
          </div>
          <div>
            <p>Total Vendors</p>
            <h2>{counts.vendors}</h2>
          </div>
        </button>

        <button
          type="button"
          className="vendor-stat-card vendor-stat-card-clickable"
          onClick={() => selectStatusFilter("All")}
        >
          <div className="vendor-stat-icon">
            <Store size={22} />
          </div>
          <div>
            <p>Total Businesses</p>
            <h2>{counts.businesses}</h2>
          </div>
        </button>

        <button
          type="button"
          className={`vendor-stat-card vendor-stat-card-clickable ${
            statusFilter === "Pending" ? "vendor-stat-card-active" : ""
          }`}
          aria-pressed={statusFilter === "Pending"}
          onClick={() => selectStatusFilter("Pending")}
        >
          <div className="vendor-stat-icon pending-icon">
            <Clock size={22} />
          </div>
          <div>
            <p>Pending Review</p>
            <h2>{counts.pending}</h2>
          </div>
        </button>

        <button
          type="button"
          className={`vendor-stat-card vendor-stat-card-clickable ${
            statusFilter === "Approved" ? "vendor-stat-card-active" : ""
          }`}
          aria-pressed={statusFilter === "Approved"}
          onClick={() => selectStatusFilter("Approved")}
        >
          <div className="vendor-stat-icon approved-icon">
            <CheckCircle size={22} />
          </div>
          <div>
            <p>Approved</p>
            <h2>{counts.approved}</h2>
          </div>
        </button>

        <button
          type="button"
          className={`vendor-stat-card vendor-stat-card-clickable ${
            statusFilter === "Suspended" ? "vendor-stat-card-active" : ""
          }`}
          aria-pressed={statusFilter === "Suspended"}
          onClick={() => selectStatusFilter("Suspended")}
        >
          <div className="vendor-stat-icon suspended-icon">
            <AlertTriangle size={22} />
          </div>
          <div>
            <p>Suspended</p>
            <h2>{counts.suspended}</h2>
          </div>
        </button>
      </div>

      <section className="vendor-applications-card">
        <div className="vendor-list-heading">
          <div>
            <h2>Vendor Management Queue</h2>
            <p>Review applications and manage vendor accounts.</p>
          </div>

          <span className="vendor-result-count">
            {filteredApplications.length} result
            {filteredApplications.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="vendor-toolbar">
          <SearchFilterBar>
          <div className="vendor-search">
            <Search size={19} />
            <input
              type="search"
              placeholder="Search business, owner, email or business type..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              aria-label="Search vendor applications"
            />
          </div>

          <select
            className="vendor-status-filter"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as "All" | VendorStatus)
            }
            aria-label="Filter by vendor status"
          >
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status === "All" ? "All statuses" : status}
              </option>
            ))}
          </select>
          </SearchFilterBar>
        </div>

        {loading ? (
          <SkeletonRegion label="Loading vendor applications…">
            <AdminTable
              label="Vendor applications"
              minWidth={850}
              className="vendor-applications-table"
              aria-hidden="true"
            >
              <thead>
                <tr>
                  <th scope="col">Business</th>
                  <th scope="col">Owner</th>
                  <th scope="col">Business Type</th>
                  <th scope="col">Date Submitted</th>
                  <th scope="col">Status</th>
                  <th scope="col">Review</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 5 }, (_, index) => (
                  <tr key={index}>
                    <td>
                      <div className="vendor-business-cell">
                        <SkeletonBlock width={43} height={43} borderRadius={12} />
                        <div>
                          <SkeletonBlock width={112} height={12} />
                          <SkeletonBlock width={145} height={10} />
                        </div>
                      </div>
                    </td>
                    <td><SkeletonBlock width="75%" height={14} /></td>
                    <td><SkeletonBlock width={94} height={24} borderRadius={7} /></td>
                    <td><SkeletonBlock width={82} height={14} /></td>
                    <td><SkeletonBlock width={72} height={24} borderRadius="var(--radius-pill)" /></td>
                    <td><SkeletonBlock width={64} height={34} borderRadius={8} /></td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          </SkeletonRegion>
        ) : error ? null : filteredApplications.length === 0 ? <EmptyState title="No matching vendor applications" message="Try changing the search text or selected status." /> : (
          <AdminTable label="Vendor applications" minWidth={850} className="vendor-applications-table">
            <thead>
              <tr>
                <th scope="col">Business</th>
                <th scope="col">Owner</th>
                <th scope="col">Business Type</th>
                <th scope="col">Date Submitted</th>
                <th scope="col">Status</th>
                <th scope="col">Review</th>
              </tr>
            </thead>

            <tbody>
              {filteredApplications.map((application) => (
                <tr key={application.id}>
                  <td>
                    <div className="vendor-business-cell">
                      <div className="vendor-business-avatar">
                        <Building2 size={20} />
                      </div>
                      <div>
                        <strong>{application.businessName}</strong>
                        <span>{application.email}</span>
                      </div>
                    </div>
                  </td>

                  <td>{application.ownerName}</td>

                  <td>
                    <div className="vendor-category-list">
                      {application.businessTypes.length > 0 ? (
                        application.businessTypes.map((businessType) => (
                          <span
                            className="vendor-category-tag"
                            key={businessType}
                          >
                            {businessType}
                          </span>
                        ))
                      ) : (
                        <span className="vendor-category-tag">
                          Not provided
                        </span>
                      )}
                    </div>
                  </td>

                  <td>{application.submittedDate}</td>

                  <td>
                    <StatusBadge tone={getStatusTone(application.status)}>{application.status}</StatusBadge>
                  </td>

                  <td>
                    <Button
                      type="button"
                      variant="secondary"
                      className="vendor-review-button"
                      onClick={() => openReview(application)}
                    >
                      <Eye size={16} />
                      View
                    </Button>
                  </td>
                </tr>
              ))}

            </tbody>
          </AdminTable>
        )}
      </section>

      <div className="vendor-pagination">
        <Button variant="secondary"
          type="button"
          disabled={!previousPage || loading}
          onClick={() => setPage((currentPage) => currentPage - 1)}
        >
          Previous
        </Button>

        <span>Page {page}</span>

        <Button variant="secondary"
          type="button"
          disabled={!nextPage || loading}
          onClick={() => setPage((currentPage) => currentPage + 1)}
        >
          Next
        </Button>
      </div>
      {selectedApplication && (
        <Modal open title="Review Vendor" onClose={closeReview} closeOnBackdrop>
          <div className="vendor-review-panel">
            <p className="vendor-eyebrow">VENDOR APPLICATION</p>
            <div className="vendor-review-business">
              <div className="vendor-business-avatar large-avatar">
                <Building2 size={28} />
              </div>
              <div>
                <h3>{selectedApplication.businessName}</h3>
                <StatusBadge tone={getStatusTone(selectedApplication.status)}>{selectedApplication.status}</StatusBadge>
              </div>
            </div>

            {selectedApplication.status === "Draft" && (
              <div className="vendor-feedback" role="status">
                <Clock size={18} />
                <span>
                  This application has not yet been submitted by the vendor.
                  Review actions will become available once the vendor submits
                  the required documents.
                </span>
              </div>
            )}

            <div className="vendor-detail-section">
              <h3>Business and Owner Details</h3>

              <div className="vendor-detail-row">
                <Building2 size={17} />
                <div>
                  <span>Owner</span>
                  <strong>{selectedApplication.ownerName}</strong>
                </div>
              </div>

              <div className="vendor-detail-row">
                <Mail size={17} />
                <div>
                  <span>Email</span>
                  <strong>{selectedApplication.email}</strong>
                </div>
              </div>

              <div className="vendor-detail-row">
                <Phone size={17} />
                <div>
                  <span>Phone</span>
                  <strong>{selectedApplication.phone}</strong>
                </div>
              </div>

              <div className="vendor-detail-row">
                <MapPin size={17} />
                <div>
                  <span>Business Address</span>
                  <strong>{selectedApplication.address}</strong>
                </div>
              </div>

              <div className="vendor-detail-row">
                <Clock size={17} />
                <div>
                  <span>Date Submitted</span>
                  <strong>{selectedApplication.submittedDate}</strong>
                </div>
              </div>
            </div>

            <div className="vendor-detail-section">
              <h3>Business Types</h3>
              <div className="vendor-category-list">
                {selectedApplication.businessTypes.length > 0 ? (
                  selectedApplication.businessTypes.map((businessType) => (
                    <span className="vendor-category-tag" key={businessType}>
                      {businessType}
                    </span>
                  ))
                ) : (
                  <span className="vendor-category-tag">Not provided</span>
                )}
              </div>
            </div>

            <div className="vendor-detail-section">
              <h3>Submitted Documents</h3>

              <div className="vendor-documents-list">
                {selectedApplication.documents.length > 0 ? (
                  selectedApplication.documents.map((document) => (
                    <div
                      className={`vendor-document-item${document.review_status === "SUPERSEDED" ? " vendor-document-item--superseded" : ""}`}
                      key={document.document_id}
                    >
                      <FileText size={19} />

                      <div className="vendor-document-content">
                        <div className="vendor-document-info">
                          <strong>{formatDocumentType(document.document_type)}</strong>
                          <span className="vendor-document-filename">
                            {document.original_filename}
                          </span>
                          <span>
                            {formatFileSize(document.size_bytes)} · Version {document.version}
                          </span>
                          <span className="vendor-document-status">
                            Status: {formatDocumentStatus(document.review_status)}
                          </span>
                          {document.review_status === "SUPERSEDED" && (
                            <span className="vendor-document-version-note">
                              Superseded version
                            </span>
                          )}
                        {document.correction_reason && (
                            <span>
                              Correction note: {document.correction_reason}
                            </span>
                        )}
                        </div>

                        <div className="vendor-document-actions">
                          <Button
                            type="button"
                            variant="secondary"
                            className="vendor-document-action"
                            aria-label={
                              previewDocumentId === document.document_id
                                ? `Close preview for ${document.original_filename}`
                                : `Preview ${document.original_filename}`
                            }
                            aria-expanded={previewDocumentId === document.document_id}
                            onClick={() =>
                              setPreviewDocumentId((current) =>
                                current === document.document_id
                                  ? null
                                  : document.document_id,
                              )
                            }
                          >
                            <Eye size={16} aria-hidden="true" />
                            {previewDocumentId === document.document_id
                              ? "Close preview"
                              : "Preview"}
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            className="vendor-document-action"
                            aria-label={`Download ${document.original_filename}`}
                            disabled={
                              downloadingDocumentId !== null &&
                              downloadingDocumentId !== document.document_id
                            }
                            loading={downloadingDocumentId === document.document_id}
                            onClick={() => void downloadDocument(document)}
                          >
                            <Download size={16} aria-hidden="true" />
                            Download
                          </Button>
                        </div>

                        {documentDownloadError?.documentId === document.document_id && (
                          <p className="vendor-document-download-error" role="alert">
                            {documentDownloadError.message}
                          </p>
                        )}

                        {previewDocumentId === document.document_id && (
                          <VendorDocumentPreview document={document} />
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p>No documents have been submitted for this application.</p>
                )}
              </div>
            </div>

            {selectedApplication.reviewMessage && (
              <div className="vendor-review-message">
                <strong>Previous review note</strong>
                <p>{selectedApplication.reviewMessage}</p>
              </div>
            )}
                        {selectedApplication.status !== "Draft" &&
              selectedApplication.status !== "Rejected" && (
                <div className="vendor-detail-section">
                  <label
                    className="vendor-review-label"
                    htmlFor="vendor-review-message"
                  >
                    Review Notes
                  </label>

                  <textarea
                    id="vendor-review-message"
                    value={reviewMessage}
                    onChange={(event) => setReviewMessage(event.target.value)}
                    placeholder="Explain any missing documents or required changes..."
                    rows={3}
                    disabled={submittingDecision}
                  />

                  <p className="vendor-review-help">
                    Required when requesting changes. You may also add a note
                    before suspending a vendor.
                  </p>
                </div>
              )}

            {submittingDecision && (
              <div className="vendor-feedback" role="status">
                <LoaderCircle size={18} />
                <span>Processing decision. Please wait...</span>
              </div>
            )}

            <div className="vendor-review-actions">
              {selectedApplication.status === "Pending" && (
                <>
                  <ActionButton
                    type="button"
                    tone="approve"
                    onClick={approveVendor}
                    disabled={submittingDecision}
                  >
                    Approve
                  </ActionButton>

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={requestChanges}
                    disabled={submittingDecision}
                  >
                    <FileText size={17} />
                    Request Changes
                  </Button>
                </>
              )}

              {selectedApplication.status === "Approved" && (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={requestChanges}
                    disabled={submittingDecision}
                  >
                    <FileText size={17} />
                    Request Changes
                  </Button>

                  <ActionButton
                    type="button"
                    tone="reject"
                    onClick={suspendVendor}
                    disabled={submittingDecision}
                  >
                    Suspend
                  </ActionButton>
                </>
              )}

              {selectedApplication.status === "Suspended" && (
                <ActionButton
                  type="button"
                  tone="approve"
                  onClick={reapproveVendor}
                  disabled={submittingDecision}
                >
                  Re-approve
                </ActionButton>
              )}

              {selectedApplication.status === "Changes Requested" && (
                <p className="vendor-review-help">
                  Waiting for the vendor to make the requested changes and
                  resubmit the application.
                </p>
              )}

              {selectedApplication.status === "Rejected" && (
                <p className="vendor-review-help">
                  This application has been rejected. No further review actions
                  are currently available.
                </p>
              )}
            </div>

            {feedback && (
              <div
                className="vendor-feedback vendor-feedback-error"
                role="alert"
              >
                <AlertTriangle size={18} />
                <span>{feedback}</span>
              </div>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}

export default VendorApplicationsPage;
