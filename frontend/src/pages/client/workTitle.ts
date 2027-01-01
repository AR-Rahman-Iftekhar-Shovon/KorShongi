import type { Work } from "../../api/works";
import { pickName } from "../../utils/format";
import { fmtPeriod } from "../../utils/period";

/** "Income tax (individual)" and "2026-27, Mirpur shop". */
export const workName = (w: Pick<Work, "type_name_bn" | "type_name_en">, lng: string) => pickName(w.type_name_bn, w.type_name_en, lng);
export const workDetail = (w: Pick<Work, "period" | "label">, lng: string) =>
  [w.period && fmtPeriod(w.period, lng), w.label].filter(Boolean).join(", ");
