import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, ExternalLink, RefreshCw } from "lucide-react";
import { adminApi, type AdminNotification } from "../services/adminApi";
import { ApiError } from "../services/api";
import { AdminPageHeader } from "../components/common/AdminPageHeader";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { LoadingState } from "../components/common/LoadingState";
import { Pagination } from "../components/common/Pagination";
import "./auth/AdminManagement.css";
import "./AdminNotificationsPage.css";

const PAGE_SIZE = 20;

const NOTIFICATION_TYPES = [
  "LISTING_APPROVED", "LISTING_REJECTED", "LISTING_PENDING",
  "ORDER_PLACED", "PAYMENT_CONFIRMED", "PAYMENT_FAILED", "NEW_ORDER",
  "NEW_PET_SALE", "ORDER_STATUS", "ORDER_CANCELLED", "ORDER_EXPIRED",
  "REFUND_REQUIRED", "REFUND_CONFIRMED", "BOOKING_NEW", "BOOKING_UPDATED",
  "BOOKING_CANCELLED", "BOOKING_RESCHEDULED", "BOOKING_REMINDER",
  "ADOPTION_NEW", "ADOPTION_REPLY", "ADOPTION_UPDATE", "BUSINESS_VERIFICATION",
  "NEW_REVIEW", "REVIEW_REPLY", "CONVERSATION_NEW", "CONVERSATION_MESSAGE",
] as const;

type ReadFilter = "all" | "unread" | "read";

const REVIEW_NOTIFICATION_TYPES = new Set(["NEW_REVIEW", "REVIEW_REPLY"]);

function notificationDestination(notification: AdminNotification): string | null {
  if (!notification.reference_type || notification.reference_id == null || notification.reference_id === "") return null;

  const referenceType = notification.reference_type.toLowerCase();
  if (REVIEW_NOTIFICATION_TYPES.has(notification.type)) {
    if (["pet", "product", "service"].includes(referenceType)) return "/admin/reviews";
    return null;
  }

  switch (referenceType) {
    case "business": return "/admin/vendors/list";
    case "pet": return "/admin/listings/pets";
    case "product": return "/admin/listings/merch";
    case "service": return "/admin/listings/services";
    case "order":
    case "vendor_order": return "/admin/orders";
    case "booking": return "/admin/bookings";
    case "adoption": return "/admin/adoptions";
    default: return null;
  }
}

function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function AdminNotificationsPage() {
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [unread, setUnread] = useState(0);
  const [typeFilter, setTypeFilter] = useState("");
  const [readFilter, setReadFilter] = useState<ReadFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setActionError("");
    try {
      const [response, count] = await Promise.all([
        adminApi.getMyNotifications(page, {
          type: typeFilter || undefined,
          is_read: readFilter === "all" ? undefined : readFilter === "read",
        }),
        adminApi.getUnreadNotificationCount(),
      ]);
      setItems(response.results);
      setTotalPages(Math.max(1, Math.ceil(response.count / PAGE_SIZE)));
      setUnread(count.unread);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, [page, readFilter, typeFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function markRead(item: AdminNotification) {
    if (item.is_read) return;
    setActionError("");
    try {
      await adminApi.markNotificationRead(item.notification_id);
      setItems((current) => current.map((notice) => notice.notification_id === item.notification_id ? { ...notice, is_read: true } : notice));
      setUnread((count) => Math.max(0, count - 1));
      window.dispatchEvent(new Event("admin-notifications-updated"));
    } catch (cause) {
      setActionError(cause instanceof ApiError ? cause.message : "Could not mark this notification as read.");
    }
  }

  async function markAllRead() {
    setActionError("");
    try {
      const result = await adminApi.markAllNotificationsRead();
      setItems((current) => current.map((notice) => ({ ...notice, is_read: true })));
      setUnread(result.unread);
      window.dispatchEvent(new Event("admin-notifications-updated"));
    } catch (cause) {
      setActionError(cause instanceof ApiError ? cause.message : "Could not mark notifications as read.");
    }
  }

  function changeType(value: string) {
    setTypeFilter(value);
    setPage(1);
  }

  function changeReadStatus(value: ReadFilter) {
    setReadFilter(value);
    setPage(1);
  }

  return <section className="admin-management-page admin-notifications-page">
    <AdminPageHeader
      title="Notifications"
      description={`Your account has ${unread} unread notification${unread === 1 ? "" : "s"}.`}
      actions={<>
        <Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={16} />{loading ? "Loading…" : "Refresh"}</Button>
        <Button variant="secondary" onClick={() => void markAllRead()} disabled={unread === 0}><CheckCheck size={16} />Mark all read</Button>
      </>}
    />

    {error && <div className="admin-notifications-error"><ErrorState message={error} /><Button variant="secondary" onClick={() => void load()} disabled={loading}>Try again</Button></div>}
    {actionError && <p className="admin-notifications-action-error" role="alert">{actionError}</p>}

    <section className="admin-management-table-card" aria-label="Notifications">
      <div className="admin-table-heading">
        <div><h2>Recent notifications</h2><p>Notifications for the signed-in administrator account.</p></div>
      </div>

      <div className="admin-notification-filters">
        <label>Type
          <select aria-label="Filter notifications by type" value={typeFilter} onChange={(event) => changeType(event.target.value)}>
            <option value="">All types</option>
            {NOTIFICATION_TYPES.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <label>Read status
          <select aria-label="Filter notifications by read status" value={readFilter} onChange={(event) => changeReadStatus(event.target.value as ReadFilter)}>
            <option value="all">All notifications</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
          </select>
        </label>
      </div>

      {loading ? <LoadingState label="Loading notifications…" /> : error && items.length === 0 ? null : items.length === 0 ? (
        <EmptyState title={typeFilter || readFilter !== "all" ? "No matching notifications" : "No notifications"} icon={<Bell size={24} />} />
      ) : <ul className="admin-notification-list">
        {items.map((item) => {
          const destination = notificationDestination(item);
          return <li key={item.notification_id} className={`admin-notification-item ${item.is_read ? "is-read" : "is-unread"}`}>
            <div className="admin-notification-item__body">
              <div className="admin-notification-item__meta">
                <span className="admin-notification-type">{item.type.replaceAll("_", " ")}</span>
                <span className={`admin-notification-state ${item.is_read ? "is-read" : "is-unread"}`}>{item.is_read ? "Read" : "Unread"}</span>
              </div>
              <p>{item.message}</p>
              <time dateTime={item.created_at}>{formatTimestamp(item.created_at)}</time>
              {item.business_name && <span className="admin-notification-business">{item.business_name}</span>}
              {destination && <Link className="admin-notification-open-link" to={destination} onClick={() => { if (!item.is_read) void markRead(item); }}>
                Open related page <ExternalLink size={14} aria-hidden="true" />
              </Link>}
            </div>
            {!item.is_read && <Button variant="secondary" onClick={() => void markRead(item)}>Mark as read</Button>}
          </li>;
        })}
      </ul>}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} disabled={loading} />
    </section>
  </section>;
}
