import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiDownload, apiFetchBlob } from "../services/api";

const originalCreateObjectUrl = Object.getOwnPropertyDescriptor(
  URL,
  "createObjectURL",
);
const originalRevokeObjectUrl = Object.getOwnPropertyDescriptor(
  URL,
  "revokeObjectURL",
);
const createObjectUrl = vi.fn<(blob: Blob) => string>(
  () => "blob:downloaded-document",
);
const revokeObjectUrl = vi.fn();
let downloadedFilename = "";

function jwt(tokenType: "access" | "refresh", marker: string) {
  const payload = btoa(JSON.stringify({ token_type: tokenType, marker }))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `header.${payload}.signature`;
}

describe("authenticated document API helpers", () => {
  let anchorClick: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn());
    createObjectUrl.mockClear();
    revokeObjectUrl.mockClear();
    downloadedFilename = "";
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: createObjectUrl,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: revokeObjectUrl,
    });
    anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloadedFilename = this.download;
      });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
    if (originalCreateObjectUrl) {
      Object.defineProperty(URL, "createObjectURL", originalCreateObjectUrl);
    } else {
      Reflect.deleteProperty(URL, "createObjectURL");
    }
    if (originalRevokeObjectUrl) {
      Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectUrl);
    } else {
      Reflect.deleteProperty(URL, "revokeObjectURL");
    }
    localStorage.clear();
  });

  it("fetches a blob with Bearer auth and normalizes backend /api URLs", async () => {
    localStorage.setItem("access", "admin-access-token");
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response("%PDF-1.7", {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      }),
    );

    const blob = await apiFetchBlob(
      "/api/documents/document-1/download/?disposition=inline",
    );

    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBe(8);
    await expect(blob.text()).resolves.toBe("%PDF-1.7");
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(new URL(String(url)).pathname).toBe(
      "/api/documents/document-1/download/",
    );
    expect(new URL(String(url)).searchParams.get("disposition")).toBe("inline");
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer admin-access-token",
    );
    expect(String(url)).not.toContain("admin-access-token");
  });

  it("refreshes expired access before retrying a document blob request", async () => {
    const expiredAccess = jwt("access", "expired");
    const refresh = jwt("refresh", "refresh");
    const renewedAccess = jwt("access", "renewed");
    localStorage.setItem("access", expiredAccess);
    localStorage.setItem("refresh", refresh);
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "Expired" }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access: renewedAccess }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response("%PDF-1.7", {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        }),
      );

    const blob = await apiFetchBlob("/documents/document-1/download/");
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBe(8);
    await expect(blob.text()).resolves.toBe("%PDF-1.7");

    expect(fetch).toHaveBeenCalledTimes(3);
    expect(new URL(String(vi.mocked(fetch).mock.calls[2][0])).pathname).toBe(
      "/api/documents/document-1/download/",
    );
    expect(
      new Headers(vi.mocked(fetch).mock.calls[2][1]?.headers).get(
        "Authorization",
      ),
    ).toBe(`Bearer ${renewedAccess}`);
  });

  it.each([
    [403, "You do not have permission to access this document."],
    [404, "This document file is no longer available."],
  ])("preserves document access errors (%i)", async (status, message) => {
    localStorage.setItem("access", "admin-access-token");
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: message }), { status }),
    );

    await expect(
      apiFetchBlob("/documents/document-1/download/"),
    ).rejects.toEqual(new ApiError(message, status));
  });

  it("downloads a document and revokes its temporary URL", async () => {
    localStorage.setItem("access", "admin-access-token");
    vi.useFakeTimers();
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response("%PDF-1.7", {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="Permit.pdf"',
        },
      }),
    );

    await apiDownload(
      "/api/documents/document-1/download/",
      "fallback-name.pdf",
    );

    expect(createObjectUrl).toHaveBeenCalledOnce();
    const downloadedBlob = createObjectUrl.mock.calls[0][0];
    expect(downloadedBlob.type).toBe("application/pdf");
    expect(downloadedBlob.size).toBe(8);
    await expect(downloadedBlob.text()).resolves.toBe("%PDF-1.7");
    expect(anchorClick).toHaveBeenCalledOnce();
    expect(downloadedFilename).toBe("Permit.pdf");
    expect(new URL(String(vi.mocked(fetch).mock.calls[0][0])).pathname).toBe(
      "/api/documents/document-1/download/",
    );
    vi.runOnlyPendingTimers();
    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:downloaded-document");
  });
});
