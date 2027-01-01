import { api } from "./client";

/** An original paper a client left at the office. */
export type Original = {
  id: number;
  name: string;
  note: string;
  received_on: string;
  /** null while the office holds it. */
  returned_on: string | null;
  returned_to: string;
};
export type OriginalInput = Pick<Original, "name" | "note" | "received_on">;

const body = (data: unknown) => JSON.stringify(data);
export const listOriginals = (clientId: number) => api<Original[]>(`/clients/${clientId}/originals`);
export const saveOriginal = (clientId: number, id: number | null, data: OriginalInput) =>
  api<Original>(id === null ? `/clients/${clientId}/originals` : `/originals/${id}`, { method: id === null ? "POST" : "PUT", body: body(data) });
export const returnOriginals = (clientId: number, data: { ids: number[]; returned_on: string; returned_to: string }) =>
  api<Original[]>(`/clients/${clientId}/originals/return`, { method: "POST", body: body(data) });
export const undoReturn = (id: number) => api<Original>(`/originals/${id}/undo-return`, { method: "POST" });
export const deleteOriginal = (id: number) => api<void>(`/originals/${id}`, { method: "DELETE" });
