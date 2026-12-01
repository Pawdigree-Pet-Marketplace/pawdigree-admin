import { ChevronLeft, ChevronRight } from "lucide-react";
import "./AdminUI.css";

interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  disabled?: boolean;
}

export function Pagination({ page, totalPages, onChange, disabled = false }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav className="admin-pagination" aria-label="Pagination">
      <button type="button" onClick={() => onChange(page - 1)} disabled={disabled || page <= 1} aria-label="Previous page">
        <ChevronLeft size={17} aria-hidden="true" /> Previous
      </button>
      <span aria-live="polite">Page {page} of {totalPages}</span>
      <button type="button" onClick={() => onChange(page + 1)} disabled={disabled || page >= totalPages} aria-label="Next page">
        Next <ChevronRight size={17} aria-hidden="true" />
      </button>
    </nav>
  );
}
