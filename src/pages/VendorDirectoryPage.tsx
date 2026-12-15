import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Store } from "lucide-react";
import { adminApi, type PaginatedVendorApplications } from "../services/adminApi";
import { ApiError } from "../services/api";
import { SkeletonBlock, SkeletonRegion } from "../components/common/skeletons";
import { confirmAction, showError, showSuccess } from "../utils/notifications";
import "./auth/AdminManagement.css";
import "./VendorDirectoryPage.css";

const vendorColumns = [
  "Business",
  "Vendor",
  "Contact",
  "Business type",
  "Location",
  "Approved",
  "Status",
  "Action",
] as const;

export function VendorDirectoryPage() {
  const [data, setData] = useState<PaginatedVendorApplications | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedDescriptions, setExpandedDescriptions] = useState<Set<string>>(
    new Set()
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await adminApi.getVendorApplications("approved", page));
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Could not load approved vendors."
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleStatusChange = async (
    vendorId: string,
    vendorName: string,
    currentlyActive: boolean
  ) => {
    const nextStatus = !currentlyActive;
    const confirmed = await confirmAction({
      title: `${nextStatus ? "Activate" : "Deactivate"} business?`,
      text: `Are you sure you want to ${nextStatus ? "activate" : "deactivate"} ${vendorName}?`,
      confirmButtonText: `Yes, ${nextStatus ? "activate" : "deactivate"}`,
      danger: !nextStatus,
    });

    if (!confirmed) return;

    setUpdatingId(vendorId);
    try {
      const updatedBusiness = await adminApi.updateBusinessStatus(
        vendorId,
        nextStatus
      );

      setData((current) => current
        ? {
            ...current,
            results: current.results.map((vendor) =>
              vendor.id === vendorId
                ? { ...vendor, is_active: updatedBusiness.is_active }
                : vendor
            ),
          }
        : current
      );

      showSuccess(
        `${vendorName} has been ${nextStatus ? "activated" : "deactivated"}.`
      );
    } catch (cause) {
      showError(
        cause instanceof ApiError
          ? cause.message
          : `Could not ${nextStatus ? "activate" : "deactivate"} this business.`
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleDescription = (vendorId: string) => {
    setExpandedDescriptions((current) => {
      const next = new Set(current);
      if (next.has(vendorId)) {
        next.delete(vendorId);
      } else {
        next.add(vendorId);
      }
      return next;
    });
  };

  return (
    <main className="admin-management-page">
      <section className="admin-management-heading">
        <div>
          <h1>Vendors</h1>
          <p className="admin-management-description">
            Approved businesses and vendor contact details.
          </p>
        </div>
        <button
          type="button"
          className="admin-refresh-button"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw size={16} />
          {loading ? "Loading..." : "Refresh"}
        </button>
      </section>

      {error && <div className="login-error" role="alert">{error}</div>}

      <section className="admin-management-table-card">
        <div className="admin-table-heading">
          <div>
            <h2>Approved vendors</h2>
            <p>
              {loading ? (
                <SkeletonBlock width={92} height={12} />
              ) : error ? (
                "— businesses"
              ) : (
                `${data?.count ?? 0} businesses`
              )}
            </p>
          </div>
        </div>

        <div className="admin-management-table-wrapper vendor-directory-table-scroll">
          {loading ? (
            <SkeletonRegion
              label="Loading approved vendors…"
              className="admin-skeleton-region"
            >
              <table
                className="admin-management-table vendor-directory-table"
                aria-hidden="true"
              >
                <colgroup>
                  <col /><col /><col /><col /><col /><col /><col /><col />
                </colgroup>
                <thead className="vendor-directory-table__head">
                  <tr>{vendorColumns.map((column) => <th key={column}>{column}</th>)}</tr>
                </thead>
                <tbody>
                  {Array.from({ length: 5 }, (_, index) => (
                    <tr key={index}>
                      <td data-label="Business">
                        <div className="vendor-directory-cell-content">
                          <SkeletonBlock width="75%" height={14} />
                          <SkeletonBlock width="90%" height={11} />
                        </div>
                      </td>
                      <td data-label="Vendor">
                        <div className="vendor-directory-cell-content">
                          <SkeletonBlock width="70%" height={14} />
                          <SkeletonBlock width="85%" height={11} />
                        </div>
                      </td>
                      <td data-label="Contact"><SkeletonBlock width="85%" height={13} /></td>
                      <td data-label="Business type"><SkeletonBlock width="75%" height={13} /></td>
                      <td data-label="Location"><SkeletonBlock width="90%" height={13} /></td>
                      <td data-label="Approved"><SkeletonBlock width={70} height={13} /></td>
                      <td data-label="Status"><SkeletonBlock width={64} height={24} borderRadius="var(--radius-pill)" /></td>
                      <td data-label="Action"><SkeletonBlock width={82} height={32} borderRadius={8} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SkeletonRegion>
          ) : error ? null : (
            <table className="admin-management-table vendor-directory-table">
              <colgroup>
                <col /><col /><col /><col /><col /><col /><col /><col />
              </colgroup>
              <thead className="vendor-directory-table__head">
                <tr>{vendorColumns.map((column) => <th key={column}>{column}</th>)}</tr>
              </thead>
              <tbody>
                {!data?.results.length ? (
                <tr>
                  <td colSpan={8} className="admin-empty-cell vendor-directory-state-cell">
                    <div className="admin-empty-state">
                      <span className="admin-empty-icon"><Store size={24} /></span>
                      <h3>No approved vendors found</h3>
                    </div>
                  </td>
                </tr>
                ) : (
                data.results.map((vendor) => {
                  const expanded = expandedDescriptions.has(vendor.id);
                  const hasLongDescription = (vendor.description?.length ?? 0) > 100;

                  return (
                    <tr key={vendor.id}>
                      <td data-label="Business">
                        <div className="vendor-directory-cell-content">
                          <strong>{vendor.name}</strong>
                          <span className="admin-table-secondary">
                            {vendor.description
                              ? expanded || !hasLongDescription
                                ? vendor.description
                                : `${vendor.description.slice(0, 100)}
`
                              : ""}
                          </span>
                          {hasLongDescription && (
                            <button
                              type="button"
                              className="vendor-directory-description-toggle"
                              aria-expanded={expanded}
                              onClick={() => toggleDescription(vendor.id)}
                            >
                              {expanded ? "See less" : "See more"}
                            </button>
                          )}
                        </div>
                      </td>
                      <td data-label="Vendor">
                        <div className="vendor-directory-cell-content">
                          <strong>{vendor.vendor_username || "—"}</strong>
                          <span className="admin-table-secondary">
                            {vendor.vendor_email || ""}
                          </span>
                        </div>
                      </td>
                      <td data-label="Contact">{vendor.contact || vendor.email || "—"}</td>
                      <td data-label="Business type">
                        {vendor.business_type?.replaceAll("_", " ") || "—"}
                      </td>
                      <td data-label="Location">
                        {[vendor.city_district, vendor.address].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td data-label="Approved">
                        {vendor.reviewed_at
                          ? new Date(vendor.reviewed_at).toLocaleDateString()
                          : "—"}
                      </td>
                      <td data-label="Status">
                        <span
                          className={`vendor-directory-status ${
                            vendor.is_active
                              ? "vendor-directory-status--active"
                              : "vendor-directory-status--inactive"
                          }`}
                        >
                          {vendor.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td data-label="Action">
                        <button
                          type="button"
                          className={`vendor-directory-status-button ${
                            vendor.is_active
                              ? "vendor-directory-status-button--deactivate"
                              : "vendor-directory-status-button--activate"
                          }`}
                          disabled={updatingId !== null}
                          onClick={() =>
                            void handleStatusChange(
                              vendor.id,
                              vendor.name,
                              vendor.is_active
                            )
                          }
                        >
                          {updatingId === vendor.id
                            ? "Updating..."
                            : vendor.is_active
                              ? "Deactivate"
                              : "Activate"}
                        </button>
                      </td>
                    </tr>
                  );
                })
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="admin-table-footer admin-directory-footer">
          <span>Page {page}</span>
          <div className="admin-pagination">
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={!data?.previous || loading}
            >
              <ChevronLeft size={17} />Previous
            </button>
            <button
              type="button"
              aria-label="Next page"
              onClick={() => setPage((value) => value + 1)}
              disabled={!data?.next || loading}
            >
              Next<ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
