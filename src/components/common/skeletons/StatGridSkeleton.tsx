import { StatCardSkeleton } from "./StatCardSkeleton";

interface StatGridSkeletonProps {
  count?: number;
  className: string;
  showIcon?: boolean;
  showDetail?: boolean;
}

export function StatGridSkeleton({
  count = 4,
  className,
  showIcon = true,
  showDetail = true,
}: StatGridSkeletonProps) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <StatCardSkeleton
          key={index}
          showIcon={showIcon}
          showDetail={showDetail}
        />
      ))}
    </div>
  );
}
