import type { ReactNode } from "react";

interface SkeletonRegionProps {
  label: string;
  children: ReactNode;
  className?: string;
}

export function SkeletonRegion({
  label,
  children,
  className,
}: SkeletonRegionProps) {
  return (
    <div
      className={className}
      role="status"
      aria-label={label}
      aria-live="polite"
      aria-busy="true"
    >
      <span className="admin-skeleton-visually-hidden">
        {label}
      </span>

      <div aria-hidden="true">
        {children}
      </div>
    </div>
  );
}
