
import Swal, { type SweetAlertIcon } from "sweetalert2";

export interface ConfirmActionOptions {
  title: string;
  text: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
  danger?: boolean;
  icon?: SweetAlertIcon;
}

const pawdigreeClasses = {
  popup: "pawdigree-swal-popup",
  title: "pawdigree-swal-title",
  htmlContainer: "pawdigree-swal-text",
  confirmButton: "pawdigree-swal-confirm",
  cancelButton: "pawdigree-swal-cancel",
  actions: "pawdigree-swal-actions",
};

const toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 4000,
  timerProgressBar: true,
  customClass: {
    popup: "pawdigree-toast",
  },
});

export async function confirmAction({
  title,
  text,
  confirmButtonText = "Yes, continue",
  cancelButtonText = "Cancel",
  danger = false,
  icon,
}: ConfirmActionOptions): Promise<boolean> {
  const result = await Swal.fire({
    title,
    text,
    icon: icon ?? (danger ? "warning" : "question"),
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText,
    reverseButtons: true,
    focusCancel: true,
    buttonsStyling: false,
    confirmButtonColor: danger ? "#A94035" : "#216C68",
    cancelButtonColor: "#F3F0EA",
    customClass: {
      ...pawdigreeClasses,
      confirmButton: danger
        ? "pawdigree-swal-confirm pawdigree-swal-confirm--danger"
        : "pawdigree-swal-confirm",
    },
  });

  return result.isConfirmed;
}

export async function requestReason(
  title: string,
  options: {
    text?: string;
    placeholder?: string;
    confirmButtonText?: string;
    requiredMessage?: string;
  } = {},
): Promise<string | null> {
  const result = await Swal.fire({
    title,
    text: options.text,
    input: "textarea",
    inputPlaceholder: options.placeholder ?? "Enter your reason...",
    inputAttributes: {
      "aria-label": "Reason",
      rows: "4",
    },
    showCancelButton: true,
    confirmButtonText: options.confirmButtonText ?? "Submit",
    cancelButtonText: "Cancel",
    reverseButtons: true,
    focusCancel: true,
    buttonsStyling: false,
    confirmButtonColor: "#216C68",
    cancelButtonColor: "#F3F0EA",
    customClass: pawdigreeClasses,
    inputValidator: (value) => {
      if (!value?.trim()) {
        return options.requiredMessage ?? "Please provide a reason.";
      }
      return undefined;
    },
  });

  return result.isConfirmed && typeof result.value === "string"
    ? result.value.trim()
    : null;
}

export function showSuccess(message: string, title = "Success") {
  return toast.fire({
    icon: "success",
    title: `${title}: ${message}`,
  });
}

export function showError(message: string, title = "Something went wrong") {
  return Swal.fire({
    icon: "error",
    title,
    text: message,
    confirmButtonText: "Okay",
    buttonsStyling: false,
    customClass: pawdigreeClasses,
    confirmButtonColor: "#216C68",
  });
}

export function showWarning(message: string, title = "Attention") {
  return toast.fire({
    icon: "warning",
    title: `${title}: ${message}`,
    timer: 5000,
  });
}
