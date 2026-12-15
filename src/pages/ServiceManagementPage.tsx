
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  Search,
  Store,
  Trash2,
  X,
} from "lucide-react";

import {
  adminApi,
  type AdminService,
  type AdminServiceCreateInput,
  type AdminServiceStatus,
  type Category,
  type VendorApplicationApi,
} from "../services/adminApi";
import { ApiError } from "../services/api";
import { confirmAction } from "../utils/notifications";
import { AdminPageHeader } from "../components/common/AdminPageHeader";
import { AdminTable } from "../components/common/AdminTable";
import { ActionButton } from "../components/common/ActionButton";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { SearchFilterBar } from "../components/common/SearchFilterBar";
import { StatusBadge } from "../components/common/StatusBadge";
import {
  SkeletonBlock,
  SkeletonRegion,
  TableSkeleton,
} from "../components/common/skeletons";

import "./auth/AdminManagement.css";
import "./AccountPages.css";
import "./ServiceManagementPage.css";

const PAGE_SIZE = 12;

const SERVICE_TABS: {
  label: string;
  value: AdminServiceStatus;
}[] = [
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
];

type ServiceCounts = Record<AdminServiceStatus, number>;

interface AvailabilityWindow {
  weekday: number;
  start_time: string;
  end_time: string;
}

interface ServiceFormState {
  business: string;
  category: string;
  name: string;
  service_type: string;
  description: string;
  price: string;
  duration: string;
  image: string;
  availability: AvailabilityWindow[];
}

const INITIAL_COUNTS: ServiceCounts = {
  pending: 0,
  approved: 0,
  rejected: 0,
};

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const EMPTY_SERVICE_FORM: ServiceFormState = {
  business: "",
  category: "",
  name: "",
  service_type: "",
  description: "",
  price: "",
  duration: "60",
  image: "",
  availability: [
    {
      weekday: 0,
      start_time: "09:00",
      end_time: "10:00",
    },
  ],
};

export function ServiceManagementPage() {
  const [services, setServices] = useState<AdminService[]>([]);
  const [businesses, setBusinesses] = useState<VendorApplicationApi[]>([]);
  const [counts, setCounts] = useState<ServiceCounts>(INITIAL_COUNTS);
  const [activeStatus, setActiveStatus] =
    useState<AdminServiceStatus>("pending");
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPreviousPage, setHasPreviousPage] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [query, setQuery] = useState("");

  const [rejectingService, setRejectingService] =
    useState<AdminService | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [createError, setCreateError] = useState("");
  const [serviceForm, setServiceForm] =
    useState<ServiceFormState>(EMPTY_SERVICE_FORM);

  const load = useCallback(
    async (status = activeStatus, pageNumber = page) => {
      setLoading(true);
      setLoadError(false);
      setError("");

      try {
        const [
          businessesResult,
          servicesResult,
          pendingCountResult,
          approvedCountResult,
          rejectedCountResult,
        ] = await Promise.all([
          adminApi.getVendorApplications("approved"),
          adminApi.getServicesPage({
            status,
            page: pageNumber,
            page_size: PAGE_SIZE,
          }),
          adminApi.getServicesPage({
            status: "pending",
            page: 1,
            page_size: 1,
          }),
          adminApi.getServicesPage({
            status: "approved",
            page: 1,
            page_size: 1,
          }),
          adminApi.getServicesPage({
            status: "rejected",
            page: 1,
            page_size: 1,
          }),
        ]);

        setServices(servicesResult.results);
        setBusinesses(businessesResult.results);

        setCounts({
          pending: pendingCountResult.count,
          approved: approvedCountResult.count,
          rejected: rejectedCountResult.count,
        });

        setHasNextPage(Boolean(servicesResult.next));
        setHasPreviousPage(Boolean(servicesResult.previous));
      } catch (cause) {
        setLoadError(true);
        setError(
          cause instanceof ApiError
            ? cause.message
            : "Could not load services. Please try again.",
        );
        setServices([]);
        setHasNextPage(false);
        setHasPreviousPage(false);
      } finally {
        setLoading(false);
      }
    },
    [activeStatus, page],
  );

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

  const approvedServiceBusinesses = useMemo(
    () =>
      businesses.filter(
        (business) =>
          business.business_type?.toLowerCase() === "service_provider",
      ),
    [businesses],
  );

  const activeServiceCategories = useMemo(
    () =>
      categories.filter(
        (category) =>
          category.kind === "services" && category.is_active,
      ),
    [categories],
  );

  const filteredServices = useMemo(() => {
    const search = query.trim().toLowerCase();

    if (!search) return services;

    return services.filter((service) => {
      const businessName =
        businessNames.get(String(service.business)) || "";

      return (
        service.name.toLowerCase().includes(search) ||
        service.service_type.toLowerCase().includes(search) ||
        service.description.toLowerCase().includes(search) ||
        businessName.toLowerCase().includes(search)
      );
    });
  }, [services, query, businessNames]);

  const handleTabChange = (status: AdminServiceStatus) => {
    setActiveStatus(status);
    setPage(1);
    setQuery("");
    setError("");
    setSuccess("");
  };
const handleApprove = async (service: AdminService) => {
  const confirmed = await confirmAction({
    title: "Approve service?",
    text: `Are you sure you want to approve "${service.name}"?`,
    confirmButtonText: "Yes, approve",
    cancelButtonText: "Cancel",
  });

  if (!confirmed) return;

  setReviewingId(service.service_id);
  setError("");

  try {
    await adminApi.approveService(service.service_id);
    await load();
  } catch (cause) {
    setError(
      cause instanceof ApiError
        ? cause.message
        : "Could not approve this service.",
    );
  } finally {
    setReviewingId(null);
  }
};


  const openRejectModal = (service: AdminService) => {
    setRejectingService(service);
    setRejectionReason("");
    setError("");
  };

  const closeRejectModal = () => {
    if (reviewingId !== null) return;

    setRejectingService(null);
    setRejectionReason("");
  };

  const handleReject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!rejectingService || rejectionReason.trim().length < 3) return;

    const serviceId = rejectingService.service_id;

    setReviewingId(serviceId);
    setError("");

    try {
      await adminApi.rejectService(
        serviceId,
        rejectionReason.trim(),
      );

      setRejectingService(null);
      setRejectionReason("");
      await load();
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Could not reject this service.",
      );
    } finally {
      setReviewingId(null);
    }
  };

  const openCreateForm = async () => {
    setCreateOpen(true);
    setServiceForm(EMPTY_SERVICE_FORM);
    setCreateError("");
    setError("");
    setSuccess("");

    setCategoriesLoading(true);

    try {
      const result = await adminApi.getCategories();
      setCategories(result);
    } catch (cause) {
      setCreateError(
        cause instanceof ApiError
          ? cause.message
          : "Could not load service categories.",
      );
    } finally {
      setCategoriesLoading(false);
    }
  };

  const closeCreateForm = () => {
    if (creating) return;

    setCreateOpen(false);
    setCreateError("");
    setServiceForm(EMPTY_SERVICE_FORM);
  };

  const updateServiceField = (
    field: keyof Omit<ServiceFormState, "availability">,
    value: string,
  ) => {
    setServiceForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const updateAvailability = (
    index: number,
    field: keyof AvailabilityWindow,
    value: string | number,
  ) => {
    setServiceForm((current) => ({
      ...current,
      availability: current.availability.map((window, windowIndex) =>
        windowIndex === index
          ? { ...window, [field]: value }
          : window,
      ),
    }));
  };

  const addAvailabilityWindow = () => {
    setServiceForm((current) => {
      const weekdayCounts = current.availability.reduce(
        (countsForDay, window) => {
          countsForDay[window.weekday] =
            (countsForDay[window.weekday] || 0) + 1;
          return countsForDay;
        },
        {} as Record<number, number>,
      );

      const availableDay = WEEKDAYS.findIndex(
        (_, index) => (weekdayCounts[index] || 0) < 3,
      );

      if (availableDay === -1) return current;

      return {
        ...current,
        availability: [
          ...current.availability,
          {
            weekday: availableDay,
            start_time: "09:00",
            end_time: "10:00",
          },
        ],
      };
    });
  };

  const removeAvailabilityWindow = (index: number) => {
    setServiceForm((current) => ({
      ...current,
      availability: current.availability.filter(
        (_, windowIndex) => windowIndex !== index,
      ),
    }));
  };

  const validateAvailability = (
    windows: AvailabilityWindow[],
    duration: number,
  ): string => {
    if (windows.length === 0) {
      return "Add at least one availability window.";
    }

    for (const window of windows) {
      const start = window.start_time.split(":").map(Number);
      const end = window.end_time.split(":").map(Number);

      const startMinutes = start[0] * 60 + start[1];
      const endMinutes = end[0] * 60 + end[1];

      if (endMinutes <= startMinutes) {
        return `The end time must be after the start time on ${WEEKDAYS[window.weekday]}.`;
      }

      if (endMinutes - startMinutes < duration) {
        return `The availability window on ${WEEKDAYS[window.weekday]} must be at least ${duration} minutes long.`;
      }
    }

    for (let weekday = 0; weekday < 7; weekday += 1) {
      const dayWindows = windows
        .filter((window) => window.weekday === weekday)
        .sort((a, b) => a.start_time.localeCompare(b.start_time));

      if (dayWindows.length > 3) {
        return `You can add a maximum of three availability windows on ${WEEKDAYS[weekday]}.`;
      }

      for (let index = 1; index < dayWindows.length; index += 1) {
        if (
          dayWindows[index].start_time <
          dayWindows[index - 1].end_time
        ) {
          return `Availability windows overlap on ${WEEKDAYS[weekday]}.`;
        }
      }
    }

    return "";
  };

  const handleCreateService = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setCreateError("");

    const duration = Number(serviceForm.duration);
    const price = Number(serviceForm.price);
    const category = Number(serviceForm.category);

    if (!serviceForm.business) {
      setCreateError("Select an approved Pet Services business.");
      return;
    }

    if (!Number.isFinite(category) || category <= 0) {
      setCreateError("Select a valid service category.");
      return;
    }

    if (!serviceForm.name.trim()) {
      setCreateError("Enter the service name.");
      return;
    }

    if (!serviceForm.service_type.trim()) {
      setCreateError("Enter the service type.");
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      setCreateError("Enter a valid service price greater than zero.");
      return;
    }

    if (!Number.isInteger(duration) || duration <= 0) {
      setCreateError("Duration must be a positive whole number of minutes.");
      return;
    }

    const availabilityError = validateAvailability(
      serviceForm.availability,
      duration,
    );

    if (availabilityError) {
      setCreateError(availabilityError);
      return;
    }

    const payload: AdminServiceCreateInput = {
      business: serviceForm.business,
      category,
      name: serviceForm.name.trim(),
      service_type: serviceForm.service_type.trim(),
      description: serviceForm.description.trim(),
      price: String(price),
      duration,
      availability_status: "available",
      availability: serviceForm.availability,
      ...(serviceForm.image.trim()
        ? { image: serviceForm.image.trim() }
        : {}),
    };

    setCreating(true);

    try {
      await adminApi.createAdminService(payload);

      setCreateOpen(false);
      setServiceForm(EMPTY_SERVICE_FORM);
      setActiveStatus("approved");
      setPage(1);
      setQuery("");
      setSuccess("Service created successfully and approved.");
      setCreateError("");

      await load("approved", 1);
    } catch (cause) {
      setCreateError(
        cause instanceof ApiError
          ? cause.message
          : "Could not create the service. Please try again.",
      );
    } finally {
      setCreating(false);
    }
  };

  const formatPrice = (price: string) => {
    const amount = Number(price);

    if (!Number.isFinite(amount)) return price;

    return `UGX ${amount.toLocaleString("en-UG")}`;
  };

  const totalPages = Math.max(
    1,
    Math.ceil(counts[activeStatus] / PAGE_SIZE),
  );
  const skeletonColumns =
    6 + (activeStatus === "pending" || activeStatus === "rejected" ? 1 : 0);

  return (
    <section className="admin-management-page service-management-page">
      <AdminPageHeader
        title="Service Management"
        description="Review vendor services and manage their approval status."
        actions={
          <div className="service-header-actions">
            <Button
              variant="primary"
              onClick={() => void openCreateForm()}
              disabled={loading || createOpen}
            >
              <Plus size={16} />
              Add Service
            </Button>

            <Button
              variant="secondary"
              onClick={() => void load()}
              disabled={loading}
            >
              <RefreshCw size={16} />
              Refresh
            </Button>
          </div>
        }
      />

      {error && <ErrorState message={error} />}

      {success && (
        <div className="service-success-message" role="status">
          {success}
        </div>
      )}

      <div className="admin-management-table-card">
        <div className="admin-table-heading">
          <div>
            <h2>Service Listings</h2>
            <p>
              Review and manage services submitted by approved vendors.
            </p>
          </div>
        </div>

        <div
          className="service-management-tabs"
          role="tablist"
          aria-label="Service approval status"
        >
          {SERVICE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={activeStatus === tab.value}
              className={
                activeStatus === tab.value
                  ? "service-management-tab active"
                  : "service-management-tab"
              }
              onClick={() => handleTabChange(tab.value)}
            >
              <span>{tab.label}</span>
              <span className="service-tab-count">
                {loading ? (
                  <SkeletonBlock width={24} height={12} />
                ) : loadError ? (
                  "—"
                ) : (
                  counts[tab.value].toLocaleString("en-UG")
                )}
              </span>
            </button>
          ))}
        </div>

        <div className="admin-table-toolbar">
          <SearchFilterBar>
            <div className="admin-management-search">
              <Search size={18} />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search services or vendors on this page..."
                aria-label="Search services or vendors on this page"
              />
            </div>
          </SearchFilterBar>
        </div>

        {loading ? (
          <SkeletonRegion
            label={`Loading ${activeStatus} services…`}
            className="admin-skeleton-region"
          >
            <TableSkeleton
              columns={skeletonColumns}
              rows={6}
              minWidth={920}
            />
          </SkeletonRegion>
        ) : loadError ? null : filteredServices.length === 0 ? (
          <EmptyState
            title={
              query
                ? "No matching services"
                : `No ${activeStatus} services`
            }
            message={
              query
                ? "No services on this page match your search."
                : `There are currently no ${activeStatus} services to display.`
            }
          />
        ) : (
          <AdminTable
            label={`${activeStatus} service listings`}
            minWidth={920}
            className="admin-management-table"
          >
            <thead>
              <tr>
                <th scope="col">Service</th>
                <th scope="col">Vendor</th>
                <th scope="col">Type</th>
                <th scope="col">Price</th>
                <th scope="col">Duration</th>
                <th scope="col">Availability</th>
                {activeStatus === "rejected" && (
                  <th scope="col">Rejection reason</th>
                )}
                {activeStatus === "pending" && (
                  <th scope="col">Actions</th>
                )}
              </tr>
            </thead>

            <tbody>
              {filteredServices.map((service) => (
                <tr key={service.service_id}>
                  <td>
                    <div className="admin-service-info">
                      {service.image ? (
                        <img
                          src={service.image}
                          alt={service.name}
                          className="admin-service-image"
                        />
                      ) : (
                        <div className="admin-service-image-placeholder">
                          <Store size={20} />
                        </div>
                      )}

                      <div>
                        <strong>{service.name}</strong>
                        <p>
                          {service.description ||
                            "No description provided"}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td>
                    {businessNames.get(String(service.business)) ||
                      "Business name unavailable"}
                  </td>

                  <td>{service.service_type || "—"}</td>

                  <td>{formatPrice(service.price)}</td>

                  <td>
                    {service.duration
                      ? `${service.duration} minutes`
                      : "—"}
                  </td>

                  <td>
                    <StatusBadge tone="neutral">
                      {service.availability_status || "Not specified"}
                    </StatusBadge>
                  </td>

                  {activeStatus === "rejected" && (
                    <td>
                      <span className="service-rejection-reason">
                        {service.rejection_reason || "No reason provided"}
                      </span>
                    </td>
                  )}

                  {activeStatus === "pending" && (
                    <td>
                      <div className="admin-service-actions">
                        <ActionButton
                          type="button"
                          tone="approve"
                          title="Approve service"
                          aria-label={`Approve ${service.name}`}
                          disabled={reviewingId !== null}
                          onClick={() => void handleApprove(service)}
                        >
                          Approve
                        </ActionButton>

                        <ActionButton
                          type="button"
                          tone="reject"
                          title="Reject service"
                          aria-label={`Reject ${service.name}`}
                          disabled={reviewingId !== null}
                          onClick={() => openRejectModal(service)}
                        >
                          Reject
                        </ActionButton>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </AdminTable>
        )}

        {!loading && !loadError && counts[activeStatus] > 0 && (
          <div className="service-management-pagination">
            <p>
              Page {page} of {totalPages}
              <span className="service-pagination-total">
                {counts[activeStatus].toLocaleString("en-UG")}{" "}
                {activeStatus} services
              </span>
            </p>

            <div className="service-pagination-actions">
              <button
                type="button"
                className="service-pagination-button"
                disabled={!hasPreviousPage || loading}
                onClick={() =>
                  setPage((current) => Math.max(1, current - 1))
                }
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
                Previous
              </button>

              <button
                type="button"
                className="service-pagination-button"
                disabled={!hasNextPage || loading}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Next page"
              >
                Next
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}

        {!loading && !loadError && query && (
          <p className="service-search-note">
            Search filters the services on the current page only.
          </p>
        )}
      </div>

      {rejectingService && (
        <div className="admin-modal-backdrop">
          <div
            className="admin-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-service-heading"
          >
            <div className="admin-edit-modal-heading">
              <div>
                <h2 id="reject-service-heading">Reject Service</h2>
                <p>
                  Provide a reason for rejecting{" "}
                  <strong>{rejectingService.name}</strong>.
                </p>
              </div>

              <button
                type="button"
                className="admin-row-action"
                onClick={closeRejectModal}
                aria-label="Close rejection dialog"
                disabled={reviewingId !== null}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleReject}>
              <label htmlFor="service-rejection-reason">
                Rejection reason
              </label>

              <textarea
                id="service-rejection-reason"
                value={rejectionReason}
                onChange={(event) =>
                  setRejectionReason(event.target.value)
                }
                placeholder="Explain why this service is being rejected..."
                rows={5}
                required
                minLength={3}
              />

              <div className="admin-form-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn-cancel"
                  onClick={closeRejectModal}
                  disabled={reviewingId !== null}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-btn admin-btn-save"
                  disabled={
                    reviewingId !== null ||
                    rejectionReason.trim().length < 3
                  }
                >
                  {reviewingId === rejectingService.service_id
                    ? "Rejecting..."
                    : "Reject Service"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {createOpen && (
        <div className="admin-modal-backdrop service-create-backdrop">
          <div
            className="admin-edit-modal service-create-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-service-heading"
          >
            <div className="admin-edit-modal-heading">
              <div>
                <h2 id="create-service-heading">Add New Service</h2>
                <p>
                  Create a service for an approved Pet Services business.
                  Admin-created services are approved automatically.
                </p>
              </div>

              <button
                type="button"
                className="admin-row-action"
                onClick={closeCreateForm}
                aria-label="Close create service dialog"
                disabled={creating}
              >
                <X size={18} />
              </button>
            </div>

            {createError && (
              <div className="service-create-error" role="alert">
                {createError}
              </div>
            )}

            <form
              className="service-create-form"
              onSubmit={handleCreateService}
            >
              <div className="service-form-section">
                <h3>Business and service details</h3>
 <label htmlFor="service-image">Image URL (optional)</label>
                <input
                  id="service-image"
                  type="url"
                  value={serviceForm.image}
                  onChange={(event) =>
                    updateServiceField("image", event.target.value)
                  }
                  placeholder="https://example.com/service-image.jpg"
                  disabled={creating}
                />
                <p className="service-form-help">
                  Enter an image URL if one is available. This field does
                  not upload a file.
                </p>
                <label htmlFor="service-business">
                  Approved Pet Services business *
                </label>
                <select
                  id="service-business"
                  value={serviceForm.business}
                  onChange={(event) =>
                    updateServiceField("business", event.target.value)
                  }
                  required
                  disabled={creating}
                >
                  <option value="">Select an approved business</option>
                  {approvedServiceBusinesses.map((business) => (
                    <option key={business.id} value={business.id}>
                      {business.name}
                    </option>
                  ))}
                </select>

                {!approvedServiceBusinesses.length && (
                  <p className="service-form-help">
                    No approved service-provider businesses were returned.
                    Approve a Pet Services business before creating a service.
                  </p>
                )}

                <label htmlFor="service-category">
                  Service category *
                </label>
                <select
                  id="service-category"
                  value={serviceForm.category}
                  onChange={(event) =>
                    updateServiceField("category", event.target.value)
                  }
                  required
                  disabled={creating || categoriesLoading}
                >
                  <option value="">
                    {categoriesLoading
                      ? "Loading categories..."
                      : "Select a service category"}
                  </option>
                  {activeServiceCategories.map((category) => (
                    <option key={category.id} value={String(category.id)}>
                      {category.name}
                    </option>
                  ))}
                </select>

                {!categoriesLoading && !activeServiceCategories.length && (
                  <p className="service-form-help">
                    No active service categories were found. Add or activate
                    a category with the Services kind first.
                  </p>
                )}

                <label htmlFor="service-name">Service name *</label>
                <input
                  id="service-name"
                  type="text"
                  value={serviceForm.name}
                  onChange={(event) =>
                    updateServiceField("name", event.target.value)
                  }
                  placeholder="e.g. Full Grooming"
                  required
                  disabled={creating}
                />

                <label htmlFor="service-type">Service type *</label>
                <input
                  id="service-type"
                  type="text"
                  value={serviceForm.service_type}
                  onChange={(event) =>
                    updateServiceField("service_type", event.target.value)
                  }
                  placeholder="e.g. Grooming"
                  required
                  disabled={creating}
                />

                <label htmlFor="service-description">Description</label>
                <textarea
                  id="service-description"
                  value={serviceForm.description}
                  onChange={(event) =>
                    updateServiceField("description", event.target.value)
                  }
                  placeholder="Describe what this service includes..."
                  rows={3}
                  disabled={creating}
                />

                <div className="service-form-grid">
                  <div>
                    <label htmlFor="service-price">Price (UGX) *</label>
                    <input
                      id="service-price"
                      type="number"
                      min="1"
                      step="1"
                      value={serviceForm.price}
                      onChange={(event) =>
                        updateServiceField("price", event.target.value)
                      }
                      placeholder="30000"
                      required
                      disabled={creating}
                    />
                  </div>

                  <div>
                    <label htmlFor="service-duration">
                      Duration (minutes) *
                    </label>
                    <input
                      id="service-duration"
                      type="number"
                      min="1"
                      step="1"
                      value={serviceForm.duration}
                      onChange={(event) =>
                        updateServiceField("duration", event.target.value)
                      }
                      required
                      disabled={creating}
                    />
                  </div>
                </div>


              </div>

              <div className="service-form-section">
                <div className="service-availability-heading">
                  <div>
                    <h3>Availability schedule</h3>
                    <p>
                      Add at least one time window. Each window must be at
                      least as long as the service duration.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="service-add-window-button"
                    onClick={addAvailabilityWindow}
                    disabled={
                      creating || serviceForm.availability.length >= 21
                    }
                  >
                    <Plus size={15} />
                    Add window
                  </button>
                </div>

                {serviceForm.availability.map((window, index) => (
                  <div
                    className="service-availability-row"
                    key={`availability-${index}`}
                  >
                    <div>
                      <label htmlFor={`service-weekday-${index}`}>
                        Day
                      </label>
                      <select
                        id={`service-weekday-${index}`}
                        value={window.weekday}
                        onChange={(event) =>
                          updateAvailability(
                            index,
                            "weekday",
                            Number(event.target.value),
                          )
                        }
                        disabled={creating}
                      >
                        {WEEKDAYS.map((day, weekday) => (
                          <option key={day} value={weekday}>
                            {day}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor={`service-start-${index}`}>
                        Start time
                      </label>
                      <input
                        id={`service-start-${index}`}
                        type="time"
                        value={window.start_time}
                        onChange={(event) =>
                          updateAvailability(
                            index,
                            "start_time",
                            event.target.value,
                          )
                        }
                        required
                        disabled={creating}
                      />
                    </div>

                    <div>
                      <label htmlFor={`service-end-${index}`}>
                        End time
                      </label>
                      <input
                        id={`service-end-${index}`}
                        type="time"
                        value={window.end_time}
                        onChange={(event) =>
                          updateAvailability(
                            index,
                            "end_time",
                            event.target.value,
                          )
                        }
                        required
                        disabled={creating}
                      />
                    </div>

                    <button
                      type="button"
                      className="service-remove-window-button"
                      onClick={() => removeAvailabilityWindow(index)}
                      disabled={
                        creating || serviceForm.availability.length === 1
                      }
                      aria-label={`Remove availability window ${index + 1}`}
                      title="Remove time window"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}

                <p className="service-form-help">
                  Weekdays use Monday = 0 through Sunday = 6. A maximum
                  of three windows is allowed per day. Overlapping windows
                  are not allowed.
                </p>
              </div>

              <div className="service-create-notice">
                <strong>Automatic approval</strong>
                <p>
                  Services created by an administrator are approved
                  immediately and will appear under the Approved tab.
                </p>
              </div>

              <div className="admin-form-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn-cancel"
                  onClick={closeCreateForm}
                  disabled={creating}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-btn admin-btn-save"
                  disabled={
                    creating ||
                    categoriesLoading ||
                    !approvedServiceBusinesses.length ||
                    !activeServiceCategories.length
                  }
                >
                  {creating ? "Creating service..." : "Create Service"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default ServiceManagementPage;
