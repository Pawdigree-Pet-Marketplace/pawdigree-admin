import { useEffect, useState, type FormEvent } from "react";
import { CreditCard, Eye, RefreshCw, RotateCcw, Search, X } from "lucide-react";
import {
  adminApi,
  type PaymentStatus,
  type RawPayment,
} from "../../services/adminApi";
import { ApiError } from "../../services/api";
import { confirmAction } from "../../utils/notifications";
import "./PaymentsManagement.css";

const PAGE_SIZE = 20;

const messageFor = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : "Something went wrong. Please try again.";

type View = "payments" | "refunds";

const VIEWS: { value: View; label: string }[] = [
  { value: "payments", label: "Completed payments" },
  { value: "refunds", label: "Refunds to process" },
];

const STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
  REFUND_REQUIRED: "Refund required",
  REFUNDED: "Refunded",
};

type Payment = {
  id: string;
  status: string;
  amount: string;
  currency: string;
  method: string;
  reference: string;
  orderId: string;
  customer: string;
  vendor: string;
  createdAt: string;
  paidAt: string;
  refundedAt: string;
  raw: RawPayment;
};

type PaymentsPage = { count: number; results: RawPayment[] };

/* Pulls a readable string out of a value that may be text, a number or a nested object. */
const text = (value: unknown): string => {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number")
    return String(value);
  if (Array.isArray(value)) {
    return Array.from(new Set(value.map(text).filter(Boolean))).join(", ");
  }
  if (typeof value === "object") {
    const nested = value as Record<string, unknown>;
    return text(
      nested.name ??
        nested.full_name ??
        nested.business_name ??
        nested.username ??
        nested.email ??
        "",
    );
  }
  return "";
};

const first = (raw: RawPayment, keys: string[]): string => {
  for (const key of keys) {
    const value = text(raw[key]);
    if (value) return value;
  }
  return "";
};

/*
  The ONLY place that knows the backend field names. If Swagger
  (/api/docs/) shows different names, change the key lists below.
*/
const normalizePayment = (raw: RawPayment): Payment => ({
  id: first(raw, ["payment_id", "id"]),
  status: first(raw, ["status", "payment_status"]).toUpperCase(),
  amount: first(raw, ["amount", "total_amount", "total"]),
  currency: first(raw, ["currency"]),
  method: first(raw, ["payment_method", "method", "provider"]),
  reference: first(raw, [
    "reference",
    "transaction_id",
    "gateway_reference",
    "tx_ref",
  ]),
  orderId: first(raw, ["order_id", "order", "vendor_order_id", "vendor_order"]),
  customer: first(raw, [
    "customer_name",
    "customer_email",
    "customer",
    "payer_name",
    "user",
  ]),
  vendor: first(raw, [
    "business_name",
    "vendor_name",
    "vendor",
    "business",
    "vendors",
    "business_names",
    "businesses",
    "vendor_orders",
    "seller_name",
    "seller",
  ]),
  createdAt: first(raw, ["created_at"]),
  paidAt: first(raw, ["paid_at", "completed_at"]),
  refundedAt: first(raw, ["refunded_at"]),
  raw,
});

/* The list may come back paginated or as a plain array: handle both. */
const toPage = (data: unknown): PaymentsPage => {
  if (Array.isArray(data)) {
    return { count: data.length, results: data as RawPayment[] };
  }
  const page = (data ?? {}) as { count?: unknown; results?: unknown };
  const results = Array.isArray(page.results)
    ? (page.results as RawPayment[])
    : [];
  return {
    count: typeof page.count === "number" ? page.count : results.length,
    results,
  };
};

const formatDate = (value: string) => {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-UG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const formatDateTime = (value: string) => {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleString("en-UG", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
};

const formatMoney = (amount: string, currency: string) => {
  if (!amount) return "—";
  const value = Number(amount);
  return Number.isFinite(value)
    ? `${currency || "UGX"} ${value.toLocaleString("en-UG")}`
    : amount;
};

const statusLabel = (status: string) =>
  STATUS_LABELS[status as PaymentStatus] ?? (status || "—");

type Result = { key: string; data?: PaymentsPage; error?: string };

export function PaymentsManagement() {
  const [view, setView] = useState<View>("payments");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [selected, setSelected] = useState<Payment | null>(null);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  /* "loading" is derived: the stored answer is not for the current query yet. */
  const queryKey = `${view}|${page}|${search}|${reloadKey}`;

  useEffect(() => {
    let cancelled = false;
    const request =
      view === "refunds"
        ? adminApi.getRefunds({ page, page_size: PAGE_SIZE })
        : adminApi.getPayments({
            page,
            page_size: PAGE_SIZE,
            search: search || undefined,
          });
    request
      .then((data) => {
        if (!cancelled) setResult({ key: queryKey, data: toPage(data) });
      })
      .catch((cause: unknown) => {
        if (!cancelled) setResult({ key: queryKey, error: messageFor(cause) });
      });
    return () => {
      cancelled = true;
    };
  }, [view, page, search, queryKey]);

  const loading = result?.key !== queryKey;
  const loadError = !loading ? (result?.error ?? "") : "";
  const payments =
    !loading && result?.data ? result.data.results.map(normalizePayment) : [];
  const count = !loading && result?.data ? result.data.count : 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const hasFilters = view === "payments" && search !== "";

  const switchView = (next: View) => {
    setView(next);
    setPage(1);
    setNotice("");
    setActionError("");
  };

  const applySearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const refresh = () => {
    setNotice("");
    setActionError("");
    setReloadKey((key) => key + 1);
  };

  const canRefund = (payment: Payment) =>
    payment.status !== "REFUNDED" &&
    (payment.status === "REFUND_REQUIRED" || view === "refunds");


const markRefunded = async (payment: Payment) => {
  const confirmed = await confirmAction({
    title: "Mark payment as refunded?",
    text: `Mark payment #${payment.id} as refunded? Only do this once the money has been sent back to the customer.`,
    confirmButtonText: "Yes, mark as refunded",
    danger: true,
  });

  if (!confirmed) return;

  setWorkingId(payment.id);
  setActionError("");
  setNotice("");

  try {
    await adminApi.markPaymentRefunded(payment.id);
    setNotice(`Payment #${payment.id} was marked as refunded.`);
    setSelected(null);
    setReloadKey((key) => key + 1);
  } catch (cause) {
    setActionError(messageFor(cause));
  } finally {
    setWorkingId(null);
  }
};


  const renderAction = (payment: Payment) =>
    canRefund(payment) ? (
      <button
        type="button"
        className="pm-btn-refund"
        disabled={workingId === payment.id}
        onClick={() => void markRefunded(payment)}
      >
        Mark refunded
      </button>
    ) : null;

  return (
    <section className="pm-page">
      <div className="pm-intro">
        <div>
          <span className="pm-eyebrow">MARKETPLACE OPERATIONS</span>
          <h2>Payments &amp; Transactions</h2>
          <p>
            See every completed payment and process the refunds owed to
            customers.
          </p>
        </div>
      </div>

      <div className="pm-views" role="group" aria-label="Choose a view">
        {VIEWS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`pm-view${view === item.value ? " is-active" : ""}`}
            aria-pressed={view === item.value}
            onClick={() => switchView(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="pm-success" role="status">
          {notice}
        </div>
      )}
      {(loadError || actionError) && (
        <div className="pm-alert" role="alert">
          {loadError || actionError}
        </div>
      )}

      <div className="pm-toolbar">
        {view === "payments" && (
          <form className="pm-search" onSubmit={applySearch} role="search">
            <Search size={17} aria-hidden="true" />
            <input
              aria-label="Search payments"
              placeholder="Search by customer, vendor or reference"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </form>
        )}
        {hasFilters && (
          <button
            type="button"
            className="pm-btn-secondary"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        )}
        <button
          type="button"
          className="pm-icon-btn"
          onClick={refresh}
          aria-label="Refresh payments"
        >
          <RefreshCw size={17} />
        </button>
        <span className="pm-count">
          {loading
            ? "Loading…"
            : view === "refunds"
              ? `${count.toLocaleString("en-UG")} refund${count === 1 ? "" : "s"}`
              : `${count.toLocaleString("en-UG")} payment${count === 1 ? "" : "s"}`}
        </span>
      </div>

      <div className="pm-card">
        {loading ? (
          <div className="pm-state" role="status">
            {view === "refunds" ? "Loading refunds…" : "Loading payments…"}
          </div>
        ) : loadError ? (
          <div className="pm-state">
            <strong>We couldn’t load this list</strong>
            <span>Check your connection and try again.</span>
            <button
              type="button"
              className="pm-btn-secondary"
              onClick={refresh}
            >
              Try again
            </button>
          </div>
        ) : payments.length === 0 ? (
          <div className="pm-state">
            {view === "refunds" ? (
              <RotateCcw size={26} />
            ) : (
              <CreditCard size={26} />
            )}
            <strong>
              {view === "refunds"
                ? "No refunds to process"
                : hasFilters
                  ? "No matching payments"
                  : "No completed payments yet"}
            </strong>
            <span>
              {view === "refunds"
                ? "Refunds appear here when a paid order is cancelled."
                : hasFilters
                  ? "Try a different search."
                  : "Completed payments will appear here once customers start paying."}
            </span>
          </div>
        ) : (
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Payment</th>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Vendor</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment, index) => (
                  <tr key={payment.id || index}>
                    <td>
                      <div className="pm-name">#{payment.id || "—"}</div>
                      {payment.method && (
                        <div className="pm-sub">{payment.method}</div>
                      )}
                    </td>
                    <td>{payment.orderId ? `#${payment.orderId}` : "—"}</td>
                    <td>{payment.customer || "—"}</td>
                    <td>{payment.vendor || "—"}</td>
                    <td className="pm-name">
                      {formatMoney(payment.amount, payment.currency)}
                    </td>
                    <td>
                      <span
                        className={`pm-status is-${payment.status.toLowerCase()}`}
                      >
                        {statusLabel(payment.status)}
                      </span>
                    </td>
                    <td>{formatDate(payment.createdAt)}</td>
                    <td>
                      <div className="pm-actions">
                        <button
                          type="button"
                          className="pm-btn-view"
                          onClick={() => setSelected(payment)}
                          aria-label={`View payment #${payment.id}`}
                        >
                          <Eye size={15} aria-hidden="true" />
                          View
                        </button>
                        {renderAction(payment)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!loading && !loadError && totalPages > 1 && (
        <nav className="pm-pagination" aria-label="Payments pages">
          <button
            type="button"
            className="pm-btn-secondary"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="pm-btn-secondary"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </nav>
      )}

      {selected && (
        <div
          className="pm-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <div
            className="pm-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Payment #${selected.id}`}
          >
            <div className="pm-modal-head">
              <div>
                <span className="pm-eyebrow">PAYMENT DETAILS</span>
                <h3>Payment #{selected.id}</h3>
              </div>
              <button
                type="button"
                className="pm-icon-btn"
                onClick={() => setSelected(null)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <dl className="pm-details-grid">
              <div>
                <dt>Status</dt>
                <dd>
                  <span
                    className={`pm-status is-${selected.status.toLowerCase()}`}
                  >
                    {statusLabel(selected.status)}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Amount</dt>
                <dd>{formatMoney(selected.amount, selected.currency)}</dd>
              </div>
              <div>
                <dt>Method</dt>
                <dd>{selected.method || "—"}</dd>
              </div>
              <div>
                <dt>Reference</dt>
                <dd>{selected.reference || "—"}</dd>
              </div>
              <div>
                <dt>Order</dt>
                <dd>{selected.orderId ? `#${selected.orderId}` : "—"}</dd>
              </div>
              <div>
                <dt>Customer</dt>
                <dd>{selected.customer || "—"}</dd>
              </div>
              <div>
                <dt>Vendor</dt>
                <dd>{selected.vendor || "—"}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatDateTime(selected.createdAt)}</dd>
              </div>
              <div>
                <dt>Paid on</dt>
                <dd>{formatDateTime(selected.paidAt)}</dd>
              </div>
              <div>
                <dt>Refunded on</dt>
                <dd>{formatDateTime(selected.refundedAt)}</dd>
              </div>
            </dl>

            {/* Development only: shows every field the API returned. Safe to delete. */}
            {import.meta.env.DEV && (
              <details className="pm-raw">
                <summary>Raw data (development only)</summary>
                <pre>{JSON.stringify(selected.raw, null, 2)}</pre>
              </details>
            )}

            {actionError && (
              <div className="pm-alert" role="alert">
                {actionError}
              </div>
            )}

            <div className="pm-modal-actions">
              <button
                type="button"
                className="pm-btn-secondary"
                onClick={() => setSelected(null)}
              >
                Close
              </button>
              {renderAction(selected)}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
