import { request } from "@/lib/http";
import { type Envelope, create, getAll } from "./shared";
import type { Complaint, ComplaintPriority, ComplaintStatus } from "@/types/domain";

export interface ComplaintFilter {
  status?: ComplaintStatus | ComplaintStatus[];
}

export async function listComplaints(filter?: ComplaintFilter): Promise<Complaint[]> {
  const all = await getAll<Complaint>("/complaints");
  if (!filter?.status) return all;
  const statuses = Array.isArray(filter.status) ? filter.status : [filter.status];
  return all.filter((c) => statuses.includes(c.status));
}

export interface CreateComplaintInput {
  pool_ref: string;
  title: string;
  description: string;
  priority?: ComplaintPriority;
}

export async function createComplaint(input: CreateComplaintInput): Promise<Complaint> {
  return create<Complaint>("/complaints", { body: input });
}

// The filer's own edit surface.
export async function updateOwnComplaint(
  id: string,
  patch: { title?: string; description?: string; priority?: ComplaintPriority },
): Promise<Complaint> {
  const res = await request<Envelope<Complaint>>(`/complaints/${id}`, { method: "PATCH", body: patch });
  return res.data;
}

// ADMIN's response surface.
export async function respondToComplaint(
  id: string,
  patch: { resolution?: string; status?: ComplaintStatus },
): Promise<Complaint> {
  const res = await request<Envelope<Complaint>>(`/complaints/${id}`, { method: "PATCH", body: patch });
  return res.data;
}
