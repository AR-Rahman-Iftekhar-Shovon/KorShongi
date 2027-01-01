import { api } from "./client";
import type { ClientType } from "./clients";

export const importFields = ["name", "business_name", "person", "phone", "email", "tin", "bin", "address", "type", "notes"] as const;
export type ImportField = (typeof importFields)[number];
/** These may come from several columns, such as "Mobile" and "Mobile 2". */
export const repeatableFields: readonly ImportField[] = ["phone", "email", "address", "notes"];

export type SheetColumn = { heading: string; field: ImportField | null; /** Looks like a password, so it was not read. */ secret: boolean };
export type Sheet = { sheets: string[]; sheet: string; columns: SheetColumn[]; rows: string[][] };

export type ImportRow = Record<ImportField, string>;
export type RowCheck = {
  type: ClientType;
  errors: Partial<Record<ImportField, string>>;
  /** As they will be saved, with the zero Excel dropped put back. */
  phones: string[];
  /** Most likely this client again. */
  same_as: string | null;
  same_in_list: boolean;
  shares_with: string | null;
};

export const templateUrl = (lng: string) => `/api/v1/clients/import/template?lang=${lng === "en" ? "en" : "bn"}`;
export const readSheet = (file: File, sheet?: string) =>
  api<Sheet>(`/clients/import/read${sheet ? `?${new URLSearchParams({ sheet })}` : ""}`, {
    method: "POST",
    body: file,
    headers: { "Content-Type": "application/octet-stream" },
  });
export const checkRows = (rows: ImportRow[]) => api<RowCheck[]>("/clients/import/check", { method: "POST", body: JSON.stringify({ rows }) });
export const importClients = (rows: ImportRow[]) => api<{ added: number }>("/clients/import", { method: "POST", body: JSON.stringify({ rows }) });
