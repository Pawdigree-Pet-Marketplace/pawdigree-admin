import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { adminApi, type AdminNotification } from "../services/adminApi";
import { ApiError } from "../services/api";
import { AdminPageHeader } from "../components/common/AdminPageHeader";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { LoadingState } from "../components/common/LoadingState";
import { Pagination } from "../components/common/Pagination";
import "./auth/AdminManagement.css";

export function AdminNotificationsPage() {
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [response, count] = await Promise.all([
        adminApi.getMyNotifications(page), adminApi.getUnreadNotificationCount(),
      ]);
      setItems(response.results);
      setHasNext(Boolean(response.next));
      setUnread(count.unread);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function markRead(item: AdminNotification) {
    try {
      await adminApi.markNotificationRead(item.notification_id);
      setItems((current) => current.map((notice) => notice.notification_id === item.notification_id ? { ...notice, is_read: true } : notice));
      setUnread((count) => Math.max(0, count - 1));
      window.dispatchEvent(new Event("admin-notifications-updated"));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not mark this notification as read.");
    }
  }

  async function markAllRead() {
    try {
      await adminApi.markAllNotificationsRead();
      setItems((current) => current.map((notice) => ({ ...notice, is_read: true })));
      setUnread(0);
      window.dispatchEvent(new Event("admin-notifications-updated"));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not mark notifications as read.");
    }
  }

  return <section className="admin-management-page">
    <AdminPageHeader title="Notifications" description={`Your account has ${unread} unread notifications.`} actions={<><Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={16} />{loading ? "Loading…" : "Refresh"}</Button><Button variant="secondary" onClick={() => void markAllRead()} disabled={unread === 0}><CheckCheck size={16} />Mark all read</Button></>} />
    {error && <ErrorState message={error} />}
    <section className="admin-management-table-card"><div className="admin-table-heading"><div><h2>Recent notifications</h2><p>These are notifications for the signed-in account only.</p></div></div>
      {loading ? <LoadingState label="Loading notifications…" /> : items.length === 0 ? <EmptyState title="No notifications" icon={<Bell size={24} />} /> : <ul className="admin-notification-list">{items.map((item) => <li key={item.notification_id} className={item.is_read ? "is-read" : "is-unread"}><div><span className="admin-notification-type">{item.type.replaceAll("_", " ")}</span><p>{item.message}</p><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>{item.type === "LISTING_PENDING" && item.reference_id != null && <Link to="/admin/listings/pets" onClick={() => { if (!item.is_read) void markRead(item); }}>Open listing queue</Link>}</div>{!item.is_read && <Button variant="secondary" onClick={() => void markRead(item)}>Mark read</Button>}</li>)}</ul>}
      <Pagination page={page} totalPages={Math.max(page, page + (hasNext ? 1 : 0))} onChange={setPage} disabled={loading} />
    </section>
  </section>;
}
