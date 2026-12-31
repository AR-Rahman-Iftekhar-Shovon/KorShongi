// Synthetic demo data only. No real client information.
export type Priority = "red" | "orange" | "yellow" | "green";
export type Status = "waiting" | "partly" | "promised" | "needsAdviser" | "ready";
export type Channel = "whatsapp" | "email";
type L = { en: string; bn: string };

export interface FollowUpRow {
  id: string;
  client: string;
  business: L;
  work: L;
  channel: Channel;
  priority: Priority;
  status: Status;
  promisedOn?: string;
  missing: L[];
  received: number;
  total: number;
  daysLeft: number;
}

export interface Approval {
  id: string;
  client: string;
  channel: Channel;
  text: string;
  waitingHours: number;
}

export interface Meeting {
  id: string;
  at: string;
  client: string;
  place: L;
  online: boolean;
}

export interface Reply {
  id: string;
  client: string;
  channel: Channel;
  text: string;
  at: string;
  unread: boolean;
}

export const followUps: FollowUpRow[] = [
  {
    id: "f1",
    client: "Rahim Traders",
    business: { en: "Wholesale rice", bn: "চালের পাইকারি" },
    work: { en: "VAT return, Dec", bn: "ভ্যাট রিটার্ন, ডিসেম্বর" },
    channel: "whatsapp",
    priority: "red",
    status: "needsAdviser",
    missing: [{ en: "Purchase papers", bn: "ক্রয়ের কাগজ" }],
    received: 1,
    total: 2,
    daysLeft: -2,
  },
  {
    id: "f2",
    client: "Karim Store",
    business: { en: "Grocery", bn: "মুদি দোকান" },
    work: { en: "Income tax return", bn: "আয়কর রিটার্ন" },
    channel: "whatsapp",
    priority: "red",
    status: "needsAdviser",
    missing: [
      { en: "Bank statement", bn: "ব্যাংক স্টেটমেন্ট" },
      { en: "Rent agreement", bn: "ভাড়ার চুক্তি" },
      { en: "Utility bills", bn: "ইউটিলিটি বিল" },
    ],
    received: 2,
    total: 5,
    daysLeft: 2,
  },
  {
    id: "f3",
    client: "Shapla Garments",
    business: { en: "Garments", bn: "গার্মেন্টস" },
    work: { en: "VAT return, Dec", bn: "ভ্যাট রিটার্ন, ডিসেম্বর" },
    channel: "email",
    priority: "orange",
    status: "partly",
    missing: [{ en: "Purchase register", bn: "ক্রয়ের রেজিস্টার" }],
    received: 1,
    total: 2,
    daysLeft: 5,
  },
  {
    id: "f4",
    client: "Molla Pharmacy",
    business: { en: "Pharmacy", bn: "ফার্মেসি" },
    work: { en: "Trade licence renewal", bn: "ট্রেড লাইসেন্স নবায়ন" },
    channel: "whatsapp",
    priority: "yellow",
    status: "promised",
    promisedOn: "2027-01-03",
    missing: [{ en: "Old licence copy", bn: "পুরনো লাইসেন্সের কপি" }],
    received: 0,
    total: 1,
    daysLeft: 11,
  },
  {
    id: "f5",
    client: "Green Leaf Restaurant",
    business: { en: "Restaurant", bn: "রেস্তোরাঁ" },
    work: { en: "VAT return, Dec", bn: "ভ্যাট রিটার্ন, ডিসেম্বর" },
    channel: "email",
    priority: "yellow",
    status: "waiting",
    missing: [
      { en: "Sales summary", bn: "বিক্রির সারাংশ" },
      { en: "Utility bills", bn: "ইউটিলিটি বিল" },
    ],
    received: 0,
    total: 2,
    daysLeft: 10,
  },
  {
    id: "f6",
    client: "Nasrin Fabrics",
    business: { en: "Textiles", bn: "কাপড়ের দোকান" },
    work: { en: "VAT return, Dec", bn: "ভ্যাট রিটার্ন, ডিসেম্বর" },
    channel: "whatsapp",
    priority: "green",
    status: "ready",
    missing: [],
    received: 3,
    total: 3,
    daysLeft: 9,
  },
];

export const approvals: Approval[] = [
  {
    id: "a1",
    client: "Dhaka Tiles House",
    channel: "whatsapp",
    text: "আসসালামু আলাইকুম। ডিসেম্বরের ভ্যাট রিটার্নের জন্য বিক্রি আর ক্রয়ের কাগজগুলো ১০ তারিখের মধ্যে পাঠাবেন। ধন্যবাদ।",
    waitingHours: 3,
  },
  {
    id: "a2",
    client: "Green Leaf Restaurant",
    channel: "email",
    text: "Dear Mr. Hasan, please send the December sales summary and the utility bills by 10 January. Thank you.",
    waitingHours: 2,
  },
  {
    id: "a3",
    client: "Shapla Garments",
    channel: "whatsapp",
    text: "রেজিস্টার পাঠানোর জন্য ধন্যবাদ। শুধু ক্রয়ের রেজিস্টারটা বাকি আছে, পাঠিয়ে দেবেন।",
    waitingHours: 1,
  },
];

export const meetings: Meeting[] = [
  { id: "m1", at: "2026-12-31T05:30:00Z", client: "Karim Store", place: { en: "Office", bn: "অফিস" }, online: false },
  { id: "m2", at: "2026-12-31T10:00:00Z", client: "Bismillah Electronics", place: { en: "Google Meet", bn: "গুগল মিট" }, online: true },
];

export const replies: Reply[] = [
  { id: "r1", client: "Molla Pharmacy", channel: "whatsapp", text: "Robibar dibo bhai, ektu busy", at: "2026-12-31T03:12:00Z", unread: true },
  { id: "r2", client: "Green Leaf Restaurant", channel: "email", text: "Re: December papers. Attached the bank statement.", at: "2026-12-31T02:40:00Z", unread: true },
  { id: "r3", client: "Nasrin Fabrics", channel: "whatsapp", text: "Sob pathiye dilam, check kore niben", at: "2026-12-30T12:05:00Z", unread: false },
];

export const stats = {
  attention: { value: 3, delta: 1 },
  approvals: { value: 3, oldestHours: 3 },
  received: { value: 12, lastWeek: 9 },
};
