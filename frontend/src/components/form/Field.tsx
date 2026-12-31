import { useId, type ReactNode } from "react";

export const inputClass =
  "w-full rounded-md border bg-soft px-3.5 text-[15px] text-ink outline-none transition-colors placeholder:text-subtle/70 focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-50";

type Control = { id: string; className: string; "aria-invalid": boolean; "aria-describedby": string | undefined };

/** Label, input and its hint or error, wired together for screen readers. */
export function Field({
  label,
  hint,
  error,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  className?: string;
  children: (control: Control) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-body">
        {label}
      </label>
      {children({
        id,
        className: `${inputClass} ${error ? "border-danger" : "border-line"}`,
        "aria-invalid": Boolean(error),
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-[12.5px] ${error ? "font-medium text-danger" : "text-subtle"}`}>
          {note}
        </p>
      )}
    </div>
  );
}
