const GROUPS = [
  ["expense", "Spending"],
  ["income", "Income"],
  ["other", "Other"],
];

export default function CategorySelect({ categories, value, onChange, autoLabel, id, className }) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={
        className ??
        "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-brand-500"
      }
    >
      {autoLabel && <option value="">{autoLabel}</option>}
      {GROUPS.map(([kind, label]) => {
        const items = categories.filter((c) => c.kind === kind);
        if (items.length === 0) return null;
        return (
          <optgroup key={kind} label={label}>
            {items.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}