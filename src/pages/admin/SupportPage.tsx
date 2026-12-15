
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  RefreshCw,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  MessageCircle,
  Send,
} from "lucide-react";
import { ApiError } from "../../services/api";
import { AdminPageHeader } from "../../components/common/AdminPageHeader";
import { AdminTable } from "../../components/common/AdminTable";
import { Button } from "../../components/common/Button";
import { Modal } from "../../components/common/Modal";
import {
  supportApi,
  type SupportMessage,
  type SupportRequest,
  type SupportRequestFilters,
  type SupportRequesterType,
  type SupportStatus,
  type SupportCategory,
} from "../../services/supportApi";
import "./SupportPage.css";

const PAGE_SIZE = 20;
const MAX_REPLY_LENGTH = 2000;

interface Filters {
  requester_type: string;
  status: string;
  category: string;
  assigned_to: string;
  search: string;
}

const initialFilters: Filters = {
  requester_type: "",
  status: "",
  category: "",
  assigned_to: "",
  search: "",
};

const STATUSES: SupportStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
];

const CATEGORIES: SupportCategory[] = [
  "ACCOUNT_PROFILE",
  "PET_ADOPTION",
  "PET_SALES",
  "ACCOUNT_VERIFICATION",
  "PET_LISTINGS",
  "MERCHANDISE_ORDERS",
  "PAYMENTS_REFUNDS",
  "PAYMENTS_EARNINGS",
  "SERVICE_BOOKINGS",
  "SERVICES_AVAILABILITY",
  "GENERAL_ENQUIRIES",
  "TECHNICAL_ISSUES",
  "OTHER",
];

function getErrorMessage(
  error: unknown,
  fallback = "Something went wrong while loading support requests.",
): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

function formatLabel(value: string): string {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sortMessages(messages: SupportMessage[]): SupportMessage[] {
  return [...messages].sort((left, right) => {
    const timeDifference =
      new Date(left.created_at).getTime() - new Date(right.created_at).getTime();
    return timeDifference || left.message_id.localeCompare(right.message_id);
  });
}

function mergeMessages(
  current: SupportMessage[],
  incoming: SupportMessage[],
): SupportMessage[] {
  const messagesById = new Map(
    current.map((message) => [message.message_id, message]),
  );
  incoming.forEach((message) => messagesById.set(message.message_id, message));
  return sortMessages([...messagesById.values()]);
}

function messageSenderLabel(senderType: SupportMessage["sender_type"]): string {
  switch (senderType) {
    case "CUSTOMER":
      return "Customer";
    case "VENDOR":
      return "Vendor";
    case "SUPPORT":
      return "Support/Admin";
  }
}

export default function SupportPage() {
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [appliedFilters, setAppliedFilters] =
    useState<Filters>(initialFilters);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<SupportRequest | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [messagePage, setMessagePage] = useState(1);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketRefreshing, setTicketRefreshing] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [ticketError, setTicketError] = useState("");
  const [messagesError, setMessagesError] = useState("");
  const [ticketSuccess, setTicketSuccess] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replySending, setReplySending] = useState(false);
  const activeTicketId = useRef<string | null>(null);
  const replySubmitting = useRef(false);

  const fetchRequests = useCallback(
    (currentPage: number, currentFilters: Filters) => {
      const query: SupportRequestFilters = {
        page: currentPage,
        page_size: PAGE_SIZE,
      };

      if (currentFilters.requester_type) {
        query.requester_type =
          currentFilters.requester_type as SupportRequesterType;
      }

      if (currentFilters.status) {
        query.status = currentFilters.status as SupportStatus;
      }

      if (currentFilters.category) {
        query.category = currentFilters.category as SupportCategory;
      }

      if (currentFilters.assigned_to) {
        query.assigned_to = currentFilters.assigned_to;
      }

      if (currentFilters.search.trim()) {
        query.search = currentFilters.search.trim();
      }

      return supportApi.getRequests(query);
    },
    [],
  );

  const loadTicket = async (
    requestId: string,
    isRefresh = false,
  ): Promise<boolean> => {
    setTicketError("");
    setMessagesError("");
    setTicketSuccess("");
    if (isRefresh) {
      setTicketRefreshing(true);
      if (!selectedRequest) setTicketLoading(true);
      if (messages.length === 0) setMessagesLoading(true);
    } else {
      setTicketLoading(true);
      setMessagesLoading(true);
    }

    const [ticketResult, messagesResult] = await Promise.allSettled([
      supportApi.getRequest(requestId),
      supportApi.getMessages(requestId, 1, PAGE_SIZE),
    ]);

    if (activeTicketId.current !== requestId) return false;

    if (ticketResult.status === "fulfilled") {
      setSelectedRequest(ticketResult.value);
    } else {
      setTicketError(
        getErrorMessage(ticketResult.reason, "Could not load ticket details."),
      );
    }

    if (messagesResult.status === "fulfilled") {
      setMessages(sortMessages(messagesResult.value.results));
      setMessagePage(1);
      setHasMoreMessages(Boolean(messagesResult.value.next));
    } else {
      setMessagesError(
        getErrorMessage(messagesResult.reason, "Could not load ticket messages."),
      );
    }

    if (isRefresh && ticketResult.status === "fulfilled" && messagesResult.status === "fulfilled") {
      setTicketSuccess("Ticket details and conversation refreshed.");
    }

    setTicketLoading(false);
    setMessagesLoading(false);
    setTicketRefreshing(false);
    return (
      ticketResult.status === "fulfilled" &&
      messagesResult.status === "fulfilled"
    );
  };

  const openTicket = (requestId: string) => {
    activeTicketId.current = requestId;
    setSelectedRequestId(requestId);
    setSelectedRequest(null);
    setMessages([]);
    setMessagePage(1);
    setHasMoreMessages(false);
    setReplyBody("");
    setReplyError("");
    void loadTicket(requestId);
  };

  const closeTicket = () => {
    activeTicketId.current = null;
    setSelectedRequestId(null);
    setSelectedRequest(null);
    setMessages([]);
    setTicketError("");
    setMessagesError("");
    setTicketSuccess("");
    setReplyBody("");
    setReplyError("");
  };

  const loadMoreMessages = async () => {
    if (!selectedRequestId || !hasMoreMessages || messagesLoading) return;

    const requestId = selectedRequestId;
    const nextPage = messagePage + 1;
    setMessagesLoading(true);
    setMessagesError("");

    try {
      const response = await supportApi.getMessages(requestId, nextPage, PAGE_SIZE);
      if (activeTicketId.current !== requestId) return;

      setMessages((current) => mergeMessages(current, response.results));
      setMessagePage(nextPage);
      setHasMoreMessages(Boolean(response.next));
    } catch (cause) {
      if (activeTicketId.current === requestId) {
        setMessagesError(
          getErrorMessage(cause, "Could not load more ticket messages."),
        );
      }
    } finally {
      if (activeTicketId.current === requestId) setMessagesLoading(false);
    }
  };

  const handleSendReply = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const requestId = selectedRequestId;
    const body = replyBody.trim();

    if (
      !requestId ||
      !selectedRequest ||
      selectedRequest.status === "CLOSED" ||
      !body ||
      body.length > MAX_REPLY_LENGTH ||
      replySubmitting.current
    ) {
      return;
    }

    replySubmitting.current = true;
    setReplySending(true);
    setReplyError("");
    setTicketSuccess("");

    try {
      const sentMessage = await supportApi.sendMessage(requestId, body);
      if (activeTicketId.current !== requestId) return;

      setReplyBody("");
      const refreshed = await loadTicket(requestId, true);
      if (activeTicketId.current !== requestId) return;

      setMessages((current) => mergeMessages(current, [sentMessage]));
      setTicketSuccess(
        refreshed
          ? "Reply sent. Ticket details and conversation refreshed."
          : "Reply sent, but some ticket information could not be refreshed.",
      );
    } catch (cause) {
      if (activeTicketId.current === requestId) {
        setReplyError(
          getErrorMessage(cause, "Could not send your reply. Please try again."),
        );
      }
    } finally {
      replySubmitting.current = false;
      setReplySending(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    fetchRequests(page, appliedFilters)
      .then((response) => {
        if (cancelled) return;

        setRequests(response.results ?? []);
        setTotalCount(response.count ?? 0);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(getErrorMessage(err));
        setRequests([]);
        setTotalCount(0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchRequests, page, appliedFilters]);

  const handleFilterChange = (
    field: keyof Filters,
    value: string,
  ) => {
    setFilters((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleApplyFilters = () => {
    setPage(1);
    setError("");
    setAppliedFilters({ ...filters });
  };

  const handleClearFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setPage(1);
    setError("");
  };

  const handleRequesterChange = (value: string) => {
    const nextFilters = {
      ...filters,
      requester_type: value,
    };

    setFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setPage(1);
  };

  const handleRefresh = () => {
    setRefreshing(true);

    fetchRequests(page, appliedFilters)
      .then((response) => {
        setRequests(response.results ?? []);
        setTotalCount(response.count ?? 0);
        setError("");
      })
      .catch((err: unknown) => {
        setError(getErrorMessage(err));
      })
      .finally(() => {
        setRefreshing(false);
      });
  };

  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE),
  );

  const hasFilters = Object.values(filters).some(
    (value) => value.trim() !== "",
  );

  return (
    <div className="support-page">
      <AdminPageHeader
        title="Support"
        description="Manage customer and vendor support requests from one central queue."
        actions={
          <Button
            variant="secondary"
            onClick={handleRefresh}
            disabled={loading || refreshing}
          >
            <RefreshCw
              size={17}
              className={refreshing ? "support-spin" : ""}
            />
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        }
      />

      <section className="support-overview">
        <div className="support-overview-icon">
          <MessageCircle size={25} />
        </div>
        <div>
          <h2>Support Requests</h2>
          <p>
            {loading
              ? "Loading requests..."
              : `${totalCount.toLocaleString()} request${totalCount === 1 ? "" : "s"} found`}
          </p>
        </div>
      </section>

      <section className="support-request-tabs" aria-label="Filter by requester">
        <button
          type="button"
          className={!filters.requester_type ? "active" : ""}
          onClick={() => handleRequesterChange("")}
        >
          All Requests
        </button>
        <button
          type="button"
          className={filters.requester_type === "CUSTOMER" ? "active" : ""}
          onClick={() => handleRequesterChange("CUSTOMER")}
        >
          Customer Requests
        </button>
        <button
          type="button"
          className={filters.requester_type === "VENDOR" ? "active" : ""}
          onClick={() => handleRequesterChange("VENDOR")}
        >
          Vendor Requests
        </button>
      </section>

      <section className="support-filters">
        <div className="support-filter-heading">
          <Filter size={18} />
          <h2>Filter requests</h2>
        </div>

        <div className="support-filter-grid">
          <div className="support-filter-field">
            <label htmlFor="support-status">Status</label>
            <select
              id="support-status"
              value={filters.status}
              onChange={(event) =>
                handleFilterChange("status", event.target.value)
              }
            >
              <option value="">All statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatLabel(status)}
                </option>
              ))}
            </select>
          </div>

          <div className="support-filter-field">
            <label htmlFor="support-category">Category</label>
            <select
              id="support-category"
              value={filters.category}
              onChange={(event) =>
                handleFilterChange("category", event.target.value)
              }
            >
              <option value="">All categories</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {formatLabel(category)}
                </option>
              ))}
            </select>
          </div>

          <div className="support-filter-field">
            <label htmlFor="support-assigned">Assignment</label>
            <select
              id="support-assigned"
              value={
                filters.assigned_to
              }
              onChange={(event) =>
                handleFilterChange("assigned_to", event.target.value)
              }
            >
              <option value="">All requests</option>
              <option value="unassigned">Unassigned</option>
            </select>
          </div>

          <div className="support-filter-field">
            <label htmlFor="support-search">Search requests</label>
            <input
              id="support-search"
              type="search"
              placeholder="Ticket reference, subject or requester..."
              value={filters.search}
              onChange={(event) =>
                handleFilterChange("search", event.target.value)
              }
            />
          </div>
        </div>

        <div className="support-filter-actions">
          <button
            type="button"
            className="support-apply-button"
            onClick={handleApplyFilters}
          >
            <Search size={16} />
            Apply Filters
          </button>

          <button
            type="button"
            className="support-clear-button"
            onClick={handleClearFilters}
            disabled={!hasFilters}
          >
            <X size={16} />
            Clear Filters
          </button>
        </div>
      </section>

      <section className="support-table-card">
        <div className="support-table-header">
          <div>
            <h2>Support Queue</h2>
            <p>
              {loading
                ? "Loading support requests..."
                : `${totalCount.toLocaleString()} total request${totalCount === 1 ? "" : "s"}`}
            </p>
          </div>
        </div>

        {error && (
          <div className="support-error">
            <div>
              <strong>Unable to load support requests</strong>
              <p>{error}</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
            >
              Try Again
            </button>
          </div>
        )}

        <AdminTable
          label="Customer and vendor support requests"
          minWidth={1050}
          className="support-table"
        >
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Requester</th>
              <th>Subject</th>
              <th>Category</th>
              <th>Status</th>
              <th>Created</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="support-table-message">
                  Loading support requests...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={6} className="support-table-message">
                  Requests could not be loaded.
                </td>
              </tr>
            ) : requests.length === 0 ? (
              <tr>
                <td colSpan={6} className="support-table-message">
                  No support requests found.
                </td>
              </tr>
            ) : (
              requests.map((request) => (
                <tr key={request.request_id}>
                  <td className="support-ticket-cell">
                    <strong>{request.ticket_reference}</strong>
                    <button
                      type="button"
                      className="support-ticket-link"
                      onClick={() => openTicket(request.request_id)}
                    >
                      View Details
                    </button>
                  </td>
                  <td>
                    <span
                      className={`support-requester-badge ${request.requester_type.toLowerCase()}`}
                    >
                      {formatLabel(request.requester_type)}
                    </span>
                  </td>
                  <td className="support-subject-cell">
                    {request.subject}
                  </td>
                  <td>{formatLabel(request.category)}</td>
                  <td>
                    <span
                      className={`support-status-badge ${request.status.toLowerCase()}`}
                    >
                      {formatLabel(request.status)}
                    </span>
                  </td>
                  <td className="support-date-cell">
                    {formatDate(request.created_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </AdminTable>

        <div className="support-pagination">
          <p>
            Page {page} of {totalPages}
          </p>

          <div className="support-pagination-buttons">
            <button
              type="button"
              onClick={() =>
                setPage((previous) => Math.max(1, previous - 1))
              }
              disabled={loading || page <= 1}
            >
              <ChevronLeft size={17} />
              Previous
            </button>

            <button
              type="button"
              onClick={() =>
                setPage((previous) =>
                  Math.min(totalPages, previous + 1),
                )
              }
              disabled={
                loading ||
                page >= totalPages ||
                requests.length === 0
              }
            >
              Next
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>

      {selectedRequestId && (
        <Modal
          open={Boolean(selectedRequestId)}
          title={`Ticket ${selectedRequest?.ticket_reference ?? selectedRequestId}`}
          onClose={closeTicket}
          closeOnBackdrop
          footer={
            <Button variant="secondary" onClick={closeTicket}>
              Close
            </Button>
          }
        >
          <div className="support-ticket-detail">
            {ticketError && (
              <div className="support-error" role="alert">
                <div>
                  <strong>Unable to load ticket details</strong>
                  <p>{ticketError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadTicket(selectedRequestId, true)}
                  disabled={ticketRefreshing}
                >
                  Retry
                </button>
              </div>
            )}

            {ticketLoading && !selectedRequest ? (
              <p className="support-detail-state" role="status">
                Loading ticket details...
              </p>
            ) : selectedRequest ? (
              <>
                <div className="support-ticket-detail-toolbar">
                  <span className="support-status-badge">
                    {formatLabel(selectedRequest.status)}
                  </span>
                  <Button
                    variant="secondary"
                    onClick={() => void loadTicket(selectedRequestId, true)}
                    disabled={ticketRefreshing}
                  >
                    <RefreshCw
                      size={16}
                      className={ticketRefreshing ? "support-spin" : ""}
                    />
                    {ticketRefreshing ? "Refreshing..." : "Refresh ticket"}
                  </Button>
                </div>

                <dl className="support-ticket-fields">
                  <div>
                    <dt>Requester</dt>
                    <dd>{formatLabel(selectedRequest.requester_type)}</dd>
                  </div>
                  <div>
                    <dt>Category</dt>
                    <dd>{formatLabel(selectedRequest.category)}</dd>
                  </div>
                  <div>
                    <dt>Created</dt>
                    <dd>{formatDate(selectedRequest.created_at)}</dd>
                  </div>
                  <div>
                    <dt>Updated</dt>
                    <dd>{formatDate(selectedRequest.updated_at)}</dd>
                  </div>
                </dl>

                <section className="support-ticket-description">
                  <h3>{selectedRequest.subject}</h3>
                  <p>{selectedRequest.description}</p>
                </section>

                <section className="support-conversation" aria-label="Ticket conversation">
                  <h3>Conversation</h3>
                  {messagesError && (
                    <div className="support-error" role="alert">
                      <div>
                        <strong>Unable to load messages</strong>
                        <p>{messagesError}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadTicket(selectedRequestId, true)}
                        disabled={ticketRefreshing}
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {messagesLoading && messages.length === 0 ? (
                    <p className="support-detail-state" role="status">
                      Loading conversation...
                    </p>
                  ) : messages.length === 0 ? (
                    <p className="support-detail-state">
                      No messages in this conversation.
                    </p>
                  ) : (
                    <ol className="support-message-list" aria-live="polite">
                      {messages.map((message) => (
                        <li
                          key={message.message_id}
                          className={`support-message-${message.sender_type.toLowerCase()}`}
                        >
                          <div className="support-message-meta">
                            <strong>
                              {messageSenderLabel(message.sender_type)}
                            </strong>
                            <time dateTime={message.created_at}>
                              {formatDate(message.created_at)}
                            </time>
                          </div>
                          <p>{message.body}</p>
                        </li>
                      ))}
                    </ol>
                  )}

                  {hasMoreMessages && (
                    <button
                      type="button"
                      className="support-load-more"
                      onClick={() => void loadMoreMessages()}
                      disabled={messagesLoading}
                    >
                      {messagesLoading ? "Loading..." : "Load more messages"}
                    </button>
                  )}

                  {selectedRequest.status === "CLOSED" ? (
                    <p className="support-closed-note" role="status">
                      This ticket is closed and cannot accept replies.
                    </p>
                  ) : (
                    <form
                      className="support-reply-form"
                      onSubmit={handleSendReply}
                    >
                      <label htmlFor="support-reply-body">Your reply</label>
                      <textarea
                        id="support-reply-body"
                        value={replyBody}
                        onChange={(event) => {
                          setReplyBody(event.target.value);
                          setReplyError("");
                        }}
                        maxLength={MAX_REPLY_LENGTH}
                        rows={4}
                        disabled={replySending}
                        aria-describedby="support-reply-count"
                        placeholder="Write a reply to the requester..."
                      />
                      <div className="support-reply-footer">
                        <span
                          id="support-reply-count"
                          className="support-reply-count"
                          aria-live="polite"
                        >
                          {replyBody.length}/{MAX_REPLY_LENGTH} characters
                        </span>
                        <button
                          type="submit"
                          className="support-send-button"
                          disabled={
                            replySending ||
                            !replyBody.trim() ||
                            replyBody.trim().length > MAX_REPLY_LENGTH
                          }
                        >
                          <Send size={15} />
                          {replySending ? "Sending..." : "Send reply"}
                        </button>
                      </div>
                      {replyError && (
                        <p className="support-reply-error" role="alert">
                          {replyError}
                        </p>
                      )}
                    </form>
                  )}
                </section>

                {ticketSuccess && (
                  <p className="support-detail-success" role="status">
                    {ticketSuccess}
                  </p>
                )}
              </>
            ) : null}
          </div>
        </Modal>
      )}
    </div>
  );
}
