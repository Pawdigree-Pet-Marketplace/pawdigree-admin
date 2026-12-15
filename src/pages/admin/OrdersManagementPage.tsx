
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownUp,
  CheckCircle2,
  Clock3,
  Eye,
  Package,
  PawPrint,
  RefreshCw,
  Search,
  ShoppingBag,
  Wrench,
  X,
} from "lucide-react";
import { ApiError } from "../../services/api";
import { AdminPageHeader } from "../../components/common/AdminPageHeader";
import { AdminTable } from "../../components/common/AdminTable";
import { Button } from "../../components/common/Button";
import { IconActionButton } from "../../components/common/IconActionButton";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorState } from "../../components/common/ErrorState";
import { SearchFilterBar } from "../../components/common/SearchFilterBar";
import { StatusBadge } from "../../components/common/StatusBadge";
import { ordersApi, type AdminOrder } from "../../services/ordersApi";
import {
  SkeletonBlock,
  SkeletonRegion,
  TableSkeleton,
} from "../../components/common/skeletons";
import "./OrdersManagement.css";

type OrderCategory = "ALL" | "PETS" | "MERCHANDISE" | "SERVICES";

interface OrderView {
  id: string;
  reference: string;
  category: OrderCategory;
  status: string;
  customer: string;
  vendor: string;
  amount: number | null;
  date: string;
  raw: AdminOrder;
}

const categoryOptions: {
  label: string;
  value: OrderCategory;
  icon: typeof Package;
}[] = [
  { label: "All Orders", value: "ALL", icon: Package },
  { label: "Pet Orders", value: "PETS", icon: PawPrint },
  { label: "Merchandise", value: "MERCHANDISE", icon: ShoppingBag },
  { label: "Services", value: "SERVICES", icon: Wrench },
];

const knownStatuses = [
  "PENDING",
  "PROCESSING",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
];

function getText(value: unknown): string {
  if (value === null || value === undefined) return "";

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;

    return String(
      record.name ??
        record.username ??
        record.email ??
        record.business_name ??
        record.title ??
        record.full_name ??
        record.id ??
        ""
    );
  }

  return "";
}

function getFirst(
  order: AdminOrder,
  keys: string[]
): unknown {
  for (const key of keys) {
    const value = order[key];

    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return "";
}

function normalizeStatus(value: unknown): string {
  return getText(value).trim().toUpperCase().replace(/[\s-]+/g, "_") || "UNKNOWN";
}


function normalizeCategory(order: AdminOrder): OrderCategory {
  const rawItems = (order as Record<string, unknown>).items;

  const itemTypes = Array.isArray(rawItems)
    ? rawItems
        .map((item) => {
          if (!item || typeof item !== "object") return "";

          return getText(
            (item as Record<string, unknown>).item_type
          )
            .toLowerCase()
            .replace(/[_-]+/g, " ");
        })
        .join(" ")
    : "";

  const values = [
    order.order_type,
    order.order_category,
    order.category,
    order.type,
    order.product_type,
    order.item_type,
    order.listing_type,
    itemTypes,
  ]
    .map(getText)
    .join(" ")
    .toLowerCase();

  if (
    values.includes("pet") ||
    values.includes("adoption") ||
    values.includes("animal")
  ) {
    return "PETS";
  }

  if (
    values.includes("service") ||
    values.includes("booking")
  ) {
    return "SERVICES";
  }

  if (
    values.includes("merchandise") ||
    values.includes("product") ||
    values.includes("shop")
  ) {
    return "MERCHANDISE";
  }

  if (
    order.pet ||
    order.pet_id ||
    order.pet_name
  ) {
    return "PETS";
  }

  if (
    order.product ||
    order.product_id ||
    order.product_name
  ) {
    return "MERCHANDISE";
  }

  if (
    order.service ||
    order.service_id ||
    order.service_name
  ) {
    return "SERVICES";
  }

  return "ALL";
}


function toOrderView(order: AdminOrder, index: number): OrderView {
  const id = getText(
    getFirst(order, ["id", "order_id", "uuid"])
  ) || String(index + 1);

  const reference = getText(
    getFirst(order, ["order_number", "reference", "order_code", "tracking_number"])
  ) || `ORD-${id}`;

  const status = normalizeStatus(
    getFirst(order, ["status", "order_status", "payment_status"])
  );
const customer = getText(
  getFirst(order, [
    "shipping_name",
    "customer",
    "customer_name",
    "customer_username",
    "customer_email",
    "user",
    "user_name",
    "buyer",
  ])
) || "Unknown customer";

  const vendor = getText(
    getFirst(order, [
      "vendor",
      "vendor_name",
      "business",
      "business_name",
      "seller",
      "seller_name",
    ])
  ) || "—";

  const rawAmount = getFirst(order, [
    "total_amount",
    "total",
    "amount",
    "grand_total",
    "price",
  ]);

  const parsedAmount =
    typeof rawAmount === "number"
      ? rawAmount
      : Number(rawAmount);

  const amount = Number.isFinite(parsedAmount) ? parsedAmount : null;

  const date = getText(
    getFirst(order, [
      "created_at",
      "order_date",
      "date",
      "created",
    ])
  );

  return {
    id,
    reference,
    category: normalizeCategory(order),
    status,
    customer,
    vendor,
    amount,
    date,
    raw: order,
  };
}

function formatCurrency(amount: number | null): string {
  if (amount === null) return "—";

  return new Intl.NumberFormat("en-UG", {
    style: "currency",
    currency: "UGX",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(date: string): string {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-UG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function readableStatus(status: string): string {
  return status
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStatusClass(status: string): string {
  switch (status) {
    case "COMPLETED":
    case "APPROVED":
    case "DELIVERED":
      return "orders-status-completed";

    case "PROCESSING":
    case "CONFIRMED":
    case "IN_PROGRESS":
      return "orders-status-processing";

    case "CANCELLED":
    case "REJECTED":
    case "FAILED":
      return "orders-status-cancelled";

    case "PENDING":
    case "WAITING":
      return "orders-status-pending";

    default:
      return "orders-status-other";
  }
}

function getCategoryLabel(category: OrderCategory): string {
  switch (category) {
    case "PETS":
      return "Pet Order";
    case "MERCHANDISE":
      return "Merchandise";
    case "SERVICES":
      return "Service";
    default:
      return "Unclassified";
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong while loading orders.";
}

export function OrdersManagementPage() {
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState("");

  const [category, setCategory] = useState<OrderCategory>("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<OrderView | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const loadOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setLoadError(false);
    setError("");

    try {
      const response = await ordersApi.getOrders();

      const normalized = response.map(toOrderView);

      setOrders(normalized);
      setLoadError(false);
    } catch (err) {
      setLoadError(true);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
useEffect(() => {
  const timer = window.setTimeout(() => {
    void loadOrders();
  }, 0);

  return () => window.clearTimeout(timer);
}, [loadOrders]);

  const handleRefresh = () => {
    if (loadError) {
      void loadOrders();
    } else {
      void loadOrders(true);
    }
  };

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesCategory =
        category === "ALL" || order.category === category;

      const matchesStatus =
        statusFilter === "ALL" || order.status === statusFilter;

      const matchesSearch =
        !query ||
        [
          order.reference,
          order.id,
          order.customer,
          order.vendor,
          order.category,
          order.status,
        ].some((value) => String(value).toLowerCase().includes(query));

      return matchesCategory && matchesStatus && matchesSearch;
    });
  }, [orders, category, statusFilter, search]);

  const availableStatuses = useMemo(() => {
    const discovered = orders.map((order) => order.status);
    return Array.from(new Set([...knownStatuses, ...discovered])).sort();
  }, [orders]);

  const totalOrders = orders.length;

  const pendingCount = orders.filter((order) =>
    ["PENDING", "WAITING"].includes(order.status)
  ).length;

  const processingCount = orders.filter((order) =>
    ["PROCESSING", "CONFIRMED", "IN_PROGRESS"].includes(order.status)
  ).length;

  const completedCount = orders.filter((order) =>
    ["COMPLETED", "DELIVERED"].includes(order.status)
  ).length;

  const clearFilters = () => {
    setCategory("ALL");
    setStatusFilter("ALL");
    setSearch("");
  };

  const handleStatusUpdate = async (
    order: OrderView,
    newStatus: string
  ) => {
    if (newStatus === order.status) return;

    setUpdatingOrderId(order.id);
    setError("");

    try {
      await ordersApi.updateOrderStatus(order.id, newStatus);

      setOrders((current) =>
        current.map((item) =>
          item.id === order.id
            ? { ...item, status: newStatus }
            : item
        )
      );

      setSelectedOrder((current) =>
        current?.id === order.id
          ? { ...current, status: newStatus }
          : current
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <section className="orders-page">
      <AdminPageHeader title="Orders Management" description="Monitor, review and manage customer orders across Pawdigree." actions={<Button variant="secondary" onClick={handleRefresh} disabled={refreshing || loading}><RefreshCw size={17} className={refreshing ? "orders-spin" : ""} />{refreshing ? "Refreshing…" : "Refresh"}</Button>} />

      {error && (
        <ErrorState message={error}>
          <div>
            <strong>Unable to complete request</strong>
            <p>{error}</p>
          </div>
          <Button
            variant="ghost"
            onClick={() => loadError ? void loadOrders() : setError("")}
            aria-label={loadError ? "Retry loading orders" : "Dismiss error"}
          >
            {loadError ? <RefreshCw size={16} /> : <X size={18} />}
          </Button>
        </ErrorState>
      )}

      <div className="orders-stat-grid">
        <div className="orders-stat-card">
          <div className="orders-stat-icon orders-stat-total">
            <Package size={21} />
          </div>
          <div className="orders-stat-label">Total Orders</div>
          <div className="orders-stat-value">
            {loading ? <SkeletonBlock width={44} height={28} /> : loadError ? "—" : totalOrders}
          </div>
          <div className="orders-stat-note">All orders received</div>
        </div>

        <div className="orders-stat-card">
          <div className="orders-stat-icon orders-stat-pending">
            <Clock3 size={21} />
          </div>
          <div className="orders-stat-label">Pending</div>
          <div className="orders-stat-value">
            {loading ? <SkeletonBlock width={44} height={28} /> : loadError ? "—" : pendingCount}
          </div>
          <div className="orders-stat-note">Awaiting action</div>
        </div>

        <div className="orders-stat-card">
          <div className="orders-stat-icon orders-stat-processing">
            <Activity size={21} />
          </div>
          <div className="orders-stat-label">Processing</div>
          <div className="orders-stat-value">
            {loading ? <SkeletonBlock width={44} height={28} /> : loadError ? "—" : processingCount}
          </div>
          <div className="orders-stat-note">Currently in progress</div>
        </div>

        <div className="orders-stat-card">
          <div className="orders-stat-icon orders-stat-completed">
            <CheckCircle2 size={21} />
          </div>
          <div className="orders-stat-label">Completed</div>
          <div className="orders-stat-value">
            {loading ? <SkeletonBlock width={44} height={28} /> : loadError ? "—" : completedCount}
          </div>
          <div className="orders-stat-note">Successfully fulfilled</div>
        </div>
      </div>

      <div className="orders-content-card">
        <div className="orders-category-tabs">
          {categoryOptions.map((option) => {
            const Icon = option.icon;
            const active = category === option.value;

            return (
              <button
                key={option.value}
                className={`orders-category-tab ${active ? "active" : ""}`}
                onClick={() => setCategory(option.value)}
              >
                <Icon size={17} />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        <SearchFilterBar>
        <div className="orders-toolbar">
          <div className="orders-search">
            <Search size={18} />
            <input
              type="search"
              placeholder="Search order, customer or vendor..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="orders-filter-control">
            <ArrowDownUp size={16} />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by order status"
            >
              <option value="ALL">All statuses</option>
              {availableStatuses.map((status) => (
                <option key={status} value={status}>
                  {readableStatus(status)}
                </option>
              ))}
            </select>
          </div>

          <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>
        </div>
        </SearchFilterBar>

        <div className="orders-table-summary">
          <span>
            <strong>{loading || loadError ? "—" : filteredOrders.length}</strong> order
            {loading || loadError || filteredOrders.length !== 1 ? "s" : ""} found
          </span>
          {(category !== "ALL" || statusFilter !== "ALL" || search) && (
            <span className="orders-filter-active">Filters applied</span>
          )}
        </div>

        {loading ? (
          <SkeletonRegion label="Loading orders…" className="admin-skeleton-region">
            <TableSkeleton columns={8} rows={6} minWidth={1050} />
          </SkeletonRegion>
        ) : loadError ? null : filteredOrders.length === 0 ? <EmptyState title="No orders found" message="Try changing your search or filters." icon={<Package size={28} />} /> : <AdminTable label="Orders" minWidth={1050} className="orders-table">
            <thead>
              <tr>
                <th scope="col">Order</th><th scope="col">Type</th><th scope="col">Customer</th><th scope="col">Vendor</th><th scope="col">Amount</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col">Action</th>
              </tr>
            </thead>

            <tbody>
              {
                filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <button
                        className="orders-reference-button"
                        onClick={() => setSelectedOrder(order)}
                      >
                        {order.reference}
                      </button>
                    </td>

                    <td>
                      <span className="orders-type-label">
                        {getCategoryLabel(order.category)}
                      </span>
                    </td>

                    <td>{order.customer}</td>
                    <td>{order.vendor}</td>
                    <td className="orders-amount">
                      {formatCurrency(order.amount)}
                    </td>
                    <td>{formatDate(order.date)}</td>

                    <td>
                      <StatusBadge tone={getStatusClass(order.status).includes("completed") ? "success" : getStatusClass(order.status).includes("pending") ? "warning" : getStatusClass(order.status).includes("cancelled") ? "danger" : "neutral"}>{readableStatus(order.status)}</StatusBadge>
                    </td>

                    <td>
                      <IconActionButton
                        icon={<Eye size={16} />}
                        label={`View order ${order.reference}`}
                        visibleLabel="View"
                        onClick={() => setSelectedOrder(order)}
                      />
                    </td>
                  </tr>
                ))}
            </tbody>
        </AdminTable>}
      </div>

      {selectedOrder && (
        <div
          className="orders-modal-overlay"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="orders-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="orders-modal-header">
              <div>
                <span className="orders-eyebrow">ORDER DETAILS</span>
                <h2>{selectedOrder.reference}</h2>
              </div>

              <button
                className="orders-modal-close"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="orders-modal-body">
              <div className="orders-detail-grid">
                <div className="orders-detail-item">
                  <span>Order reference</span>
                  <strong>{selectedOrder.reference}</strong>
                </div>

                <div className="orders-detail-item">
                  <span>Order type</span>
                  <strong>{getCategoryLabel(selectedOrder.category)}</strong>
                </div>

                <div className="orders-detail-item">
                  <span>Customer</span>
                  <strong>{selectedOrder.customer}</strong>
                </div>

                <div className="orders-detail-item">
                  <span>Vendor</span>
                  <strong>{selectedOrder.vendor}</strong>
                </div>

                <div className="orders-detail-item">
                  <span>Order date</span>
                  <strong>{formatDate(selectedOrder.date)}</strong>
                </div>

                <div className="orders-detail-item">
                  <span>Amount</span>
                  <strong>{formatCurrency(selectedOrder.amount)}</strong>
                </div>
              </div>

              <div className="orders-detail-status">
                <span>Current status</span>
                <span
                  className={`orders-status ${getStatusClass(selectedOrder.status)}`}
                >
                  {readableStatus(selectedOrder.status)}
                </span>
              </div>

              <div className="orders-status-update">
                <label htmlFor="orders-status-select">
                  Update order status
                </label>

                <select
                  id="orders-status-select"
                  value={selectedOrder.status}
                  disabled={updatingOrderId === selectedOrder.id}
                  onChange={(event) =>
                    void handleStatusUpdate(selectedOrder, event.target.value)
                  }
                >
                  {availableStatuses.map((status) => (
                    <option key={status} value={status}>
                      {readableStatus(status)}
                    </option>
                  ))}
                </select>

                {updatingOrderId === selectedOrder.id && (
                  <span className="orders-update-hint">
                    Updating order...
                  </span>
                )}
              </div>

              <details className="orders-raw-details">
                <summary>Additional order information</summary>
                <pre>
                  {JSON.stringify(selectedOrder.raw, null, 2)}
                </pre>
              </details>
            </div>

            <div className="orders-modal-footer">
              <button
                className="orders-modal-done"
                onClick={() => setSelectedOrder(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default OrdersManagementPage;
