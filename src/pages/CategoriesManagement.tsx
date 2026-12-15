import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, Search, Pencil, Ban, X, RefreshCw, Layers } from "lucide-react";
import { adminApi, type Category, type CategoryKind } from "../services/adminApi";
import { ApiError } from "../services/api";
import { confirmAction } from "../utils/notifications";
import { AdminPageHeader } from "../components/common/AdminPageHeader";
import { AdminTable } from "../components/common/AdminTable";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { SearchFilterBar } from "../components/common/SearchFilterBar";
import { StatusBadge } from "../components/common/StatusBadge";
import { IconActionButton } from "../components/common/IconActionButton";
import {
  SkeletonBlock,
  SkeletonRegion,
  TableSkeleton,
} from "../components/common/skeletons";
import "./AdminManagement.css";

const messageFor = (error: unknown) => error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
const kindLabels: Record<CategoryKind, string> = {
  general: "General",
  pets: "Pets",
  merchandise: "Merchandise",
  services: "Services",
};

export function CategoriesManagement() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<CategoryKind | "all">("all");
  const [editing, setEditing] = useState<Category | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<CategoryKind>("general");
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState<Category["id"] | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      setCategories(await adminApi.getCategories());
      setError("");
    } catch (cause) {
      setError(messageFor(cause));
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    adminApi.getCategories()
      .then((items) => { if (mounted) { setCategories(items); setError(""); setLoadError(false); } })
      .catch((cause: unknown) => { if (mounted) { setError(messageFor(cause)); setLoadError(true); } })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const startCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setKind("general");
    setCreating(true);
  };
  const startEdit = (category: Category) => {
    setEditing(category);
    setName(category.name);
    setDescription(category.description || "");
    setKind(category.kind);
    setCreating(true);
  };
  const closeForm = () => { setCreating(false); setEditing(null); };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const data = { name: name.trim(), description: description.trim(), kind };
      if (editing) await adminApi.updateCategory(editing.id, data);
      else await adminApi.createCategory(data);
      closeForm();
      setLoading(true);
      await load();
    } catch (cause) {
      setError(messageFor(cause));
    } finally {
      setSaving(false);
    }
  };

 const changeActiveState = async (category: Category) => {
  const action = category.is_active ? "Deactivate" : "Activate";
  const confirmed = await confirmAction({
    title: `${action} category?`,
    text: `Are you sure you want to ${action.toLowerCase()} "${category.name}"?`,
    confirmButtonText: `Yes, ${action.toLowerCase()}`,
    cancelButtonText: "Cancel",
    danger: category.is_active,
  });

  if (!confirmed) return;

  setWorkingId(category.id);
  setError("");

  try {
    if (category.is_active) {
      await adminApi.deactivateCategory(category.id);
    } else {
      await adminApi.activateCategory(category.id);
    }

    setLoading(true);
    await load();
  } catch (cause) {
    setError(messageFor(cause));
  } finally {
    setWorkingId(null);
  }
};
  const visible = useMemo(() => categories.filter((category) => {
    const matchesSearch = `${category.name} ${category.description || ""}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesSearch && (kindFilter === "all" || category.kind === kindFilter);
  }), [categories, kindFilter, query]);

  return <section className="management-page">
    <AdminPageHeader title="Category Management" description="Manage the marketplace categories vendors can select." actions={<Button onClick={startCreate}><Plus size={17} /> Add category</Button>} />
    {error && <ErrorState message={error} />}
    <SearchFilterBar>
      <div className="management-search"><Search size={17} /><input aria-label="Search categories" placeholder="Search categories" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <label className="management-filter">Kind
        <select aria-label="Filter categories by kind" value={kindFilter} onChange={(event) => setKindFilter(event.target.value as CategoryKind | "all")}>
          <option value="all">All kinds</option>
          {Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <Button variant="secondary" type="button" onClick={() => { setLoading(true); setError(""); void load(); }} aria-label="Refresh categories"><RefreshCw size={17} /> Refresh</Button>
      <span className="management-count">
        {loading ? (
          <SkeletonBlock width={86} height={13} />
        ) : loadError ? (
          "— categories"
        ) : (
          `${categories.length} categories`
        )}
      </span>
    </SearchFilterBar>
    <div className="management-card">
      {loading ? (
        <SkeletonRegion label="Loading categories…" className="admin-skeleton-region">
          <TableSkeleton columns={5} rows={6} minWidth={720} />
        </SkeletonRegion>
      ) : loadError ? null : visible.length === 0 ? <EmptyState title={query || kindFilter !== "all" ? "No matching categories" : "No categories yet"} message={query || kindFilter !== "all" ? "Try another search or kind." : "Add a category to get started."} icon={<Layers size={26} />} /> :
        <AdminTable label="Categories" minWidth={720} className="management-table"><thead><tr><th scope="col">Category</th><th scope="col">Kind</th><th scope="col">Description</th><th scope="col">Status</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead><tbody>{visible.map((category) => <tr key={category.id}>
          <td className="management-name">{category.name}</td><td>{kindLabels[category.kind]}</td><td className="management-description">{category.description || "—"}</td>
          <td><StatusBadge tone={category.is_active ? "success" : "neutral"}>{category.is_active ? "Active" : "Inactive"}</StatusBadge></td>
          <td><div className="management-actions"><IconActionButton icon={<Pencil size={16} />} label={`Edit ${category.name}`} visibleLabel="Edit" onClick={() => startEdit(category)} /><IconActionButton icon={category.is_active ? <Ban size={16} /> : <RefreshCw size={16} />} label={`${category.is_active ? "Deactivate" : "Activate"} ${category.name}`} tone={category.is_active ? "danger" : "neutral"} disabled={workingId === category.id} onClick={() => void changeActiveState(category)} /></div></td>
        </tr>)}</tbody></AdminTable>}
    </div>
    {creating && <div className="management-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) closeForm(); }}><form className="management-modal" onSubmit={save}>
      <div className="management-modal-head"><div><span className="management-eyebrow">CATEGORY DETAILS</span><h3>{editing ? "Edit category" : "Add category"}</h3></div><button type="button" className="management-icon-button" onClick={closeForm} aria-label="Close" disabled={saving}><X size={19} /></button></div>
      <label>Category name<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Grooming" /></label>
      <label>Kind<select aria-label="Category kind" required value={kind} onChange={(event) => setKind(event.target.value as CategoryKind)}>{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Description <span className="optional-label">(optional)</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What belongs in this category?" /></label>
      {error && <div className="management-alert" role="alert">{error}</div>}
      <div className="management-modal-actions"><button className="management-secondary" type="button" onClick={closeForm} disabled={saving}>Cancel</button><button className="management-primary" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create category"}</button></div>
    </form></div>}
  </section>;
}
