
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Store,
  Trash2,
  X,
} from "lucide-react";

import {
  adminApi,
  type Category,
  type MerchandiseProduct,
  type VendorApplicationApi,
} from "../services/adminApi";
import { ApiError } from "../services/api";
import { confirmAction } from "../utils/notifications";
import "./auth/AdminManagement.css";
import "./AccountPages.css";
import "./MerchandiseManagementPage.css";

type ProductDraft = {
  business: string;
  category: string;
  name: string;
  description: string;
  price: string;
  stock_quantity: string;
};

type ProductStatus = "pending" | "approved" | "rejected";
type StatusFilter = "all" | ProductStatus;

const emptyDraft: ProductDraft = {
  business: "",
  category: "",
  name: "",
  description: "",
  price: "",
  stock_quantity: "0",
};

function getProductStatus(
  product: MerchandiseProduct,
  pendingIds: Set<number>,
): ProductStatus {
  if (pendingIds.has(product.id)) return "pending";
  if (product.rejection_reason?.trim()) return "rejected";
  if (product.approved === true) return "approved";

  // Preserve the existing page's interpretation of unapproved products.
  return "pending";
}

export function MerchandiseManagementPage() {
  const [products, setProducts] = useState<MerchandiseProduct[]>([]);
  const [pendingProducts, setPendingProducts] = useState<
    MerchandiseProduct[]
  >([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [businesses, setBusinesses] = useState<VendorApplicationApi[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewingId, setReviewingId] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedStatus, setSelectedStatus] =
    useState<StatusFilter>("all");

  const [editing, setEditing] = useState<MerchandiseProduct | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);

  const [rejectingProduct, setRejectingProduct] =
    useState<MerchandiseProduct | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        productsResult,
        categoriesResult,
        businessesResult,
        firstPendingPage,
      ] = await Promise.all([
        adminApi.getMerchandise(),
        adminApi.getCategories(),
        adminApi.getVendorApplications("approved"),
        adminApi.getPendingMerchandisePage(1),
      ]);

      let pendingPage = firstPendingPage;
      let pageNumber = 1;
      const allPendingProducts = [...pendingPage.results];

      while (pendingPage.next && pageNumber < 100) {
        pageNumber += 1;
        pendingPage = await adminApi.getPendingMerchandisePage(pageNumber);
        allPendingProducts.push(...pendingPage.results);
      }

      setProducts(productsResult);
      setPendingProducts(allPendingProducts);

      setCategories(
        categoriesResult.filter(
          (category) =>
            category.is_active !== false &&
            ["merchandise", "general"].includes(
              category.kind || "general",
            ),
        ),
      );

      setBusinesses(businessesResult.results);
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Could not load merchandise.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [load]);

  const businessNames = useMemo(
    () =>
      new Map(
        businesses.map((business) => [
          String(business.id),
          business.name,
        ]),
      ),
    [businesses],
  );

  const allProducts = useMemo(() => {
    const productMap = new Map<number, MerchandiseProduct>();

    products.forEach((product) => {
      productMap.set(product.id, product);
    });

    pendingProducts.forEach((product) => {
      productMap.set(product.id, product);
    });

    return Array.from(productMap.values());
  }, [products, pendingProducts]);

  const pendingIds = useMemo(
    () => new Set(pendingProducts.map((product) => product.id)),
    [pendingProducts],
  );

  const statusCounts = useMemo(() => {
    const counts = {
      all: allProducts.length,
      pending: 0,
      approved: 0,
      rejected: 0,
    };

    allProducts.forEach((product) => {
      counts[getProductStatus(product, pendingIds)] += 1;
    });

    return counts;
  }, [allProducts, pendingIds]);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return allProducts.filter((product) => {
      const matchesSearch = `${product.name} ${
        businessNames.get(String(product.business)) || ""
      }`
        .toLowerCase()
        .includes(normalizedQuery);

      const matchesStatus =
        selectedStatus === "all" ||
        getProductStatus(product, pendingIds) === selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }, [allProducts, businessNames, pendingIds, query, selectedStatus]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);

    setDraft({
      ...emptyDraft,
      business: businesses[0]?.id ? String(businesses[0].id) : "",
      category: categories[0]?.id ? String(categories[0].id) : "",
    });

    setError("");
  }

  function openEdit(product: MerchandiseProduct) {
    setEditing(product);
    setFormOpen(true);

    setDraft({
      business: String(product.business),
      category: String(product.category),
      name: product.name,
      description: product.description || "",
      price: product.price,
      stock_quantity: String(product.stock_quantity),
    });

    setError("");
  }

  function closeForm() {
    setEditing(null);
    setFormOpen(false);
    setDraft(emptyDraft);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");

    const payload = {
      business: draft.business,
      category: Number(draft.category),
      name: draft.name.trim(),
      description: draft.description.trim(),
      price: draft.price,
      stock_quantity: Number(draft.stock_quantity),
    };

    try {
      if (editing) {
        await adminApi.updateMerchandise(editing.id, payload);
      } else {
        await adminApi.createMerchandise(payload);
      }

      closeForm();
      await load();
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Could not save this product.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function deactivate(product: MerchandiseProduct) {
  const confirmed = await confirmAction({
    title: "Deactivate product?",
    text: `Are you sure you want to deactivate ${product.name}?`,
    confirmButtonText: "Yes, deactivate",
    cancelButtonText: "Keep product",
    danger: true,
  });

  if (!confirmed) return;

  setError("");

  try {
    await adminApi.deactivateMerchandise(product.id);
    await load();
  } catch (cause) {
    setError(
      cause instanceof ApiError
        ? cause.message
        : "Could not deactivate this product.",
    );
  }
}

  async function activate(product: MerchandiseProduct) {
    setError("");

    try {
      await adminApi.updateMerchandise(product.id, {
        is_active: true,
      });

      await load();
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Could not activate this product.",
      );
    }
  }

 async function approveProduct(product: MerchandiseProduct) {
  if (!pendingIds.has(product.id)) return;

  const confirmed = await confirmAction({
    title: "Approve product?",
    text: `Are you sure you want to approve ${product.name}?`,
    confirmButtonText: "Yes, approve",
    cancelButtonText: "Cancel",
  });

  if (!confirmed) return;

  setReviewingId(product.id);
  setError("");

  try {
    await adminApi.approveMerchandise(product.id);
    await load();
  } catch (cause) {
    setError(
      cause instanceof ApiError
        ? cause.message
        : "Could not approve this product.",
    );
  } finally {
    setReviewingId(null);
  }
}

  async function rejectProduct() {
    if (!rejectingProduct || !rejectionReason.trim()) {
      setError("Please provide a rejection reason.");
      return;
    }

    if (!pendingIds.has(rejectingProduct.id)) {
      setRejectingProduct(null);
      setRejectionReason("");
      return;
    }

    setReviewingId(rejectingProduct.id);
    setError("");

    try {
      await adminApi.rejectMerchandise(
        rejectingProduct.id,
        rejectionReason.trim(),
      );

      setRejectingProduct(null);
      setRejectionReason("");

      await load();
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Could not reject this product.",
      );
    } finally {
      setReviewingId(null);
    }
  }

  const statusTabs: { label: string; value: StatusFilter }[] = [
    { label: "All", value: "all" },
    { label: "Pending", value: "pending" },
    { label: "Approved", value: "approved" },
    { label: "Rejected", value: "rejected" },
  ];

  return (
    <main className="admin-management-page merchandise-page">
      <section className="admin-management-heading">
       <div>
          <h1>Merchandise</h1>
          <p className="admin-management-description">
            View and manage products across approved vendor businesses.
          </p>
        </div>

        <div className="admin-notification-actions">
          <button
            type="button"
            className="admin-refresh-button"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            type="button"
            className="admin-add-button"
            onClick={openCreate}
            disabled={!businesses.length || !categories.length}
          >
            <Plus size={17} />
            Add product
          </button>
        </div>
      </section>

      {error && (
        <div className="login-error" role="alert">
          {error}
        </div>
      )}

      <section className="admin-management-table-card merchandise-card">
        <div className="admin-table-heading">
          <div>
            <h2>Marketplace products</h2>
            <p>
              {allProducts.length} products · {pendingProducts.length} in the
              pending review queue
            </p>
          </div>
        </div>

        <div className="admin-table-toolbar merchandise-toolbar">
          <label className="admin-management-search">
            <Search size={18} />

            <input
              type="search"
              aria-label="Search merchandise"
              placeholder="Search products or businesses"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>

        <div
          className="merchandise-status-tabs"
          role="group"
          aria-label="Filter products by approval status"
        >
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={`merchandise-status-tab ${
                selectedStatus === tab.value ? "is-selected" : ""
              }`}
              aria-pressed={selectedStatus === tab.value}
              onClick={() => setSelectedStatus(tab.value)}
            >
              <span>{tab.label}</span>
              <span className="merchandise-tab-count">
                {statusCounts[tab.value]}
              </span>
            </button>
          ))}
        </div>

       <div
  className="admin-management-table-wrapper merchandise-table-wrapper merchandise-table-scroll"
  role="region"
  aria-label="Marketplace products"
  tabIndex={0}
>
          <table className="admin-management-table merchandise-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Business</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="admin-empty-cell">
                    Loading products…
                  </td>
                </tr>
              ) : visibleProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="admin-empty-cell">
                    <div className="admin-empty-state">
                      <span className="admin-empty-icon">
                        <Store size={24} />
                      </span>

                      <h3>
                        {query
                          ? "No matching products"
                          : selectedStatus === "all"
                            ? "No products found"
                            : `No ${selectedStatus} products`}
                      </h3>

                      <p>
                        {query
                          ? "Try another product name or business name."
                          : "Products returned by the marketplace API will appear here."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                visibleProducts.map((product) => {
                  const isPending = pendingIds.has(product.id);
                  const status = getProductStatus(product, pendingIds);

                  const statusLabel = {
                    pending: "Pending review",
                    approved: "Approved",
                    rejected: "Rejected",
                  }[status];

                  return (
                    <tr key={product.id}>
                     <td className="merchandise-product-column" data-label="Product">
                        <div className="admin-person-cell">
                          <div>
                            <strong>{product.name}</strong>
                            <span>
                              {product.description || "No description"}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td data-label="Business">
                        {businessNames.get(String(product.business)) ||
                          `Business #${product.business}`}
                      </td>

                      <td data-label="Category">
                        {categories.find(
                          (category) =>
                            Number(category.id) === product.category,
                        )?.name || `Category #${product.category}`}
                      </td>

                    <td className="merchandise-number-cell" data-label="Price">
                          {product.price}
                      </td>

                   <td className="merchandise-number-cell" data-label="Stock">
                          {product.stock_quantity}
                      </td>

                     <td data-label="Status">
                        <div className="merchandise-status-cell">
                          <span
                            className={`merchandise-status merchandise-status--${status}`}
                          >
                            {statusLabel}
                          </span>

                          {status === "rejected" &&
                            product.rejection_reason && (
                              <small
                                className="merchandise-rejection-reason"
                                title={product.rejection_reason}
                              >
                                Reason: {product.rejection_reason}
                              </small>
                            )}
                        </div>
                      </td>

                      <td data-label="Actions">
                        <div className="merchandise-actions">
                          <button
                            type="button"
                            className="admin-row-action"
                            aria-label={`Edit ${product.name}`}
                            title="Edit product"
                            onClick={() => openEdit(product)}
                          >
                            <Pencil size={16} />
                          </button>

                          {product.is_active ? (
                            <button
                              type="button"
                              className="admin-row-action"
                              aria-label={`Deactivate ${product.name}`}
                              title="Deactivate product"
                              onClick={() => void deactivate(product)}
                            >
                              <Trash2 size={16} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="admin-row-action"
                              aria-label={`Activate ${product.name}`}
                              title="Activate product"
                              onClick={() => void activate(product)}
                            >
                              <Check size={16} />
                            </button>
                          )}

                          {isPending && (
                            <>
                              <button
                                type="button"
                                className="admin-row-action merchandise-approve-action"
                                title="Approve product"
                                aria-label={`Approve ${product.name}`}
                                disabled={reviewingId === product.id}
                                onClick={() =>
                                  void approveProduct(product)
                                }
                              >
                                <Check size={16} />
                              </button>

                              <button
                                type="button"
                                className="admin-row-action merchandise-reject-action"
                                title="Reject product"
                                aria-label={`Reject ${product.name}`}
                                disabled={reviewingId === product.id}
                                onClick={() => {
                                  setRejectingProduct(product);
                                  setRejectionReason("");
                                  setError("");
                                }}
                              >
                                <X size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {rejectingProduct && (
        <div className="admin-modal-backdrop">
          <section
            className="admin-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-product-title"
          >
            <div className="admin-edit-modal-heading">
              <div>
                <h2 id="reject-product-title">Reject product</h2>
                <p>{rejectingProduct.name}</p>
              </div>

              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  setRejectingProduct(null);
                  setRejectionReason("");
                }}
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void rejectProduct();
              }}
            >
              <label>
                Rejection reason

                <textarea
                  required
                  rows={4}
                  value={rejectionReason}
                  onChange={(event) =>
                    setRejectionReason(event.target.value)
                  }
                  placeholder="Explain why this product cannot be approved"
                />
              </label>

              <div className="admin-form-actions">
                <button
                  type="submit"
                  className="admin-btn admin-btn-save"
                  disabled={
                    reviewingId === rejectingProduct.id ||
                    !rejectionReason.trim()
                  }
                >
                  {reviewingId === rejectingProduct.id
                    ? "Rejecting…"
                    : "Confirm rejection"}
                </button>

                <button
                  type="button"
                  className="admin-btn admin-btn-cancel"
                  onClick={() => {
                    setRejectingProduct(null);
                    setRejectionReason("");
                  }}
                  disabled={reviewingId === rejectingProduct.id}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {formOpen && (
        <div className="admin-modal-backdrop">
          <section
            className="admin-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-form-title"
          >
            <div className="admin-edit-modal-heading">
              <div>
                <h2 id="product-form-title">
                  {editing ? "Edit product" : "Add product"}
                </h2>

                <p>
                  Product data is saved to the Pawdigree marketplace.
                </p>
              </div>

              <button
                type="button"
                aria-label="Close"
                onClick={closeForm}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={save}>
              <label>
                Business

                <select
                  required
                  value={draft.business}
                  onChange={(event) =>
                    setDraft((value) => ({
                      ...value,
                      business: event.target.value,
                    }))
                  }
                >
                  <option value="">Select an approved business</option>

                  {businesses.map((business) => (
                    <option key={business.id} value={business.id}>
                      {business.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Category

                <select
                  required
                  value={draft.category}
                  onChange={(event) =>
                    setDraft((value) => ({
                      ...value,
                      category: event.target.value,
                    }))
                  }
                >
                  <option value="">Select a category</option>

                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Product name

                <input
                  required
                  maxLength={150}
                  value={draft.name}
                  onChange={(event) =>
                    setDraft((value) => ({
                      ...value,
                      name: event.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Description

                <textarea
                  rows={3}
                  value={draft.description}
                  onChange={(event) =>
                    setDraft((value) => ({
                      ...value,
                      description: event.target.value,
                    }))
                  }
                />
              </label>

              <div className="admin-product-number-fields">
                <label>
                  Price

                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={draft.price}
                    onChange={(event) =>
                      setDraft((value) => ({
                        ...value,
                        price: event.target.value,
                      }))
                    }
                  />
                </label>

                <label>
                  Stock quantity

                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={draft.stock_quantity}
                    onChange={(event) =>
                      setDraft((value) => ({
                        ...value,
                        stock_quantity: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              <div className="admin-form-actions">
                <button
                  type="submit"
                  className="admin-btn admin-btn-save"
                  disabled={saving}
                >
                  {saving
                    ? "Saving…"
                    : editing
                      ? "Save changes"
                      : "Create product"}
                </button>

                <button
                  type="button"
                  className="admin-btn admin-btn-cancel"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
