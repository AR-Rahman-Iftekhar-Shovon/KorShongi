import type { Icon } from "@phosphor-icons/react";

/** Pick exactly one of two or three options that deserve an icon and a line of explanation. */
export function OptionTiles<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; hint?: string; icon: Icon }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-semibold text-body">{label}</legend>
      <div className={`grid gap-2 ${options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {options.map(({ value: v, label: text, hint, icon: I }) => {
          const on = value === v;
          return (
            <label
              key={v}
              className={`flex cursor-pointer flex-col gap-2 rounded-md border p-3 transition-colors has-focus-visible:ring-4 has-focus-visible:ring-brand-100 ${
                on ? "border-brand bg-brand-50" : "border-line hover:border-brand/40"
              }`}
            >
              <input type="radio" name={label} className="sr-only" checked={on} onChange={() => onChange(v)} />
              <I size={22} weight={on ? "fill" : "regular"} className={on ? "text-brand" : "text-subtle"} />
              <span>
                <span className={`block text-[13px] font-semibold leading-snug ${on ? "text-brand" : "text-ink"}`}>{text}</span>
                {hint && <span className="mt-0.5 block text-xs text-subtle">{hint}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
