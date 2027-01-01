import { api } from "./client";
import type { Work } from "./works";

/** How the client paid the adviser. The app only notes it; no money moves here. */
export const paymentMethods = ["cash", "bkash", "nagad", "bank", "other"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

/** Amounts are whole taka. */
export type Payment = { id: number; amount: number; paid_on: string; method: PaymentMethod; note: string };
export type PaymentInput = Omit<Payment, "id">;
export type FeeInput = { fee: number | null; discount: number };

export type ClientDue = {
  client_id: number;
  name: string;
  business_name: string;
  archived: boolean;
  due: number;
  works: (Pick<Work, "type_name_bn" | "type_name_en" | "period" | "label" | "due"> & { work_id: number })[];
};

export const setFee = (workId: number, data: FeeInput) => api<Work>(`/works/${workId}/fee`, { method: "PUT", body: JSON.stringify(data) });
export const addPayment = (workId: number, data: PaymentInput) => api<Work>(`/works/${workId}/payments`, { method: "POST", body: JSON.stringify(data) });
export const deletePayment = (workId: number, id: number) => api<Work>(`/works/${workId}/payments/${id}`, { method: "DELETE" });
export const listDues = () => api<ClientDue[]>("/dues");
