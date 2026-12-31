import { useTranslation } from "react-i18next";
import { brand } from "../../config/brand";

export function Logo({ withName = true }: { withName?: boolean }) {
  const { i18n } = useTranslation();
  return (
    <span className="flex items-center gap-2.5">
      <img src="/logo-64.png" alt="" width={36} height={36} className="size-9" />
      {withName && (
        <span className="text-[17px] font-bold tracking-tight text-ink">
          {i18n.language === "bn" ? brand.productNameBn : brand.productName}
        </span>
      )}
    </span>
  );
}
