import type { CSSProperties } from "react";
import { Skeleton } from "./AdminSkeletonTheme";

interface SkeletonBlockProps {
  width?: number | string;
  height?: number | string;
  borderRadius?: number | string;
  className?: string;
}

export function SkeletonBlock({
  width = "100%",
  height = 16,
  borderRadius,
  className,
}: SkeletonBlockProps) {
  return (
    <Skeleton
      aria-hidden="true"
      width={width}
      height={height}
      borderRadius={borderRadius}
      className={className}
    />
  );
}

interface SkeletonCircleProps {
  size?: number;
  className?: string;
}

export function SkeletonCircle({
  size = 40,
  className,
}: SkeletonCircleProps) {
  return (
    <Skeleton
      aria-hidden="true"
      circle
      width={size}
      height={size}
      className={className}
    />
  );
}

interface SkeletonTextProps {
  lines?: number;
  lastLineWidth?: string;
  lineHeight?: number;
  gap?: number;
}

export function SkeletonText({
  lines = 2,
  lastLineWidth = "70%",
  lineHeight = 12,
  gap = 8,
}: SkeletonTextProps) {
  return (
    <div
      aria-hidden="true"
      className="admin-skeleton-text"
      style={{ gap } as CSSProperties}
    >
      {Array.from({ length: lines }, (_, index) => (
        <SkeletonBlock
          key={index}
          width={index === lines - 1 ? lastLineWidth : "100%"}
          height={lineHeight}
        />
      ))}
    </div>
  );
}

interface SkeletonPillProps {
  width?: number | string;
  height?: number;
}

export function SkeletonPill({
  width = 76,
  height = 24,
}: SkeletonPillProps) {
  return (
    <SkeletonBlock
      width={width}
      height={height}
      borderRadius="var(--radius-pill)"
    />
  );
}
