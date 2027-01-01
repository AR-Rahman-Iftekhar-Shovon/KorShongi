import type { ClientType } from "../../api/clients";
import { importFields, repeatableFields, type ImportField, type ImportRow, type RowCheck, type Sheet } from "../../api/importClients";

/** One client from the list, on its way in. */
export type Draft = { key: number; row: ImportRow; check: RowCheck; picked: boolean };

/** Put each column where the adviser said it goes. Lines with nothing in the chosen columns are left out. */
export function buildRows(sheet: Sheet, fields: (ImportField | null)[], otherwise: ClientType): ImportRow[] {
  return sheet.rows
    .map((cells) => {
      const row = Object.fromEntries(importFields.map((f) => [f, ""])) as ImportRow;
      cells.forEach((text, i) => {
        const field = fields[i];
        if (field && text) row[field] = row[field] ? `${row[field]}, ${text}` : text;
      });
      return row;
    })
    .filter((row) => importFields.some((f) => row[f]))
    .map((row) => ({ ...row, type: row.type || otherwise }));
}

/** One column per field, except those that may repeat: choosing it here takes it from the other column. */
export const placeField = (fields: (ImportField | null)[], at: number, field: ImportField | null) =>
  fields.map((f, i) => (i === at ? field : field && f === field && !repeatableFields.includes(field) ? null : f));

export const hasErrors = (d: Draft) => Object.keys(d.check.errors).length > 0;
