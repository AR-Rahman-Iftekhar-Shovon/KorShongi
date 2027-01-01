import { api } from "./client";
import type { ClientType } from "./clients";
import type { Payment } from "./fees";
import type { FollowUp } from "./followUps";

export const repeatsOptions = ["once", "monthly", "quarterly", "yearly"] as const;
export type Repeats = (typeof repeatsOptions)[number];

/** "received" means it arrived, never that anyone checked it. */
export type ItemStatus = "missing" | "received" | "not_needed";

export type TypePaper = { paper_id: number; name_bn: string; name_en: string; usual: boolean; when_bn: string; when_en: string };
export type WorkType = { id: number; name_bn: string; name_en: string; repeats: Repeats; archived: boolean; papers: TypePaper[] };

export type Paper = { id: number; name_bn: string; name_en: string };
/** With a paper_id, names are only sent to rename the shared paper. */
export type WorkTypeInput = Pick<WorkType, "name_bn" | "name_en" | "repeats"> & { papers: (Omit<TypePaper, "paper_id"> & { paper_id: number | null })[] };

export type WorkItem = {
  id: number;
  paper_id: number | null;
  name_bn: string;
  name_en: string;
  note: string;
  status: ItemStatus;
  received_at: string | null;
};

export type Work = {
  id: number;
  client_id: number;
  work_type_id: number;
  type_name_bn: string;
  type_name_en: string;
  repeats: Repeats;
  period: string;
  label: string;
  target_date: string | null;
  notes: string;
  submitted_on: string | null;
  reference: string;
  status: "open" | "closed" | "cancelled";
  closed_at: string | null;
  missing_count: number;
  received_count: number;
  /** null when the work does not repeat. */
  next_period: string | null;
  next_period_started: boolean;
  /** The adviser's own fee in taka; null when none is written down. */
  fee: number | null;
  discount: number;
  paid: number;
  due: number;
  payments: Payment[];
  /** Chasing the missing papers; null when it was not started. */
  follow_up: FollowUp | null;
  items: WorkItem[];
};

/** Another open work of the same or a linked client that is still missing the paper that just arrived. */
export type AlsoNeeded = Pick<Work, "type_name_bn" | "type_name_en" | "period" | "label"> & { client_id: number; client_name: string; work_id: number; item_id: number };

export type WorkItemInput = { id: number | null; paper_id: number | null; name_bn: string; name_en: string; note: string };
export type WorkInput = Pick<Work, "repeats" | "period" | "label" | "target_date" | "notes" | "submitted_on" | "reference"> & {
  items: WorkItemInput[];
};

/** What starting a work for many would do for one client. */
export type ClientPlan = {
  client_id: number;
  name: string;
  business_name: string;
  type: ClientType;
  /** One work for each; "" is a work without its own name. Empty when the client has them all already. */
  labels: string[];
  had_before: boolean;
  other_repeats: Repeats | null;
};
export type StartedMany = { works: number; clients: number; skipped: number };

const send = <T>(path: string, method: "POST" | "PUT", body: unknown = {}) => api<T>(path, { method, body: JSON.stringify(body) });

export const listWorkTypes = (archived = false) => api<WorkType[]>(`/work-types${archived ? "?archived=true" : ""}`);
export const getWorkType = (id: number) => api<WorkType>(`/work-types/${id}`);
export const saveWorkType = (id: number | null, data: WorkTypeInput) =>
  send<WorkType>(id === null ? "/work-types" : `/work-types/${id}`, id === null ? "POST" : "PUT", data);
export const setWorkTypeArchived = (id: number, archived: boolean) => send<WorkType>(`/work-types/${id}/${archived ? "archive" : "restore"}`, "POST");
export const listPapers = () => api<Paper[]>("/papers");
export const listWorks = (clientId: number) => api<Work[]>(`/clients/${clientId}/works`);
export const getMissingPapersMessage = (clientId: number) =>
  api<{ text: string; missing_count: number; /** Linked clients whose papers are in the text too. */ also_for: string[] }>(`/clients/${clientId}/missing-papers-message`);
export const getWork = (id: number) => api<Work>(`/works/${id}`);
export const createWork = (clientId: number, workTypeId: number, data: WorkInput) =>
  send<Work>(`/clients/${clientId}/works`, "POST", { ...data, work_type_id: workTypeId });
export const updateWork = (id: number, data: WorkInput) => send<Work>(`/works/${id}`, "PUT", data);
export const setItemStatus = (workId: number, itemId: number, status: ItemStatus) =>
  send<{ work: Work; also_needed_in: AlsoNeeded[] }>(`/works/${workId}/items/${itemId}/status`, "PUT", { status });
export const closeWork = (id: number, evenIfMissing: boolean) => send<Work>(`/works/${id}/close`, "POST", { even_if_missing: evenIfMissing });
export const cancelWork = (id: number) => send<Work>(`/works/${id}/cancel`, "POST");
export const startNextWork = (id: number) => send<Work>(`/works/${id}/next`, "POST");
export const reopenWork = (id: number) => send<Work>(`/works/${id}/reopen`, "POST");
export const planStartMany = (workTypeId: number, repeats: Repeats, period: string) =>
  api<ClientPlan[]>(`/work-types/${workTypeId}/start-many?${new URLSearchParams({ repeats, period })}`);
export const startMany = (workTypeId: number, data: { repeats: Repeats; period: string; target_date: string | null; client_ids: number[] }) =>
  send<StartedMany>(`/work-types/${workTypeId}/start-many`, "POST", data);
