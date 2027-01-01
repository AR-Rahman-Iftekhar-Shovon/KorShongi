import type { ReactNode } from "react";
import { WarningCircle } from "@phosphor-icons/react";

export function ErrorNotice({ children, action }: { children: ReactNode; action?: { label: string; onClick: () => void } }) {
  return (
    <div role="alert" className="flex items-center gap-2.5 rounded-md border border-danger/20 bg-danger-50 px-3.5 py-3 text-[13px] font-medium text-danger">
      <WarningCircle size={18} weight="fill" className="shrink-0" />
      <span className="flex-1">{children}</span>
      {action && (
        <button type="button" onClick={action.onClick} className="font-semibold underline underline-offset-2">
          {action.label}
        </button>
      )}
    </div>
  );
}
