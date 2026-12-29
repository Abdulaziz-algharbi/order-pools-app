import { request } from "@/lib/http";
import { type Envelope, type Paged, create, getAll, getPage, statusQuery } from "./shared";
import type { Complaint, ComplaintPriority, ComplaintStatus } from "@/types/domain";

export interface ComplaintFilter {
  status?: ComplaintStatus | ComplaintStatus[];
}

// The caller's own, or everyone's in the admin panel (panelScope).
export async function listComplaints(filter?: ComplaintFilter): Promise<Complaint[]> {
  return getAll<Complaint>("/complaints", statusQuery(filter?.status));
}

export async function listComplaintsPage(
  filter: ComplaintFilter,
  page: number,
  limit: number,
): Promise<Paged<Complaint>> {
  return getPage<Complaint>("/complaints", statusQuery(filter.status), page, limit);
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
