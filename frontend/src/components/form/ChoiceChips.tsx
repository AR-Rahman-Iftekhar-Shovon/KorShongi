/** Pick exactly one of a few options. */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-semibold text-body">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label
            key={o.value}
            className={`cursor-pointer rounded-full border px-3.5 py-2 text-[13px] font-semibold transition-colors has-focus-visible:ring-4 has-focus-visible:ring-brand-100 ${
              value === o.value ? "border-brand/30 bg-brand-50 text-brand" : "border-line text-subtle hover:text-ink"
            }`}
          >
            <input
              type="radio"
              name={label}
              className="sr-only"
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
