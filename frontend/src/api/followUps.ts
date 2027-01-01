import { api } from "./client";
import type { ContactWay, SendingMode } from "./clients";
import type { Work } from "./works";

export type FollowUpStatus = "draft" | "waiting" | "partly_received" | "promised" | "needs_adviser" | "ready_to_check" | "closed" | "paused" | "cancelled";
export type Priority = "red" | "orange" | "yellow" | "green";

export type FollowUp = {
  status: FollowUpStatus;
  /** Why the adviser is needed. */
  reason: "" | "silent" | "replied" | "no_permission" | "no_contact";
  /** null = as the client or the settings say. */
  sending_mode: SendingMode | null;
  gap_days: number;
  max_tries: number;
  tries_used: number;
  next_action_at: string | null;
  promised_on: string | null;
};

export type BoardRow = Pick<Work, "type_name_bn" | "type_name_en" | "period" | "label" | "target_date"> & {
  client_id: number;
  client_name: string;
  channel: ContactWay;
  work_id: number;
  missing: { name_bn: string; name_en: string }[];
  priority: Priority;
  /** null = papers are missing and nobody is chasing them. */
  follow_up: FollowUp | null;
};

export type Plan = { gap_days: number; max_tries: number; sending_mode: SendingMode | null };
export type Sending = { stopped: boolean; /** false = nothing can leave the app yet. */ connected: boolean; sending_mode: SendingMode; gap_days: number; max_tries: number };
export type Preview = { text: string; channel: ContactWay; receiver: string | null; allowed: boolean };

const send = <T>(path: string, method: "POST" | "PUT", body: unknown = {}) => api<T>(path, { method, body: JSON.stringify(body) });

export const getSending = () => api<Sending>("/sending");
export const setStopped = (stopped: boolean) => send<Sending>("/sending", "PUT", { stopped });
export const listFollowUps = () => api<BoardRow[]>("/follow-ups");
export const previewFollowUp = (workId: number) => api<Preview>(`/works/${workId}/follow-up/preview`);
export const startFollowUp = (workId: number, data: Plan & { first_on: string | null }) => send<Work>(`/works/${workId}/follow-up`, "POST", data);
export const changePlan = (workId: number, data: Plan) => send<Work>(`/works/${workId}/follow-up`, "PUT", data);
export const pauseFollowUp = (workId: number) => send<Work>(`/works/${workId}/follow-up/pause`, "POST");
export const resumeFollowUp = (workId: number) => send<Work>(`/works/${workId}/follow-up/resume`, "POST");
export const promiseFollowUp = (workId: number, day: string) => send<Work>(`/works/${workId}/follow-up/promise`, "POST", { promised_on: day });
