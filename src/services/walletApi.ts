import { apiRequest, type ApiRecord } from "./api";

export interface Paged<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface AdminWithdrawal {
  id: number;
  vendor: number;
  vendor_email: string;
  business: string;
  business_name: string;
  amount: string;
  currency: string;
  status: "REQUESTED" | "APPROVED" | "REJECTED" | "PAID";
  payout_kind: "MOBILE_MONEY" | "BANK";
  payout_provider: string;
  payout_account_name: string;
  masked_account: string;
  reviewed_by: number | null;
  reviewed_by_email: string | null;
  reviewed_at: string | null;
  rejection_reason: string;
  transfer_reference: string;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  account_number?: string;
}

export interface AdminRefundRequest {
  id: number;
  status: "REQUESTED" | "APPROVED" | "REJECTED" | "PROCESSED";
  amount: string;
  reason: string;
  gateway_reference: string;
  created_at: string;
  [key: string]: unknown;
}

export interface AdminPaymentTransaction extends ApiRecord {
  id: number;
  order: number;
  order_status: string;
  method: string;
  amount: string;
  currency: string;
  status: string;
  gateway_reference: string;
  gateway_transaction_id: string;
  confirmation_code: string;
  payment_channel: string;
  paid_at: string | null;
  created_at: string;
  customer_id: number;
  customer_email: string;
}

async function getAllWithdrawals(status?: AdminWithdrawal["status"]) {
  const pageSize = 100;
  const results: AdminWithdrawal[] = [];

  for (let page = 1; page <= 10000; page += 1) {
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
    if (status) params.set("status", status);
    const response = await apiRequest<Paged<AdminWithdrawal> | AdminWithdrawal[]>(
      `/admin/wallet/withdrawals/?${params.toString()}`,
    );
    if (Array.isArray(response)) {
      results.push(...response);
      break;
    }
    const pageData = response;
    results.push(...pageData.results);
    if (!pageData.next) break;
  }

  return results;
}

export const walletApi = {
  getWithdrawals(params: { page?: number; page_size?: number; status?: AdminWithdrawal["status"]; business?: string } = {}) {
    const query = new URLSearchParams();
    query.set("page", String(params.page ?? 1));
    query.set("page_size", String(params.page_size ?? 20));
    if (params.status) query.set("status", params.status);
    if (params.business) query.set("business", params.business);
    return apiRequest<Paged<AdminWithdrawal>>(`/admin/wallet/withdrawals/?${query.toString()}`);
  },
  getWithdrawal(id: number) {
    return apiRequest<AdminWithdrawal>(`/admin/wallet/withdrawals/${id}/`);
  },
  approveWithdrawal(id: number) {
    return apiRequest<AdminWithdrawal>(`/admin/wallet/withdrawals/${id}/approve/`, { method: "POST" });
  },
  rejectWithdrawal(id: number, reason: string) {
    return apiRequest<AdminWithdrawal>(`/admin/wallet/withdrawals/${id}/reject/`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },
  markWithdrawalPaid(id: number, transferReference: string) {
    return apiRequest<AdminWithdrawal>(`/admin/wallet/withdrawals/${id}/mark-paid/`, {
      method: "POST",
      body: JSON.stringify({ transfer_reference: transferReference }),
    });
  },
  getAllWithdrawals,
  getPayments(params: { page?: number; page_size?: number; search?: string; date_from?: string; date_to?: string; method?: string } = {}) {
    const query = new URLSearchParams();
    query.set("page", String(params.page ?? 1));
    query.set("page_size", String(params.page_size ?? 20));
    if (params.search) query.set("search", params.search);
    if (params.date_from) query.set("date_from", params.date_from);
    if (params.date_to) query.set("date_to", params.date_to);
    if (params.method) query.set("method", params.method);
    return apiRequest<Paged<AdminPaymentTransaction>>(`/payments/admin/?${query.toString()}`);
  },
  getRefundRequests(status?: AdminRefundRequest["status"]) {
    const query = new URLSearchParams();
    if (status) query.set("status", status);
    return apiRequest<Paged<AdminRefundRequest> | AdminRefundRequest[]>(`/orders/admin/refund-requests/?${query.toString()}`);
  },
};
