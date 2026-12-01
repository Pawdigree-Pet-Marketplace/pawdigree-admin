import { useState, type ReactNode } from "react";
import { AdminBottomNav } from "../admin/AdminBottomNav";
import AdminTopbar from "../admin/AdminTopbar";
import { AdminSidebar } from "../admin/AdminSidebar";
import "./AdminLayout.css";

interface AdminLayoutProps {
  children: ReactNode;
  currentPath: string;
  onLogout: () => void;
  roleLabel: string;
  title: string;
}

/** Shared frame for authenticated admin routes. Route and access decisions stay in App. */
export default function AdminLayout({
  children,
  currentPath,
  onLogout,
  roleLabel,
  title,
}: AdminLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className={`admin-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <AdminSidebar
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        currentPath={currentPath}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
      />

      <AdminTopbar
        onMenuClick={() => setMenuOpen(true)}
        onLogout={onLogout}
        title={title}
        roleLabel={roleLabel}
      />

      <div className="admin-topbar-spacer" />
      <main className="admin-page-content">{children}</main>
      <AdminBottomNav currentPath={currentPath} />
    </div>
  );
}
