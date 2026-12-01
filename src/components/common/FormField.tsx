import type { ReactNode } from "react";
import "./AdminUI.css";

interface FormControlAttributes {
  id: string;
  required?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: (attributes: FormControlAttributes) => ReactNode;
}

export function FormField({ id, label, hint, error, required = false, children }: FormFieldProps) {
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`admin-form-field${error ? " has-error" : ""}`}>
      <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
      {children({ id, required, "aria-describedby": messageId, "aria-invalid": error ? true : undefined })}
      {hint && !error && <p id={`${id}-hint`} className="admin-form-field__hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="admin-form-field__error" role="alert">{error}</p>}
    </div>
  );
}
