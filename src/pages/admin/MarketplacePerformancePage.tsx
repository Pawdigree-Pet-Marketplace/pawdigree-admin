import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest, unwrapList } from "../../services/api";
import {
  Activity,
  AlertTriangle,
  Boxes,
  PawPrint,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Wrench,
} from "lucide-react";
import {
  SkeletonBlock,
  SkeletonRegion,
  TableRowsSkeleton,
} from "../../components/common/skeletons";
import "./MarketplacePerformancePage.css";

type Tab = "overview" | "pets" | "merchandise" | "services";
type MarketplaceSource = "pets" | "products" | "categories" | "services";

const sourceLabels: Record<MarketplaceSource, string> = {
  pets: "pet listings",
  products: "products",
  categories: "categories",
  services: "services",
};

type Pet = {
  pet_id?: number;
  name?: string;
  species?: string;
  listing_type?: string;
  approved?: boolean;
  review_status?: string;
  is_active?: boolean;
  adoption_status?: string;
  created_at?: string;
};

type Product = {
  id?: number;
  name?: string;
  category?: number | string;
  price?: string | number;
  stock_quantity?: number;
  approved?: boolean;
  is_active?: boolean;
  created_at?: string;
};

type Category = {
  id?: number;
  name?: string;
  kind?: string;
  is_active?: boolean;
};

type Service = {
  service_id?: number;
  name?: string;
  category?: number;
  price?: string | number;
  availability_status?: string;
  approved?: boolean;
  is_active?: boolean;
  created_at?: string;
};

type StatCardProps = {
  label: string;
  value: string | number;
  description: string;
  icon: ReactNode;
  variant?: "teal" | "coral" | "purple" | "neutral";
};

const LOW_STOCK_THRESHOLD = 5;

function StatCard({
  label,
  value,
  description,
  icon,
  variant = "neutral",
}: StatCardProps) {
  return (
    <article className={`mp-stat-card mp-${variant}`}>
      <div className="mp-stat-top">
        <span className="mp-stat-label">{label}</span>
        <span className="mp-stat-icon">{icon}</span>
      </div>
      <strong className="mp-stat-value">{value}</strong>
      <span className="mp-stat-description">{description}</span>
    </article>
  );
}

function SectionTitle({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mp-section-title">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

function StatusRow({
  label,
  value,
  color = "neutral",
}: {
  label: string;
  value: number | string;
  color?: string;
}) {
  return (
    <div className="mp-status-row">
      <span>{label}</span>
      <span className={`mp-status-value mp-status-${color}`}>{value}</span>
    </div>
  );
}

function MarketplaceStatSkeleton() {
  return (
    <article className="mp-stat-card" aria-hidden="true">
      <div className="mp-stat-top">
        <SkeletonBlock width="58%" height={13} />
        <SkeletonBlock width={38} height={38} borderRadius={11} />
      </div>
      <SkeletonBlock
        className="mp-skeleton-stat-value"
        width="45%"
        height={30}
      />
      <SkeletonBlock
        className="mp-skeleton-stat-description"
        width="82%"
        height={12}
      />
    </article>
  );
}

function MarketplacePanelSkeleton({
  rows,
  tableColumns,
}: {
  rows: number;
  tableColumns?: number;
}) {
  return (
    <section className="mp-panel" aria-hidden="true">
      <div className="mp-section-title">
        <SkeletonBlock width="48%" height={18} />
        <SkeletonBlock className="mp-skeleton-panel-description" width="68%" height={12} />
      </div>
      {tableColumns ? (
        <div className="mp-table-wrap">
          <table className="mp-table">
            <thead>
              <tr>
                {Array.from({ length: tableColumns }, (_, index) => (
                  <th key={index}><SkeletonBlock width="70%" height={11} /></th>
                ))}
              </tr>
            </thead>
            <TableRowsSkeleton columns={tableColumns} rows={rows} />
          </table>
        </div>
      ) : (
        Array.from({ length: rows }, (_, index) => (
          <div className="mp-skeleton-row" key={index}>
            <SkeletonBlock width="58%" height={13} />
            <SkeletonBlock width={42} height={13} />
          </div>
        ))
      )}
    </section>
  );
}

function MarketplaceSkeleton({ tab }: { tab: Tab }) {
  const statCount = tab === "services" ? 3 : 4;

  return (
    <SkeletonRegion
      label="Loading marketplace data…"
      className="mp-content"
    >
      <div className="mp-stats-grid">
        {Array.from({ length: statCount }, (_, index) => (
          <MarketplaceStatSkeleton key={index} />
        ))}
      </div>
      {tab === "overview" ? (
        <div className="mp-panels-grid">
          <MarketplacePanelSkeleton rows={6} />
          <MarketplacePanelSkeleton rows={3} />
        </div>
      ) : (
        <MarketplacePanelSkeleton
          rows={tab === "merchandise" ? 4 : tab === "pets" ? 2 : 4}
          tableColumns={tab === "merchandise" ? 3 : undefined}
        />
      )}
    </SkeletonRegion>
  );
}

export default function MarketplacePerformancePage() {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [pets, setPets] = useState<Pet[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [failedSources, setFailedSources] = useState<MarketplaceSource[]>([]);
  const isUnavailable = (source: MarketplaceSource) =>
    failedSources.includes(source);

  const loadData = useCallback(async () => {
    setFailedSources([]);
    try {
      const [petResponse, productResponse, categoryResponse, serviceResponse] =
        await Promise.allSettled([
          apiRequest<unknown>("/pets/admin/"),
          apiRequest<unknown>("/products/"),
          apiRequest<unknown>("/categories/"),
          apiRequest<unknown>("/services/admin/pending/"),
        ]);

      const failures: MarketplaceSource[] = [];

      if (petResponse.status === "fulfilled") {
        setPets(unwrapList<Pet>(petResponse.value));
      } else {
        setPets([]);
        failures.push("pets");
      }

      if (productResponse.status === "fulfilled") {
        setProducts(unwrapList<Product>(productResponse.value));
      } else {
        setProducts([]);
        failures.push("products");
      }

      if (categoryResponse.status === "fulfilled") {
        setCategories(unwrapList<Category>(categoryResponse.value));
      } else {
        setCategories([]);
        failures.push("categories");
      }

      if (serviceResponse.status === "fulfilled") {
        setServices(unwrapList<Service>(serviceResponse.value));
      } else {
        setServices([]);
        failures.push("services");
      }

      setFailedSources(failures);
      if (failures.length === 4) {
        setError("We could not load marketplace data. Please try again.");
      } else if (failures.length > 0) {
        setError(
          `Could not load ${failures.map((source) => sourceLabels[source]).join(", ")}. Please try again.`,
        );
      } else {
        setError("");
      }
    } catch {
      setPets([]);
      setProducts([]);
      setCategories([]);
      setServices([]);
      setFailedSources(["pets", "products", "categories", "services"]);
      setError("We could not load marketplace data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setFailedSources([]);
    void loadData();
  };

 useEffect(() => {
  const timer = window.setTimeout(() => {
    void loadData();
  }, 0);

  return () => window.clearTimeout(timer);
}, [loadData]);

  const petStats = useMemo(() => {
    const approved = pets.filter(
      (pet) => pet.approved || pet.review_status === "APPROVED",
    ).length;

    const pending = pets.filter(
      (pet) => pet.review_status === "PENDING" || (!pet.approved && !pet.review_status),
    ).length;

    const inactive = pets.filter((pet) => pet.is_active === false).length;

    const adoption = pets.filter((pet) => pet.listing_type === "ADOPTION").length;
    const sale = pets.filter((pet) => pet.listing_type === "SALE").length;

    return { total: pets.length, approved, pending, inactive, adoption, sale };
  }, [pets]);

  const productStats = useMemo(() => {
    const approved = products.filter((product) => product.approved).length;
    const pending = products.filter((product) => !product.approved).length;
    const inactive = products.filter((product) => product.is_active === false).length;

    const lowStock = products.filter(
      (product) =>
        typeof product.stock_quantity === "number" &&
        product.stock_quantity >= 0 &&
        product.stock_quantity <= LOW_STOCK_THRESHOLD,
    );

    const outOfStock = products.filter(
      (product) =>
        typeof product.stock_quantity === "number" &&
        product.stock_quantity === 0,
    );

    return {
      total: products.length,
      approved,
      pending,
      inactive,
      lowStock,
      outOfStock,
    };
  }, [products]);

  const serviceStats = useMemo(() => {
    const approved = services.filter((service) => service.approved).length;
    const inactive = services.filter((service) => service.is_active === false).length;

    return {
      total: services.length,
      approved,
      pending: services.filter((service) => !service.approved).length,
      inactive,
    };
  }, [services]);

  const activeCategories = categories.filter((category) => category.is_active).length;
  const inactiveCategories = categories.filter((category) => !category.is_active).length;

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "pets", label: "Pets" },
    { key: "merchandise", label: "Merchandise" },
    { key: "services", label: "Services" },
  ];

  const renderOverview = () => (
    <>
      <div className="mp-stats-grid">
        <StatCard
          label="Pet Listings"
          value={isUnavailable("pets") ? "—" : petStats.total}
          description={isUnavailable("pets") ? "Pet data unavailable" : `${petStats.adoption} adoption · ${petStats.sale} for sale`}
          icon={<PawPrint size={20} />}
          variant="teal"
        />
        <StatCard
          label="Merchandise"
          value={isUnavailable("products") ? "—" : productStats.total}
          description={isUnavailable("products") ? "Product data unavailable" : `${productStats.approved} approved products`}
          icon={<ShoppingBag size={20} />}
          variant="coral"
        />
        <StatCard
          label="Services Requiring Review"
          value={isUnavailable("services") ? "—" : serviceStats.pending}
          description={isUnavailable("services") ? "Service data unavailable" : "Pending services returned by admin endpoint"}
          icon={<Wrench size={20} />}
          variant="purple"
        />
        <StatCard
          label="Categories"
          value={isUnavailable("categories") ? "—" : categories.length}
          description={isUnavailable("categories") ? "Category data unavailable" : `${activeCategories} active · ${inactiveCategories} inactive`}
          icon={<Boxes size={20} />}
        />
      </div>

      <div className="mp-panels-grid">
        <section className="mp-panel">
          <SectionTitle
            title="Marketplace health"
            description="Listing approval and availability indicators"
          />
          <StatusRow label="Approved pet listings" value={isUnavailable("pets") ? "—" : petStats.approved} color="green" />
          <StatusRow label="Pet listings pending review" value={isUnavailable("pets") ? "—" : petStats.pending} color="coral" />
          <StatusRow label="Inactive pet listings" value={isUnavailable("pets") ? "—" : petStats.inactive} />
          <StatusRow label="Approved products" value={isUnavailable("products") ? "—" : productStats.approved} color="green" />
          <StatusRow label="Products pending review" value={isUnavailable("products") ? "—" : productStats.pending} color="coral" />
          <StatusRow label="Inactive products" value={isUnavailable("products") ? "—" : productStats.inactive} />
        </section>

        <section className="mp-panel">
          <SectionTitle
            title="Stock alerts"
            description={`Low stock means ${LOW_STOCK_THRESHOLD} units or fewer`}
          />
          {isUnavailable("products") ? (
            <div className="mp-data-error">Product stock data could not be loaded.</div>
          ) : (
            <div className="mp-alert-highlight">
              <AlertTriangle size={22} />
              <div>
                <strong>{productStats.lowStock.length} products</strong>
                <span>Low-stock items</span>
              </div>
            </div>
          )}
          <StatusRow label="Out of stock" value={isUnavailable("products") ? "—" : productStats.outOfStock.length} color="coral" />
          <StatusRow label="Inactive categories" value={isUnavailable("categories") ? "—" : inactiveCategories} />
        </section>
      </div>
    </>
  );

  const renderPets = () => (
    <>
      <div className="mp-stats-grid">
        <StatCard label="Total Pets" value={isUnavailable("pets") ? "—" : petStats.total} description={isUnavailable("pets") ? "Pet data unavailable" : "Listings returned by admin endpoint"} icon={<PawPrint size={20} />} variant="teal" />
        <StatCard label="Adoption" value={isUnavailable("pets") ? "—" : petStats.adoption} description="Pets listed for adoption" icon={<PawPrint size={20} />} />
        <StatCard label="For Sale" value={isUnavailable("pets") ? "—" : petStats.sale} description="Pets listed for sale" icon={<TrendingUp size={20} />} variant="coral" />
        <StatCard label="Pending Review" value={isUnavailable("pets") ? "—" : petStats.pending} description="Listings awaiting review" icon={<Activity size={20} />} variant="purple" />
      </div>
      <section className="mp-panel">
        <SectionTitle title="Pet listing status" description="Review and listing availability" />
        <StatusRow label="Approved listings" value={isUnavailable("pets") ? "—" : petStats.approved} color="green" />
        <StatusRow label="Inactive listings" value={isUnavailable("pets") ? "—" : petStats.inactive} />
      </section>
    </>
  );

  const renderMerchandise = () => (
    <>
      <div className="mp-stats-grid">
        <StatCard label="Total Products" value={isUnavailable("products") ? "—" : productStats.total} description={isUnavailable("products") ? "Product data unavailable" : "Products returned by API"} icon={<ShoppingBag size={20} />} variant="coral" />
        <StatCard label="Approved" value={isUnavailable("products") ? "—" : productStats.approved} description="Approved products" icon={<Activity size={20} />} variant="teal" />
        <StatCard label="Low Stock" value={isUnavailable("products") ? "—" : productStats.lowStock.length} description={`Stock of ${LOW_STOCK_THRESHOLD} or less`} icon={<AlertTriangle size={20} />} variant="purple" />
        <StatCard label="Out of Stock" value={isUnavailable("products") ? "—" : productStats.outOfStock.length} description="Products with zero stock" icon={<Boxes size={20} />} variant="coral" />
      </div>

      <section className="mp-panel">
        <SectionTitle title="Stock requiring attention" description="Products with limited or unavailable inventory" />
        {isUnavailable("products") ? (
          <div className="mp-data-error">Product stock data could not be loaded.</div>
        ) : productStats.lowStock.length === 0 ? (
          <div className="mp-empty">No low-stock products detected in the loaded data.</div>
        ) : (
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Stock</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {productStats.lowStock.map((product, index) => (
                  <tr key={product.id ?? `${product.name}-${index}`}>
                    <td>{product.name || "Unnamed product"}</td>
                    <td>{product.stock_quantity}</td>
                    <td>
                      <span className={`mp-stock-badge ${product.stock_quantity === 0 ? "mp-stock-empty" : "mp-stock-low"}`}>
                        {product.stock_quantity === 0 ? "Out of stock" : "Low stock"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );

  const renderServices = () => (
    <>
      <div className="mp-stats-grid">
        <StatCard label="Services Pending" value={isUnavailable("services") ? "—" : serviceStats.pending} description={isUnavailable("services") ? "Service data unavailable" : "Pending services returned by admin endpoint"} icon={<Wrench size={20} />} variant="purple" />
        <StatCard label="Approved Services" value={isUnavailable("services") ? "—" : serviceStats.approved} description="Approved records in current response" icon={<Activity size={20} />} variant="teal" />
        <StatCard label="Inactive Services" value={isUnavailable("services") ? "—" : serviceStats.inactive} description="Inactive records in current response" icon={<AlertTriangle size={20} />} variant="coral" />
      </div>
      <section className="mp-panel">
        <SectionTitle title="Service oversight" description="Service approval and availability" />
        <StatusRow label="Pending services" value={isUnavailable("services") ? "—" : serviceStats.pending} color="coral" />
        <StatusRow label="Approved services" value={isUnavailable("services") ? "—" : serviceStats.approved} color="green" />
        <StatusRow label="Inactive services" value={isUnavailable("services") ? "—" : serviceStats.inactive} />
        <div className="mp-note">
          The current admin service endpoint returns pending services only. Total platform services and approved services will be displayed when an all-services admin endpoint is available.
        </div>
      </section>
    </>
  );

  return (
    <main className="mp-page">
      <div className="mp-page-header">
        <div>
          <h1>Marketplace Performance</h1>
          <p>Monitor listing activity, product inventory, and marketplace health.</p>
        </div>
        <button className="mp-refresh-button" onClick={handleRefresh} disabled={loading}>
          <RefreshCw size={16} className={loading ? "mp-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="mp-tabs" role="tablist" aria-label="Marketplace performance views">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            className={activeTab === tab.key ? "mp-tab mp-tab-active" : "mp-tab"}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <div className="mp-error" role="alert">{error}</div>}

      {loading ? (
        <MarketplaceSkeleton tab={activeTab} />
      ) : (
        <div className="mp-content">
          {activeTab === "overview" && renderOverview()}
          {activeTab === "pets" && renderPets()}
          {activeTab === "merchandise" && renderMerchandise()}
          {activeTab === "services" && renderServices()}
        </div>
      )}
    </main>
  );
}