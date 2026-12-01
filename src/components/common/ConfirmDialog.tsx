import { ActionButton } from "./ActionButton";
import { Button } from "./Button";
import { Modal } from "./Modal";
import "./AdminUI.css";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  tone?: "approve" | "reject";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, tone = "reject", busy = false, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
          <ActionButton tone={tone} onClick={onConfirm} loading={busy}>{confirmLabel}</ActionButton>
        </>
      }
    >
      <p>{message}</p>
    </Modal>
  );
}
