import type { ReactNode } from "react";
import "./AdminUI.css";

interface AdminPageHeaderProps {
  title: string;
  breadcrumb?: string;
  description?: string;
  actions?: ReactNode;
}

export function AdminPageHeader({ title, breadcrumb, description, actions }: AdminPageHeaderProps) {
  return (
    <header className="admin-page-header">
      <div className="admin-page-header__copy">
        {breadcrumb && <p className="admin-page-header__breadcrumb">{breadcrumb}</p>}
        <h1 className="admin-page-header__title">{title}</h1>
        {description && <p className="admin-page-header__description">{description}</p>}
      </div>
      {actions && <div className="admin-page-header__actions">{actions}</div>}
    </header>
  );
}
