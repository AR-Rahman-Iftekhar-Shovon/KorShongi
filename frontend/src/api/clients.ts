import { api } from "./client";

export const clientTypes = ["individual", "proprietorship", "partnership", "company", "other"] as const;
export type ClientType = (typeof clientTypes)[number];

/** How reminders go out. */
export const contactWays = ["whatsapp", "sms", "email"] as const;
export type ContactWay = (typeof contactWays)[number];
/** How the client hands papers over: sends them, or brings them to the office. */
export type PapersBy = "online" | "office";

export type Contact = {
  id: number;
  name: string;
  role: string;
  phone: string | null;
  email: string | null;
  is_main: boolean;
};

export type ClientListItem = {
  id: number;
  name: string;
  business_name: string;
  type: ClientType;
  preferred_channel: ContactWay;
  papers_by: PapersBy;
  message_permission: boolean;
  archived: boolean;
  main_contact: Contact | null;
};

export const sendingModes = ["approve_each", "approve_once", "automatic"] as const;
export type SendingMode = (typeof sendingModes)[number];

export type Client = {
  id: number;
  name: string;
  business_name: string;
  type: ClientType;
  address: string;
  tin: string | null;
  bin: string | null;
  language: "bn" | "en";
  preferred_channel: ContactWay;
  papers_by: PapersBy;
  private_notes: string;
  sending_mode: SendingMode | null;
  message_permission: boolean;
  archived: boolean;
  /** Original papers of this client at the office. */
  originals_held: number;
  contacts: Contact[];
  shared_details: { client_id: number; client_name: string; value: string }[];
};

/** What the form sends. Empty text means "not given". */
export type ContactInput = { id: number | null; name: string; role: string; phone: string; email: string; is_main: boolean };
export type ClientInput = Pick<
  Client,
  "name" | "business_name" | "type" | "address" | "language" | "preferred_channel" | "papers_by" | "private_notes" | "sending_mode" | "message_permission"
> & { tin: string; bin: string; contacts: ContactInput[] };

export const getClient = (id: number) => api<Client>(`/clients/${id}`);
export const saveClient = (id: number | null, data: ClientInput) =>
  api<Client>(id === null ? "/clients" : `/clients/${id}`, { method: id === null ? "POST" : "PUT", body: JSON.stringify(data) });
export const setClientArchived = (id: number, archived: boolean) =>
  api<Client>(`/clients/${id}/${archived ? "archive" : "restore"}`, { method: "POST" });

export type ClientFilter = { q: string; type: ClientType | null; archived: boolean };

export function listClients(filter: ClientFilter, offset: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ offset: String(offset), limit: "50" });
  if (filter.q) params.set("q", filter.q);
  if (filter.type) params.set("type", filter.type);
  if (filter.archived) params.set("archived", "true");
  return api<{ items: ClientListItem[]; total: number }>(`/clients?${params}`, { signal });
}
