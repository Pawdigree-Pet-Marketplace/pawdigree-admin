import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SupportPage from "../pages/admin/SupportPage";
import {
  supportApi,
  type SupportMessage,
  type SupportRequest,
} from "../services/supportApi";

vi.mock("../services/supportApi", () => ({
  supportApi: {
    getRequests: vi.fn(),
    getRequest: vi.fn(),
    getMessages: vi.fn(),
    sendMessage: vi.fn(),
  },
}));

const request: SupportRequest = {
  request_id: "2b6f2e25-342b-461e-908d-3d3cc8de5cc1",
  ticket_reference: "SUP-100",
  requester_type: "CUSTOMER",
  category: "ACCOUNT_PROFILE",
  subject: "Unable to update profile",
  description:
    "I have reset my password twice, but when I submit the profile form the save button keeps spinning and all of my changes are lost.",
  status: "OPEN",
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
  resolved_at: null,
  closed_at: null,
};

const firstMessage: SupportMessage = {
  message_id: "message-1",
  sender_type: "CUSTOMER",
  body: "I still need help with this.",
  created_at: "2026-12-01T10:15:00Z",
};

const secondRequest: SupportRequest = {
  ...request,
  request_id: "8a644c51-6cd1-4e16-a1f6-f1cff0fd9c40",
  ticket_reference: "SUP-101",
  requester_type: "VENDOR",
  subject: "Payout has not arrived",
  description:
    "My approved payout has not arrived in my account. The transfer reference from my bank is ABC-123.",
};

const secondMessage: SupportMessage = {
  message_id: "message-2",
  sender_type: "VENDOR",
  body: "I checked with my bank this morning and they still cannot find the transfer.",
  created_at: "2026-12-01T10:25:00Z",
};

const supportReply: SupportMessage = {
  message_id: "message-support-1",
  sender_type: "SUPPORT",
  body: "Our team is checking this for you.",
  created_at: "2026-12-01T10:30:00Z",
};

const requestPage = {
  count: 2,
  next: null,
  previous: null,
  results: [request, secondRequest],
};

const messagePage = (results: SupportMessage[], next: string | null = null) => ({
  count: results.length,
  next,
  previous: null,
  results,
});

describe("SupportPage", () => {
  beforeEach(() => {
    vi.mocked(supportApi.getRequests).mockReset().mockResolvedValue(requestPage);
    vi.mocked(supportApi.getRequest).mockReset().mockResolvedValue(request);
    vi.mocked(supportApi.getMessages)
      .mockReset()
      .mockResolvedValue(messagePage([firstMessage]));
    vi.mocked(supportApi.sendMessage).mockReset();
  });

  it("uses the documented unassigned filter and does not send a generic assigned value", async () => {
    const user = userEvent.setup();
    render(<SupportPage />);

    const row = await screen.findByRole("row", { name: /SUP-100/ });
    expect(within(row).getByRole("button", { name: "View Details" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Assigned requests" })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Assignment"), "unassigned");
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    await waitFor(() => {
      expect(supportApi.getRequests).toHaveBeenLastCalledWith(
        expect.objectContaining({ assigned_to: "unassigned" }),
      );
    });
  });

  it("opens the selected table row and loads its full details and conversation", async () => {
    const user = userEvent.setup();
    vi.mocked(supportApi.getRequest).mockResolvedValueOnce(secondRequest);
    vi.mocked(supportApi.getMessages).mockResolvedValueOnce(
      messagePage([secondMessage]),
    );
    render(<SupportPage />);

    const row = await screen.findByRole("row", { name: /SUP-101/ });
    await user.click(within(row).getByRole("button", { name: "View Details" }));

    const dialog = await screen.findByRole("dialog", { name: "Ticket SUP-101" });
    expect(within(dialog).getByText(secondRequest.description)).toBeInTheDocument();
    expect(within(dialog).getByText(secondMessage.body)).toBeInTheDocument();
    expect(
      within(within(dialog).getByRole("list")).getByText("Vendor"),
    ).toBeInTheDocument();
    expect(supportApi.getRequest).toHaveBeenCalledWith(secondRequest.request_id);
    expect(supportApi.getMessages).toHaveBeenCalledWith(secondRequest.request_id, 1, 20);
  });

  it.each([
    { selected: request, message: firstMessage, label: "Customer" },
    { selected: secondRequest, message: secondMessage, label: "Vendor" },
  ])("labels requester messages as $label", async ({ selected, message, label }) => {
    const user = userEvent.setup();
    vi.mocked(supportApi.getRequest).mockResolvedValue(selected);
    vi.mocked(supportApi.getMessages).mockResolvedValue(
      messagePage([message]),
    );
    render(<SupportPage />);

    const row = await screen.findByRole("row", {
      name: new RegExp(selected.ticket_reference),
    });
    await user.click(within(row).getByRole("button", { name: "View Details" }));

    const dialog = await screen.findByRole("dialog");
    const conversation = within(dialog).getByRole("list");
    expect(within(conversation).getByText(label)).toBeInTheDocument();
  });

  it("sends a reply, displays it, and refreshes the ticket and conversation", async () => {
    const user = userEvent.setup();
    vi.mocked(supportApi.sendMessage).mockResolvedValue(supportReply);
    vi.mocked(supportApi.getRequest)
      .mockResolvedValueOnce(request)
      .mockResolvedValueOnce({ ...request, status: "IN_PROGRESS" });
    render(<SupportPage />);

    const row = await screen.findByRole("row", { name: /SUP-100/ });
    await user.click(within(row).getByRole("button", { name: "View Details" }));
    const dialog = await screen.findByRole("dialog", { name: "Ticket SUP-100" });
    const reply = within(dialog).getByRole("textbox", { name: "Your reply" });
    await user.type(reply, "  Our team is checking this for you.  ");
    await user.click(within(dialog).getByRole("button", { name: "Send reply" }));

    expect(await within(dialog).findByText(supportReply.body)).toBeInTheDocument();
    expect(supportApi.sendMessage).toHaveBeenCalledWith(
      request.request_id,
      supportReply.body,
    );
    expect(supportApi.getRequest).toHaveBeenCalledTimes(2);
    expect(supportApi.getMessages).toHaveBeenCalledTimes(2);
    expect(within(dialog).getByText("In Progress")).toBeInTheDocument();
    expect(
      within(dialog).getByText("Reply sent. Ticket details and conversation refreshed."),
    ).toBeInTheDocument();
    expect(reply).toHaveValue("");

    const conversation = within(dialog).getByRole("list");
    const renderedMessages = within(conversation).getAllByRole("listitem");
    expect(within(renderedMessages[0]).getByText("Customer")).toBeInTheDocument();
    expect(within(renderedMessages[1]).getByText("Support/Admin")).toBeInTheDocument();
    expect(renderedMessages[1].querySelector("time")).toHaveAttribute(
      "datetime",
      supportReply.created_at,
    );
  });

  it("does not submit whitespace-only or oversized messages", async () => {
    const user = userEvent.setup();
    render(<SupportPage />);
    const row = await screen.findByRole("row", { name: /SUP-100/ });
    await user.click(within(row).getByRole("button", { name: "View Details" }));
    const dialog = await screen.findByRole("dialog");
    const reply = within(dialog).getByRole("textbox", { name: "Your reply" });
    const sendButton = within(dialog).getByRole("button", { name: "Send reply" });

    await user.type(reply, "   ");
    expect(sendButton).toBeDisabled();
    expect(supportApi.sendMessage).not.toHaveBeenCalled();

    fireEvent.change(reply, { target: { value: "x".repeat(2001) } });
    expect(sendButton).toBeDisabled();
    expect(supportApi.sendMessage).not.toHaveBeenCalled();
  });

  it("prevents duplicate submissions while a reply is pending", async () => {
    const user = userEvent.setup();
    let resolveSend!: (message: SupportMessage) => void;
    vi.mocked(supportApi.sendMessage).mockReturnValue(
      new Promise((resolve) => {
        resolveSend = resolve;
      }),
    );
    render(<SupportPage />);
    const row = await screen.findByRole("row", { name: /SUP-100/ });
    await user.click(within(row).getByRole("button", { name: "View Details" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByRole("textbox", { name: "Your reply" }),
      "A reply",
    );
    const sendButton = within(dialog).getByRole("button", { name: "Send reply" });

    await user.click(sendButton);
    expect(sendButton).toBeDisabled();
    await user.click(sendButton);
    expect(supportApi.sendMessage).toHaveBeenCalledTimes(1);

    resolveSend(supportReply);
    expect(await within(dialog).findByText(supportReply.body)).toBeInTheDocument();
  });

  it("shows API validation errors and keeps the unsent reply", async () => {
    const user = userEvent.setup();
    vi.mocked(supportApi.sendMessage).mockRejectedValue(
      new Error("body: Message must be 2000 characters or fewer."),
    );
    render(<SupportPage />);
    const row = await screen.findByRole("row", { name: /SUP-100/ });
    await user.click(within(row).getByRole("button", { name: "View Details" }));
    const dialog = await screen.findByRole("dialog");
    const reply = within(dialog).getByRole("textbox", { name: "Your reply" });
    await user.type(reply, "Please help.");
    await user.click(within(dialog).getByRole("button", { name: "Send reply" }));

    expect(
      await within(dialog).findByRole("alert"),
    ).toHaveTextContent("body: Message must be 2000 characters or fewer.");
    expect(reply).toHaveValue("Please help.");
    expect(supportApi.getRequest).toHaveBeenCalledTimes(1);
    expect(supportApi.getMessages).toHaveBeenCalledTimes(1);
  });

  it("does not allow replies to closed tickets", async () => {
    const user = userEvent.setup();
    vi.mocked(supportApi.getRequest).mockResolvedValue({
      ...request,
      status: "CLOSED",
    });
    render(<SupportPage />);
    const row = await screen.findByRole("row", { name: /SUP-100/ });
    await user.click(within(row).getByRole("button", { name: "View Details" }));
    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByText(
        "This ticket is closed and cannot accept replies.",
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("textbox", { name: "Your reply" }),
    ).not.toBeInTheDocument();
    expect(supportApi.sendMessage).not.toHaveBeenCalled();
  });

  it("loads older conversation messages and retries failed ticket details", async () => {
    const user = userEvent.setup();
    const olderMessage: SupportMessage = {
      message_id: "message-2",
      sender_type: "SUPPORT",
      body: "Please try signing in again.",
      created_at: "2026-12-01T10:20:00Z",
    };
    vi.mocked(supportApi.getMessages)
      .mockResolvedValueOnce(messagePage([firstMessage], "/messages/?page=2"))
      .mockResolvedValueOnce(messagePage([firstMessage], "/messages/?page=2"))
      .mockResolvedValueOnce(messagePage([olderMessage]));
    vi.mocked(supportApi.getRequest)
      .mockRejectedValueOnce(new Error("Ticket details unavailable"))
      .mockResolvedValueOnce(request);

    render(<SupportPage />);
    const row = await screen.findByRole("row", { name: /SUP-100/ });
    await user.click(within(row).getByRole("button", { name: "View Details" }));

    const dialog = await screen.findByRole("dialog", { name: "Ticket 2b6f2e25-342b-461e-908d-3d3cc8de5cc1" });
    expect(await within(dialog).findByText("Ticket details unavailable")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Retry" }));
    expect(await within(dialog).findByText(request.description)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Load more messages" }));
    expect(await within(dialog).findByText(olderMessage.body)).toBeInTheDocument();
    expect(supportApi.getMessages).toHaveBeenLastCalledWith(request.request_id, 2, 20);
  });
});
