import { SkeletonBlock } from "./SkeletonPrimitives";

interface StatCardSkeletonProps {
  showIcon?: boolean;
  showDetail?: boolean;
}

export function StatCardSkeleton({
  showIcon = true,
  showDetail = true,
}: StatCardSkeletonProps) {
  return (
    <article className="admin-stat-card" aria-hidden="true">
      {showIcon && (
        <SkeletonBlock width={24} height={24} borderRadius={8} />
      )}

      <SkeletonBlock width="55%" height={12} />

      <SkeletonBlock width="65%" height={32} />

      {showDetail && (
        <SkeletonBlock width="75%" height={12} />
      )}
    </article>
  );
}
