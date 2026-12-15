import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  VendorDocumentPreview,
} from "../components/admin/VendorDocumentPreview";
import type { VendorDocument } from "../services/adminApi";

const originalCreateObjectUrl = Object.getOwnPropertyDescriptor(
  URL,
  "createObjectURL",
);
const originalRevokeObjectUrl = Object.getOwnPropertyDescriptor(
  URL,
  "revokeObjectURL",
);
const createObjectUrl = vi.fn(() => "blob:vendor-document-preview");
const revokeObjectUrl = vi.fn();

const registrationDocument: VendorDocument = {
  document_id: "registration-document",
  document_type: "REGISTRATION",
  original_filename: "Trading Licence.pdf",
  content_type: "application/pdf",
  size_bytes: 12,
  review_status: "PENDING",
  correction_reason: "",
  version: 1,
  reviewed_at: null,
  created_at: "2026-10-20T10:00:00Z",
  download_url: "/api/documents/registration-document/download/",
  preview_url:
    "/api/documents/registration-document/download/?disposition=inline",
  can_replace: false,
};

function typedResponse(contentType: string, bytes: Uint8Array | string) {
  const body = typeof bytes === "string" ? bytes : bytes.buffer as ArrayBuffer;
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": contentType },
  });
}

const pdfResponse = () =>
  typedResponse("application/pdf", "%PDF-1.7 test file");

const pngResponse = () =>
  typedResponse(
    "image/png",
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  );

const jpegResponse = () =>
  typedResponse("image/jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));

describe("VendorDocumentPreview", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("access", "admin-access-token");
    vi.stubGlobal("fetch", vi.fn());
    createObjectUrl.mockClear();
    revokeObjectUrl.mockClear();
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
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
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

  it("authenticates and previews inline PDFs as a blob URL", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(pdfResponse());

    render(<VendorDocumentPreview document={registrationDocument} />);

    const frame = await screen.findByTitle(
      "PDF preview: Trading Licence.pdf",
    );
    expect(frame).toHaveAttribute("src", "blob:vendor-document-preview");

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(new URL(String(url)).pathname).toBe(
      "/api/documents/registration-document/download/",
    );
    expect(new URL(String(url)).searchParams.get("disposition")).toBe("inline");
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer admin-access-token",
    );
    expect(String(url)).not.toContain("admin-access-token");
  });

  it("previews PNG image documents", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(pngResponse());
    const imageDocument = {
      ...registrationDocument,
      document_id: "image-document",
      original_filename: "Registration.png",
      content_type: "image/png",
    };

    render(<VendorDocumentPreview document={imageDocument} />);

    expect(
      await screen.findByRole("img", { name: "Preview of Registration.png" }),
    ).toHaveAttribute("src", "blob:vendor-document-preview");
  });

  it("previews JPEG image documents", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jpegResponse());
    const imageDocument = {
      ...registrationDocument,
      document_id: "jpeg-document",
      original_filename: "Certificate.jpg",
      content_type: "image/jpeg",
    };

    render(<VendorDocumentPreview document={imageDocument} />);

    expect(
      await screen.findByRole("img", { name: "Preview of Certificate.jpg" }),
    ).toHaveAttribute("src", "blob:vendor-document-preview");
  });

  it("reports an image rendering error and releases its blob URL", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(pngResponse());
    const imageDocument = {
      ...registrationDocument,
      document_id: "image-document",
      original_filename: "Registration.png",
      content_type: "image/png",
    };

    render(<VendorDocumentPreview document={imageDocument} />);
    const image = await screen.findByRole("img", {
      name: "Preview of Registration.png",
    });

    fireEvent.error(image);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your browser could not display this document preview.",
    );
    expect(revokeObjectUrl).toHaveBeenCalledWith(
      "blob:vendor-document-preview",
    );
  });

  it("shows loading state, a useful missing-file error, and supports retry", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ detail: "This document file is no longer available." }),
          { status: 404 },
        ),
      )
      .mockResolvedValueOnce(pdfResponse());

    render(<VendorDocumentPreview document={registrationDocument} />);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Loading document preview",
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This document file is no longer available.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry preview" }));

    expect(
      await screen.findByTitle("PDF preview: Trading Licence.pdf"),
    ).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not fetch or render unsupported MIME types", async () => {
    const unsupportedDocument = {
      ...registrationDocument,
      content_type: "text/html",
    };

    render(<VendorDocumentPreview document={unsupportedDocument} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Preview is not available for this file type.",
    );
    expect(fetch).not.toHaveBeenCalled();
    expect(createObjectUrl).not.toHaveBeenCalled();
  });

  it("rejects a file whose content signature does not match its MIME type", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      typedResponse("application/pdf", "<html>not a PDF</html>"),
    );

    render(<VendorDocumentPreview document={registrationDocument} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "file contents do not match the reported PDF type",
    );
    expect(createObjectUrl).not.toHaveBeenCalled();
  });

  it("rejects a response whose MIME type differs from the document metadata", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(pngResponse());

    render(<VendorDocumentPreview document={registrationDocument} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "reports image/png instead of application/pdf",
    );
    expect(createObjectUrl).not.toHaveBeenCalled();
  });

  it("does not let a stale request replace the current document preview", async () => {
    const pendingResponses: Array<(response: Response) => void> = [];
    vi.mocked(fetch).mockImplementation(
      () =>
        new Promise((resolve) => {
          pendingResponses.push(resolve);
        }),
    );
    const secondDocument = {
      ...registrationDocument,
      document_id: "second-document",
      original_filename: "Second Licence.pdf",
      preview_url: "/api/documents/second-document/download/?disposition=inline",
    };

    const view = render(
      <VendorDocumentPreview document={registrationDocument} />,
    );
    await waitFor(() => expect(pendingResponses).toHaveLength(1));
    view.rerender(<VendorDocumentPreview document={secondDocument} />);
    await waitFor(() => expect(pendingResponses).toHaveLength(2));

    await act(async () => {
      pendingResponses[1](pdfResponse());
    });
    expect(
      await screen.findByTitle("PDF preview: Second Licence.pdf"),
    ).toBeInTheDocument();

    await act(async () => {
      pendingResponses[0](pdfResponse());
    });
    expect(
      screen.queryByTitle("PDF preview: Trading Licence.pdf"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTitle("PDF preview: Second Licence.pdf"),
    ).toBeInTheDocument();
  });

  it("revokes the object URL when the preview unmounts", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(pdfResponse());
    const view = render(
      <VendorDocumentPreview document={registrationDocument} />,
    );

    await screen.findByTitle("PDF preview: Trading Licence.pdf");
    view.unmount();

    expect(revokeObjectUrl).toHaveBeenCalledWith(
      "blob:vendor-document-preview",
    );
  });

  it("revokes the previous object URL when switching documents", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(pdfResponse())
      .mockResolvedValueOnce(pdfResponse());
    const view = render(
      <VendorDocumentPreview document={registrationDocument} />,
    );
    await screen.findByTitle("PDF preview: Trading Licence.pdf");

    const secondDocument = {
      ...registrationDocument,
      document_id: "second-document",
      original_filename: "Second Licence.pdf",
      preview_url: "/api/documents/second-document/download/?disposition=inline",
    };
    view.rerender(<VendorDocumentPreview document={secondDocument} />);

    expect(revokeObjectUrl).toHaveBeenCalledWith(
      "blob:vendor-document-preview",
    );
    await screen.findByTitle("PDF preview: Second Licence.pdf");
  });
});
