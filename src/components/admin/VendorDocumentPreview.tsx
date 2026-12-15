import { useEffect, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import { Button } from "../common/Button";
import { ApiError, apiFetchBlob } from "../../services/api";
import type { VendorDocument } from "../../services/adminApi";

type PreviewContentType = "application/pdf" | "image/jpeg" | "image/png";
type PreviewKind = "pdf" | "image";

type PreviewState =
  | { status: "loading"; documentId: string }
  | {
      status: "error";
      documentId: string;
      message: string;
      retryable: boolean;
    }
  | {
      status: "ready";
      documentId: string;
      objectUrl: string;
      kind: PreviewKind;
    };

const previewTypes: Record<
  PreviewContentType,
  { kind: PreviewKind; signature: number[]; label: string }
> = {
  "application/pdf": {
    kind: "pdf",
    signature: [0x25, 0x50, 0x44, 0x46, 0x2d],
    label: "PDF",
  },
  "image/jpeg": {
    kind: "image",
    signature: [0xff, 0xd8, 0xff],
    label: "JPEG",
  },
  "image/png": {
    kind: "image",
    signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    label: "PNG",
  },
};

function normalizeContentType(contentType: string): string {
  return contentType.split(";", 1)[0].trim().toLowerCase();
}

function isPreviewContentType(value: string): value is PreviewContentType {
  return Object.prototype.hasOwnProperty.call(previewTypes, value);
}

async function validateBlob(
  blob: Blob,
  expectedContentType: PreviewContentType,
): Promise<void> {
  const actualContentType = normalizeContentType(blob.type);
  if (actualContentType !== expectedContentType) {
    throw new Error(
      `The downloaded file reports ${actualContentType || "an unknown type"} instead of ${expectedContentType}. Preview is disabled; download the file to inspect it.`,
    );
  }

  const expectedSignature = previewTypes[expectedContentType].signature;
  const header = new Uint8Array(
    await blob.slice(0, expectedSignature.length).arrayBuffer(),
  );
  const signatureMatches =
    header.length === expectedSignature.length &&
    expectedSignature.every((byte, index) => header[index] === byte);

  if (!signatureMatches) {
    throw new Error(
      `The file contents do not match the reported ${previewTypes[expectedContentType].label} type. Preview is disabled; download the file to inspect it.`,
    );
  }
}

interface VendorDocumentPreviewProps {
  document: VendorDocument;
}

export function VendorDocumentPreview({
  document,
}: VendorDocumentPreviewProps) {
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState<PreviewState>({
    status: "loading",
    documentId: document.document_id,
  });
  const activeObjectUrl = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let objectUrl: string | null = null;
    const contentType = normalizeContentType(document.content_type);

    if (!isPreviewContentType(contentType)) return;

    const expectedContentType = contentType;
    const loadPreview = async () => {
      try {
        const blob = await apiFetchBlob(document.preview_url, {
          signal: controller.signal,
        });
        await validateBlob(blob, expectedContentType);
        if (!active) return;

        objectUrl = URL.createObjectURL(blob);
        activeObjectUrl.current = objectUrl;
        setPreview({
          status: "ready",
          documentId: document.document_id,
          objectUrl,
          kind: previewTypes[expectedContentType].kind,
        });
      } catch (error) {
        if (!active || controller.signal.aborted) return;

        setPreview({
          status: "error",
          documentId: document.document_id,
          message:
            error instanceof ApiError || error instanceof Error
              ? error.message
              : "Unable to preview this document. Please try again.",
          retryable: true,
        });
      }
    };

    void loadPreview();

    return () => {
      active = false;
      controller.abort();
      if (objectUrl && activeObjectUrl.current === objectUrl) {
        URL.revokeObjectURL(objectUrl);
        activeObjectUrl.current = null;
      }
    };
  }, [
    attempt,
    document.content_type,
    document.document_id,
    document.preview_url,
  ]);

  const contentType = normalizeContentType(document.content_type);
  const currentPreview = !isPreviewContentType(contentType)
    ? {
        status: "error" as const,
        documentId: document.document_id,
        message:
          "Preview is not available for this file type. You can still download the document.",
        retryable: false,
      }
    : preview.documentId === document.document_id
      ? preview
      : { status: "loading" as const, documentId: document.document_id };

  function handlePreviewRenderError() {
    if (!activeObjectUrl.current) return;

    URL.revokeObjectURL(activeObjectUrl.current);
    activeObjectUrl.current = null;
    setPreview({
      status: "error",
      documentId: document.document_id,
      message:
        "Your browser could not display this document preview. Retry or download the file to inspect it.",
      retryable: true,
    });
  }

  return (
    <div
      className="vendor-document-preview"
      id={`vendor-document-preview-${document.document_id}`}
      role="region"
      aria-label={`Preview of ${document.original_filename}`}
    >
      {currentPreview.status === "loading" && (
        <p className="vendor-document-preview__status" role="status">
          <LoaderCircle size={17} aria-hidden="true" />
          Loading document preview…
        </p>
      )}

      {currentPreview.status === "error" && (
        <div className="vendor-document-preview__error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{currentPreview.message}</span>
          {currentPreview.retryable && (
            <Button
              type="button"
              variant="secondary"
              className="vendor-document-preview__retry"
              onClick={() => {
                setPreview({
                  status: "loading",
                  documentId: document.document_id,
                });
                setAttempt((current) => current + 1);
              }}
            >
              Retry preview
            </Button>
          )}
        </div>
      )}

      {currentPreview.status === "ready" && currentPreview.kind === "pdf" && (
        <iframe
          className="vendor-document-preview__pdf"
          src={currentPreview.objectUrl}
          title={`PDF preview: ${document.original_filename}`}
          onError={handlePreviewRenderError}
        />
      )}

      {currentPreview.status === "ready" &&
        currentPreview.kind === "image" && (
        <img
          className="vendor-document-preview__image"
          src={currentPreview.objectUrl}
          alt={`Preview of ${document.original_filename}`}
          onError={handlePreviewRenderError}
        />
        )}
    </div>
  );
}
