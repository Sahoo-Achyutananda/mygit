import { AlertIcon, CheckIcon } from "./icons";

export interface ToastData {
  id: number;
  message: string;
  variant: "success" | "error";
}

export function Toast({ toast }: { toast: ToastData }) {
  const isError = toast.variant === "error";
  return (
    <div
      className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm shadow-sm ${
        isError
          ? "border-[var(--color-danger)] bg-[var(--color-danger)]/10 text-[var(--color-danger)]"
          : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]"
      }`}
    >
      {isError ? <AlertIcon /> : <CheckIcon />}
      {toast.message}
    </div>
  );
}
