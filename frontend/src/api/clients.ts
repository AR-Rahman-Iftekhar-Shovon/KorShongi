import { api } from "./client";

export const clientTypes = ["individual", "proprietorship", "partnership", "company", "other"] as const;
export type ClientType = (typeof clientTypes)[number];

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
  preferred_channel: "whatsapp" | "email";
  message_permission: boolean;
  archived: boolean;
  main_contact: Contact | null;
};

export type ClientFilter = { q: string; type: ClientType | null; archived: boolean };

export function listClients(filter: ClientFilter, offset: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ offset: String(offset), limit: "50" });
  if (filter.q) params.set("q", filter.q);
  if (filter.type) params.set("type", filter.type);
  if (filter.archived) params.set("archived", "true");
  return api<{ items: ClientListItem[]; total: number }>(`/clients?${params}`, { signal });
}
