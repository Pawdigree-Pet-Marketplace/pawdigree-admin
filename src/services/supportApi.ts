
import { apiRequest } from "./api";

export type SupportRequesterType = "CUSTOMER" | "VENDOR";

export type SupportStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "CLOSED";

export type SupportCategory =
  | "ACCOUNT_PROFILE"
  | "PET_ADOPTION"
  | "PET_SALES"
  | "MERCHANDISE_ORDERS"
  | "PAYMENTS_REFUNDS"
  | "SERVICE_BOOKINGS"
  | "GENERAL_ENQUIRIES"
  | "TECHNICAL_ISSUES"
  | "OTHER"
  | "ACCOUNT_VERIFICATION"
  | "PET_LISTINGS"
  | "PAYMENTS_EARNINGS"
  | "SERVICES_AVAILABILITY";

export interface SupportRequest {
  request_id: string;
  ticket_reference: string;
  requester_type: SupportRequesterType;
  category: SupportCategory;
  subject: string;
  description: string;
  status: SupportStatus;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  closed_at: string | null;
}

export interface SupportMessage {
  message_id: string;
  sender_type: "CUSTOMER" | "VENDOR" | "SUPPORT";
  body: string;
  created_at: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface SupportRequestFilters {
  requester_type?: SupportRequesterType;
  status?: SupportStatus;
  category?: SupportCategory;
  assigned_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

const ADMIN_SUPPORT_PATH = "/admin/support/requests/";

function buildQueryString(
  filters: SupportRequestFilters
): string {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });

  const query = params.toString();
  return query ? `?${query}` : "";
}

export const supportApi = {
  getRequests(
    filters: SupportRequestFilters = {}
  ): Promise<PaginatedResponse<SupportRequest>> {
    return apiRequest<PaginatedResponse<SupportRequest>>(
      `${ADMIN_SUPPORT_PATH}${buildQueryString(filters)}`
    );
  },

  getRequest(
    requestId: string
  ): Promise<SupportRequest> {
    return apiRequest<SupportRequest>(
      `${ADMIN_SUPPORT_PATH}${encodeURIComponent(requestId)}/`
    );
  },

  getMessages(
    requestId: string,
    page = 1,
    pageSize = 20,
  ): Promise<PaginatedResponse<SupportMessage>> {
    return apiRequest<PaginatedResponse<SupportMessage>>(
      `${ADMIN_SUPPORT_PATH}${encodeURIComponent(requestId)}/messages/${buildQueryString({
        page,
        page_size: pageSize,
      })}`
    );
  },

  sendMessage(
    requestId: string,
    body: string,
  ): Promise<SupportMessage> {
    return apiRequest<SupportMessage>(
      `${ADMIN_SUPPORT_PATH}${encodeURIComponent(requestId)}/messages/`,
      {
        method: "POST",
        body: JSON.stringify({ body }),
      },
    );
  },
};
