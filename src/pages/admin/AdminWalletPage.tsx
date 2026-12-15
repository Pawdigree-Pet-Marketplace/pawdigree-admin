import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Search, WalletCards, Landmark, ReceiptText, CircleDollarSign } from "lucide-react";
import { AdminPageHeader } from "../../components/common/AdminPageHeader";
import { AdminTable } from "../../components/common/AdminTable";
import { Button } from "../../components/common/Button";
import { Pagination } from "../../components/common/Pagination";
import { TableSkeleton } from "../../components/common/skeletons/TableSkeleton";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorState } from "../../components/common/ErrorState";
import { Modal } from "../../components/common/Modal";
import { ApiError } from "../../services/api";
import { walletApi, type AdminWithdrawal, type AdminRefundRequest } from "../../services/walletApi";
import { reportsApi, type ReportResponse } from "../../services/reportsApi";
import { confirmAction, requestReason, showError, showSuccess } from "../../utils/notifications";
import "./AdminWalletPage.css";

const PAGE_SIZE = 20;
type View = "overview" | "withdrawals" | "transactions" | "refunds";

const STATUS_LABELS: Record<AdminWithdrawal["status"], string> = {
  REQUESTED: "Requested",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PAID: "Paid",
};

const formatDate = (value: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-UG", { dateStyle: "medium", timeStyle: "short" });
};

const formatMoney = (amount: string | number | null | undefined, currency = "UGX") => {
  if (amount === null || amount === undefined || amount === "") return "—";
  const value = Number(amount);
  return Number.isFinite(value) ? `${currency} ${value.toLocaleString("en-UG")}` : `${currency} ${String(amount)}`;
};

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : error instanceof Error ? error.message : fallback;

function sumAmounts(items: { amount: string }[], currency = "UGX") {
  const total = items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  return formatMoney(total, currency);
}

export function AdminWalletPage() {
  const [view, setView] = useState<View>("overview");
  const [withdrawalPage, setWithdrawalPage] = useState(1);
  const [transactionPage, setTransactionPage] = useState(1);
  const [status, setStatus] = useState<AdminWithdrawal["status"] | "">("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [withdrawals, setWithdrawals] = useState<Awaited<ReturnType<typeof walletApi.getWithdrawals>> | null>(null);
  const [transactions, setTransactions] = useState<Awaited<ReturnType<typeof walletApi.getPayments>> | null>(null);
  const [refundRequests, setRefundRequests] = useState<AdminRefundRequest[]>([]);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [allOutstanding, setAllOutstanding] = useState<AdminWithdrawal[]>([]);
  const [allPaid, setAllPaid] = useState<AdminWithdrawal[]>([]);
  const [selected, setSelected] = useState<AdminWithdrawal | null>(null);
  const [workingId, setWorkingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const today = new Date();
      const year = today.getUTCFullYear();
      const dateFrom = `${year}-01-01`;
      const dateTo = today.toISOString().slice(0, 10);
      const [withdrawalData, transactionData, refundData, overview, requested, approved, paid] = await Promise.all([
        walletApi.getWithdrawals({ page: withdrawalPage, page_size: PAGE_SIZE, status: status || undefined }),
        walletApi.getPayments({ page: transactionPage, page_size: PAGE_SIZE, search: search || undefined }),
        walletApi.getRefundRequests(),
        reportsApi.getReport("overview", { date_from: dateFrom, date_to: dateTo }),
        walletApi.getAllWithdrawals("REQUESTED"),
        walletApi.getAllWithdrawals("APPROVED"),
        walletApi.getAllWithdrawals("PAID"),
      ]);
      const normalizedRefunds = Array.isArray(refundData) ? refundData : refundData.results ?? [];
      setWithdrawals(withdrawalData);
      setTransactions(transactionData);
      setRefundRequests(normalizedRefunds);
      setReport(overview);
      setAllOutstanding([...requested, ...approved]);
      setAllPaid(paid);
    } catch (cause) {
      setError(errorMessage(cause, "Could not load financial information."));
    } finally {
      setLoading(false);
    }
  }, [search, status, transactionPage, withdrawalPage]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const applySearch = (event: FormEvent) => {
    event.preventDefault();
    setWithdrawalPage(1);
    setTransactionPage(1);
    setSearch(searchInput.trim());
  };

  const refresh = () => { void load(); };
  const switchView = (next: View) => { setView(next); setError(""); };

  const approve = async (withdrawal: AdminWithdrawal) => {
    const confirmed = await confirmAction({
      title: "Approve withdrawal?",
      text: `Approve withdrawal #${withdrawal.id} for ${formatMoney(withdrawal.amount, withdrawal.currency)}?`,
      confirmButtonText: "Approve",
      danger: false,
    });
    if (!confirmed) return;
    setWorkingId(withdrawal.id);
    try {
      await walletApi.approveWithdrawal(withdrawal.id);
      showSuccess(`Withdrawal #${withdrawal.id} was approved.`);
      setSelected(null);
      refresh();
    } catch (cause) {
      showError(errorMessage(cause, "Could not approve this withdrawal."));
    } finally {
      setWorkingId(null);
    }
  };

  const reject = async (withdrawal: AdminWithdrawal) => {
    const reason = await requestReason("Reject withdrawal", {
      text: `Provide a reason for rejecting withdrawal #${withdrawal.id}.`,
      placeholder: "Enter the rejection reason",
      confirmButtonText: "Reject withdrawal",
    });
    if (!reason) return;
    setWorkingId(withdrawal.id);
    try {
      await walletApi.rejectWithdrawal(withdrawal.id, reason);
      showSuccess(`Withdrawal #${withdrawal.id} was rejected.`);
      setSelected(null);
      refresh();
    } catch (cause) {
      showError(errorMessage(cause, "Could not reject this withdrawal."));
    } finally {
      setWorkingId(null);
    }
  };

  const markPaid = async (withdrawal: AdminWithdrawal) => {
    const reference = await requestReason("Record payout", {
      text: `Enter the transfer reference after paying withdrawal #${withdrawal.id}. No money is sent by this action.`,
      placeholder: "Transfer or payout reference",
      confirmButtonText: "Mark as paid",
    });
    if (!reference) return;
    setWorkingId(withdrawal.id);
    try {
      await walletApi.markWithdrawalPaid(withdrawal.id, reference);
      showSuccess(`Withdrawal #${withdrawal.id} was marked as paid.`);
      setSelected(null);
      refresh();
    } catch (cause) {
      showError(errorMessage(cause, "Could not record this payout."));
    } finally {
      setWorkingId(null);
    }
  };

  const reportSummary = (key: string) =>
    report?.summary.find((item) => item.key === key)?.value;
  const withdrawalPages = Math.max(1, Math.ceil((withdrawals?.count ?? 0) / PAGE_SIZE));
  const transactionPages = Math.max(1, Math.ceil((transactions?.count ?? 0) / PAGE_SIZE));

  return (
    <main className="admin-wallet-page">
      <AdminPageHeader
        title="Admin Wallet"
        description="Financial activity, withdrawal review and marketplace transaction visibility."
        actions={<Button variant="secondary" onClick={refresh} disabled={loading}><RefreshCw size={16} />{loading ? "Refreshing…" : "Refresh"}</Button>}
      />

      <nav className="admin-wallet-tabs" aria-label="Admin wallet sections">
        {([
          ["overview", "Overview"],
          ["withdrawals", "Withdrawals"],
          ["transactions", "Transactions"],
          ["refunds", "Refunds & adjustments"],
        ] as [View, string][]).map(([key, label]) => (
          <button key={key} type="button" className={view === key ? "active" : ""} aria-pressed={view === key} onClick={() => switchView(key)}>{label}</button>
        ))}
      </nav>

      {error && <ErrorState message={error}><Button variant="secondary" onClick={refresh}>Try again</Button></ErrorState>}

      {view === "overview" && (
        <>
          {loading ? (
            <div className="admin-wallet-stat-grid" aria-label="Loading financial overview">{Array.from({ length: 4 }).map((_, index) => <div className="admin-wallet-skeleton-card" key={index} />)}</div>
          ) : (
            <div className="admin-wallet-stat-grid">
              <article className="admin-wallet-stat"><span className="admin-wallet-stat__icon"><ReceiptText size={20} /></span><span>Product net sales</span><strong>{formatMoney(reportSummary("product_net_sales"))}</strong><small>Backend platform report</small></article>
              <article className="admin-wallet-stat"><span className="admin-wallet-stat__icon"><CircleDollarSign size={20} /></span><span>Pet net sales</span><strong>{formatMoney(reportSummary("pet_net_sales"))}</strong><small>Backend platform report</small></article>
              <article className="admin-wallet-stat"><span className="admin-wallet-stat__icon"><Landmark size={20} /></span><span>Outstanding withdrawals</span><strong>{sumAmounts(allOutstanding)}</strong><small>{allOutstanding.length} open request(s)</small></article>
              <article className="admin-wallet-stat"><span className="admin-wallet-stat__icon"><WalletCards size={20} /></span><span>Paid withdrawals</span><strong>{sumAmounts(allPaid)}</strong><small>{allPaid.length} confirmed payout(s)</small></article>
              <article className="admin-wallet-stat admin-wallet-stat--unavailable"><span>Customer payments received</span><strong>Unavailable</strong><small>No aggregate endpoint exposes a platform-wide received-total.</small></article>
              <article className="admin-wallet-stat admin-wallet-stat--unavailable"><span>Vendor liabilities &amp; earnings</span><strong>Unavailable</strong><small>Admin wallet balance endpoints are not available.</small></article>
              <article className="admin-wallet-stat admin-wallet-stat--unavailable"><span>Platform commission/revenue</span><strong>Unavailable</strong><small>Commission totals cannot be derived safely on the frontend.</small></article>
            </div>
          )}
        </>
      )}

      {view === "withdrawals" && (
        <section className="admin-wallet-card" aria-label="Withdrawal requests">
          <div className="admin-wallet-card__heading"><div><h2>Withdrawal requests</h2><p>Approve, reject or record an approved payout.</p></div></div>
          <div className="admin-wallet-toolbar">
            <form className="admin-wallet-search" onSubmit={applySearch} role="search"><Search size={16} /><input aria-label="Search withdrawals" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search vendor or business" /></form>
            <label className="admin-wallet-filter"><span>Status</span><select value={status} onChange={(event) => { setStatus(event.target.value as AdminWithdrawal["status"] | ""); setWithdrawalPage(1); }}><option value="">All statuses</option>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          </div>
          {loading ? <TableSkeleton columns={7} rows={6} minWidth={980} /> : !withdrawals?.results.length ? <EmptyState title="No withdrawal requests" message="Withdrawal requests will appear when vendors submit one." /> : (
            <>
              <AdminTable label="Withdrawal requests" minWidth={980}>
                <thead><tr><th>Request</th><th>Vendor</th><th>Business</th><th>Amount</th><th>Status</th><th>Requested</th><th>Actions</th></tr></thead>
                <tbody>{withdrawals.results.filter((item) =>
                  !search || `${item.vendor_email} ${item.business_name}`.toLowerCase().includes(search.toLowerCase())
                ).map((item) => (
                  <tr key={item.id}><td><strong>#{item.id}</strong><br /><span className="admin-wallet-secondary">{item.payout_provider} · {item.masked_account}</span></td><td>{item.vendor_email || "—"}</td><td>{item.business_name || "—"}</td><td><strong>{formatMoney(item.amount, item.currency)}</strong></td><td><span className={`admin-wallet-status admin-wallet-status--${item.status.toLowerCase()}`}>{STATUS_LABELS[item.status]}</span></td><td>{formatDate(item.created_at)}</td><td><Button variant="ghost" onClick={() => setSelected(item)}>View</Button></td></tr>
                ))}</tbody>
              </AdminTable>
              <Pagination page={withdrawalPage} totalPages={withdrawalPages} onChange={setWithdrawalPage} disabled={loading} />
            </>
          )}
        </section>
      )}

      {view === "transactions" && (
        <section className="admin-wallet-card" aria-label="Transaction history">
          <div className="admin-wallet-card__heading"><div><h2>Transaction history</h2><p>Completed customer payments returned by the existing admin payment endpoint.</p></div></div>
          {loading ? <TableSkeleton columns={7} rows={6} minWidth={1000} /> : !transactions?.results.length ? <EmptyState title="No transactions" message="No completed payments match the current view." /> : (
            <>
              <AdminTable label="Completed payment transactions" minWidth={1000}><thead><tr><th>Reference</th><th>Customer</th><th>Order</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead><tbody>{transactions.results.map((item) => (
                <tr key={item.id}><td><strong>{item.gateway_reference || `#${item.id}`}</strong></td><td>{item.customer_email || "—"}</td><td>#{item.order}</td><td><strong>{formatMoney(item.amount, item.currency)}</strong></td><td>{item.payment_channel || item.method || "—"}</td><td>{item.status || "—"}</td><td>{formatDate(item.paid_at || item.created_at)}</td></tr>
              ))}</tbody></AdminTable>
              <Pagination page={transactionPage} totalPages={transactionPages} onChange={setTransactionPage} disabled={loading} />
            </>
          )}
        </section>
      )}

      {view === "refunds" && (
        <section className="admin-wallet-card" aria-label="Refund and adjustment information">
          <div className="admin-wallet-card__heading"><div><h2>Refunds &amp; adjustments</h2><p>Existing refund records only. Unsupported wallet adjustments are not shown.</p></div></div>
          {loading ? <TableSkeleton columns={6} rows={5} minWidth={900} /> : refundRequests.length === 0 ? <EmptyState title="No refund requests" message="No refund requests are available from the existing endpoint." /> : (
            <AdminTable label="Refund requests" minWidth={900}><thead><tr><th>Request</th><th>Amount</th><th>Status</th><th>Reason</th><th>Gateway reference</th><th>Date</th></tr></thead><tbody>{refundRequests.map((item) => (
              <tr key={item.id}><td><strong>#{item.id}</strong></td><td>{formatMoney(item.amount)}</td><td>{String(item.status)}</td><td>{item.reason || "—"}</td><td>{item.gateway_reference || "—"}</td><td>{formatDate(String(item.created_at))}</td></tr>
            ))}</tbody></AdminTable>
          )}
          <div className="admin-wallet-note"><strong>Adjustments unavailable:</strong> there is no admin ledger or adjustment endpoint for listing or recording adjustments.</div>
        </section>
      )}

      {selected && (
        <Modal open title={`Withdrawal #${selected.id}`} onClose={() => setSelected(null)} closeOnBackdrop>
          <dl className="admin-wallet-details">
            <div><dt>Vendor</dt><dd>{selected.vendor_email || "—"}</dd></div>
            <div><dt>Business</dt><dd>{selected.business_name || "—"}</dd></div>
            <div><dt>Amount</dt><dd>{formatMoney(selected.amount, selected.currency)}</dd></div>
            <div><dt>Status</dt><dd>{STATUS_LABELS[selected.status]}</dd></div>
            <div><dt>Payout account</dt><dd>{selected.payout_account_name || "—"} · {selected.masked_account}</dd></div>
            <div><dt>Provider</dt><dd>{selected.payout_provider || "—"}</dd></div>
            <div><dt>Requested</dt><dd>{formatDate(selected.created_at)}</dd></div>
            <div><dt>Transfer reference</dt><dd>{selected.transfer_reference || "—"}</dd></div>
          </dl>
          {selected.rejection_reason && <p className="admin-wallet-rejection"><strong>Rejection reason:</strong> {selected.rejection_reason}</p>}
          <div className="admin-wallet-modal-actions">
            {selected.status === "REQUESTED" && <><Button variant="danger" loading={workingId === selected.id} onClick={() => void reject(selected)}>Reject</Button><Button loading={workingId === selected.id} onClick={() => void approve(selected)}>Approve</Button></>}
            {selected.status === "APPROVED" && <Button loading={workingId === selected.id} onClick={() => void markPaid(selected)}>Mark as paid</Button>}
            <Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>
          </div>
        </Modal>
      )}
    </main>
  );
}
