import type { ReactNode } from "react";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import "./skeletons.css";

interface AdminSkeletonThemeProps {
  children: ReactNode;
}

export function AdminSkeletonThemeProvider({
  children,
}: AdminSkeletonThemeProps) {
  return (
    <SkeletonTheme
      baseColor="var(--sand)"
      highlightColor="var(--paper)"
      duration={1.5}
    >
      {children}
    </SkeletonTheme>
  );
}

export { Skeleton };
