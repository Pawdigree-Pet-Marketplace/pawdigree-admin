
import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  MessageCircle,
} from "lucide-react";
import { ApiError } from "../../services/api";
import { AdminPageHeader } from "../../components/common/AdminPageHeader";
import { AdminTable } from "../../components/common/AdminTable";
import { Button } from "../../components/common/Button";
import {
  supportApi,
  type SupportRequest,
  type SupportRequestFilters,
  type SupportRequesterType,
  type SupportStatus,
  type SupportCategory,
} from "../../services/supportApi";
import "./SupportPage.css";

const PAGE_SIZE = 20;

interface Filters {
  requester_type: string;
  status: string;
  category: string;
  assigned_to: string;
  search: string;
}

const initialFilters: Filters = {
  requester_type: "",
  status: "",
  category: "",
  assigned_to: "",
  search: "",
};

const STATUSES: SupportStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
];

const CATEGORIES: SupportCategory[] = [
  "ACCOUNT_PROFILE",
  "PET_ADOPTION",
  "PET_SALES",
  "ACCOUNT_VERIFICATION",
  "PET_LISTINGS",
  "MERCHANDISE_ORDERS",
  "PAYMENTS_REFUNDS",
  "PAYMENTS_EARNINGS",
  "SERVICE_BOOKINGS",
  "SERVICES_AVAILABILITY",
  "GENERAL_ENQUIRIES",
  "TECHNICAL_ISSUES",
  "OTHER",
];

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong while loading support requests.";
}

function formatLabel(value: string): string {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function SupportPage() {
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [appliedFilters, setAppliedFilters] =
    useState<Filters>(initialFilters);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchRequests = useCallback(
    (currentPage: number, currentFilters: Filters) => {
      const query: SupportRequestFilters = {
        page: currentPage,
        page_size: PAGE_SIZE,
      };

      if (currentFilters.requester_type) {
        query.requester_type =
          currentFilters.requester_type as SupportRequesterType;
      }

      if (currentFilters.status) {
        query.status = currentFilters.status as SupportStatus;
      }

      if (currentFilters.category) {
        query.category = currentFilters.category as SupportCategory;
      }

      if (currentFilters.assigned_to) {
        query.assigned_to = currentFilters.assigned_to;
      }

      if (currentFilters.search.trim()) {
        query.search = currentFilters.search.trim();
      }

      return supportApi.getRequests(query);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    fetchRequests(page, appliedFilters)
      .then((response) => {
        if (cancelled) return;

        setRequests(response.results ?? []);
        setTotalCount(response.count ?? 0);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(getErrorMessage(err));
        setRequests([]);
        setTotalCount(0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchRequests, page, appliedFilters]);

  const handleFilterChange = (
    field: keyof Filters,
    value: string,
  ) => {
    setFilters((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleApplyFilters = () => {
    setPage(1);
    setError("");
    setAppliedFilters({ ...filters });
  };

  const handleClearFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setPage(1);
    setError("");
  };

  const handleRequesterChange = (value: string) => {
    const nextFilters = {
      ...filters,
      requester_type: value,
    };

    setFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setPage(1);
  };

  const handleRefresh = () => {
    setRefreshing(true);

    fetchRequests(page, appliedFilters)
      .then((response) => {
        setRequests(response.results ?? []);
        setTotalCount(response.count ?? 0);
        setError("");
      })
      .catch((err: unknown) => {
        setError(getErrorMessage(err));
      })
      .finally(() => {
        setRefreshing(false);
      });
  };

  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE),
  );

  const hasFilters = Object.values(filters).some(
    (value) => value.trim() !== "",
  );

  return (
    <div className="support-page">
      <AdminPageHeader
        title="Support"
        description="Manage customer and vendor support requests from one central queue."
        actions={
          <Button
            variant="secondary"
            onClick={handleRefresh}
            disabled={loading || refreshing}
          >
            <RefreshCw
              size={17}
              className={refreshing ? "support-spin" : ""}
            />
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        }
      />

      <section className="support-overview">
        <div className="support-overview-icon">
          <MessageCircle size={25} />
        </div>
        <div>
          <h2>Support Requests</h2>
          <p>
            {loading
              ? "Loading requests..."
              : `${totalCount.toLocaleString()} request${totalCount === 1 ? "" : "s"} found`}
          </p>
        </div>
      </section>

      <section className="support-request-tabs" aria-label="Filter by requester">
        <button
          type="button"
          className={!filters.requester_type ? "active" : ""}
          onClick={() => handleRequesterChange("")}
        >
          All Requests
        </button>
        <button
          type="button"
          className={filters.requester_type === "CUSTOMER" ? "active" : ""}
          onClick={() => handleRequesterChange("CUSTOMER")}
        >
          Customer Requests
        </button>
        <button
          type="button"
          className={filters.requester_type === "VENDOR" ? "active" : ""}
          onClick={() => handleRequesterChange("VENDOR")}
        >
          Vendor Requests
        </button>
      </section>

      <section className="support-filters">
        <div className="support-filter-heading">
          <Filter size={18} />
          <h2>Filter requests</h2>
        </div>

        <div className="support-filter-grid">
          <div className="support-filter-field">
            <label htmlFor="support-status">Status</label>
            <select
              id="support-status"
              value={filters.status}
              onChange={(event) =>
                handleFilterChange("status", event.target.value)
              }
            >
              <option value="">All statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatLabel(status)}
                </option>
              ))}
            </select>
          </div>

          <div className="support-filter-field">
            <label htmlFor="support-category">Category</label>
            <select
              id="support-category"
              value={filters.category}
              onChange={(event) =>
                handleFilterChange("category", event.target.value)
              }
            >
              <option value="">All categories</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {formatLabel(category)}
                </option>
              ))}
            </select>
          </div>

          <div className="support-filter-field">
            <label htmlFor="support-assigned">Assignment</label>
            <select
              id="support-assigned"
              value={
                filters.assigned_to === "unassigned"
                  ? "unassigned"
                  : filters.assigned_to
                    ? "assigned"
                    : ""
              }
              onChange={(event) =>
                handleFilterChange(
                  "assigned_to",
                  event.target.value === "unassigned"
                    ? "unassigned"
                    : event.target.value === "assigned"
                      ? "assigned"
                      : "",
                )
              }
            >
              <option value="">All requests</option>
              <option value="unassigned">Unassigned</option>
              <option value="assigned">Assigned requests</option>
            </select>
          </div>

          <div className="support-filter-field">
            <label htmlFor="support-search">Search requests</label>
            <input
              id="support-search"
              type="search"
              placeholder="Ticket reference, subject or requester..."
              value={filters.search}
              onChange={(event) =>
                handleFilterChange("search", event.target.value)
              }
            />
          </div>
        </div>

        <div className="support-filter-actions">
          <button
            type="button"
            className="support-apply-button"
            onClick={handleApplyFilters}
          >
            <Search size={16} />
            Apply Filters
          </button>

          <button
            type="button"
            className="support-clear-button"
            onClick={handleClearFilters}
            disabled={!hasFilters}
          >
            <X size={16} />
            Clear Filters
          </button>
        </div>
      </section>

      <section className="support-table-card">
        <div className="support-table-header">
          <div>
            <h2>Support Queue</h2>
            <p>
              {loading
                ? "Loading support requests..."
                : `${totalCount.toLocaleString()} total request${totalCount === 1 ? "" : "s"}`}
            </p>
          </div>
        </div>

        {error && (
          <div className="support-error">
            <div>
              <strong>Unable to load support requests</strong>
              <p>{error}</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
            >
              Try Again
            </button>
          </div>
        )}

        <AdminTable
          label="Customer and vendor support requests"
          minWidth={1050}
          className="support-table"
        >
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Requester</th>
              <th>Subject</th>
              <th>Category</th>
              <th>Status</th>
              <th>Created</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="support-table-message">
                  Loading support requests...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={6} className="support-table-message">
                  Requests could not be loaded.
                </td>
              </tr>
            ) : requests.length === 0 ? (
              <tr>
                <td colSpan={6} className="support-table-message">
                  No support requests found.
                </td>
              </tr>
            ) : (
              requests.map((request) => (
                <tr key={request.request_id}>
                  <td className="support-ticket-cell">
                    <strong>{request.ticket_reference}</strong>
                  </td>
                  <td>
                    <span
                      className={`support-requester-badge ${request.requester_type.toLowerCase()}`}
                    >
                      {formatLabel(request.requester_type)}
                    </span>
                  </td>
                  <td className="support-subject-cell">
                    {request.subject}
                  </td>
                  <td>{formatLabel(request.category)}</td>
                  <td>
                    <span
                      className={`support-status-badge ${request.status.toLowerCase()}`}
                    >
                      {formatLabel(request.status)}
                    </span>
                  </td>
                  <td className="support-date-cell">
                    {formatDate(request.created_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </AdminTable>

        <div className="support-pagination">
          <p>
            Page {page} of {totalPages}
          </p>

          <div className="support-pagination-buttons">
            <button
              type="button"
              onClick={() =>
                setPage((previous) => Math.max(1, previous - 1))
              }
              disabled={loading || page <= 1}
            >
              <ChevronLeft size={17} />
              Previous
            </button>

            <button
              type="button"
              onClick={() =>
                setPage((previous) =>
                  Math.min(totalPages, previous + 1),
                )
              }
              disabled={
                loading ||
                page >= totalPages ||
                requests.length === 0
              }
            >
              Next
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
