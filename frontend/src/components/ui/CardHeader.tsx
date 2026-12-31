import type { ReactNode } from "react";

export function CardHeader({ title, count, action }: { title: ReactNode; count?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-[15px] font-bold text-ink">
        {title}
        {count !== undefined && (
          <span className="num rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-subtle">{count}</span>
        )}
      </h2>
      {action}
    </div>
  );
}
