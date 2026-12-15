import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "../services/api";
import { supportApi } from "../services/supportApi";

vi.mock("../services/api", () => ({
  apiRequest: vi.fn(),
}));

describe("supportApi.sendMessage", () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it("posts only the body to the admin ticket messages endpoint", async () => {
    const requestId = "2b6f2e25-342b-461e-908d-3d3cc8de5cc1";

    await supportApi.sendMessage(requestId, "A reply for the requester");

    expect(apiRequest).toHaveBeenCalledWith(
      `/admin/support/requests/${requestId}/messages/`,
      {
        method: "POST",
        body: JSON.stringify({ body: "A reply for the requester" }),
      },
    );
  });
});
