
import { apiRequest } from "./api";

export type PerformanceSort =
  | "top_selling"
  | "revenue"
  | "lowest_stock"
  | "name";

export interface PerformanceFilters {
  business?: string | number;
  date_from?: string;
  date_to?: string;
  low_stock?: boolean;
  low_stock_threshold?: number;
  page?: number;
  page_size?: number;
  search?: string;
  sort?: PerformanceSort;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface VendorPerformance {
  id: string | number;
  name: string;
  products_count: number;
  low_stock_count: number;
  orders_count: number;
  units_sold: number;
  revenue: string;
}

export interface ProductPerformance {
  id: number;
  business: string | number;
  business_name: string;
  category_name: string;
  name: string;
  price: string;
  stock_quantity: number;
  is_active: boolean;
  approved: boolean;
  units_sold: number;
  revenue: string;
  is_low_stock: boolean;
}

function buildQuery(filters: PerformanceFilters = {}): string {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });

  const query = params.toString();
  return query ? `?${query}` : "";
}

export async function getVendorPerformance(
  filters: PerformanceFilters = {},
): Promise<PaginatedResponse<VendorPerformance>> {
  return apiRequest<PaginatedResponse<VendorPerformance>>(
    `/products/admin/vendors/performance/${buildQuery(filters)}`,
  );
}

export async function getProductPerformance(
  filters: PerformanceFilters = {},
): Promise<PaginatedResponse<ProductPerformance>> {
  return apiRequest<PaginatedResponse<ProductPerformance>>(
    `/products/admin/merchandise/products/${buildQuery(filters)}`,
  );
}
