import { useId, type MouseEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import "./AdminUI.css";

interface ModalProps {
  open: boolean;
  title: string;
  onClose?: () => void;
  closeOnBackdrop?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}

export function Modal({ open, title, onClose, closeOnBackdrop = false, children, footer }: ModalProps) {
  const titleId = useId();
  if (!open) return null;

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (closeOnBackdrop && event.target === event.currentTarget) onClose?.();
  };

  return (
    <div className="admin-modal-backdrop" onMouseDown={handleBackdropClick}>
      <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="admin-modal__header">
          <h2 id={titleId}>{title}</h2>
          {onClose && <button type="button" className="admin-modal__close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>}
        </header>
        <div className="admin-modal__body">{children}</div>
        {footer && <footer className="admin-modal__footer">{footer}</footer>}
      </section>
    </div>
  );
}
