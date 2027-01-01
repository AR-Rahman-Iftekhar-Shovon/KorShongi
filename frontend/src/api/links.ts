import { api } from "./client";

/** Another client of the same owner or family. */
export type LinkedClient = {
  id: number;
  name: string;
  business_name: string;
  archived: boolean;
  missing_count: number;
  /** Their messages go to the same phone or email, so papers of both are asked for in one message. */
  asked_together: boolean;
};

export const listLinked = (clientId: number) => api<LinkedClient[]>(`/clients/${clientId}/linked`);
export const linkClient = (clientId: number, otherId: number) =>
  api<LinkedClient[]>(`/clients/${clientId}/linked`, { method: "POST", body: JSON.stringify({ client_id: otherId }) });
export const unlinkClient = (clientId: number, otherId: number) => api<void>(`/clients/${clientId}/linked/${otherId}`, { method: "DELETE" });
