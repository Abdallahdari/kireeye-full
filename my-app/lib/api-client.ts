"use client";

import type {
  BlogPost,
  City,
  ComingSoonItem,
  BusinessApprovalStatus,
  Property,
  Report,
  ReportReason,
  ReportStatus,
  Role,
  ListingType,
  User,
} from "./types";

export class ApiClientError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // FormData bodies (file uploads) must let the browser set the multipart
  // Content-Type itself, boundary included.
  const isFormData = init?.body instanceof FormData;

  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
  });

  const body = await res.json().catch(() => null);

  if (!res.ok || !body?.success) {
    throw new ApiClientError(body?.message ?? "Something went wrong. Please try again.", res.status);
  }

  return body.data as T;
}

export function login(email: string, password: string) {
  return request<{ user: User }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  password: string;
  role: Extract<Role, "BUSINESS" | "TENANT">;
}

export function register(input: RegisterInput) {
  return request<{ user: User }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logout() {
  return request<void>("/auth/logout", { method: "POST" });
}

export function fetchMe() {
  return request<{ user: User }>("/auth/me", { method: "GET" });
}

export function forgotPassword(email: string) {
  return request<void>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string, password: string) {
  return request<void>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export function verifyEmail(token: string) {
  return request<void>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export function resendVerification(email: string) {
  return request<void>("/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface ListUsersParams {
  role?: Role;
  businessApproval?: BusinessApprovalStatus;
  page?: number;
  limit?: number;
}

export function listUsers(params: ListUsersParams = {}) {
  const query = new URLSearchParams();
  if (params.role) query.set("role", params.role);
  if (params.businessApproval) query.set("businessApproval", params.businessApproval);
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  const qs = query.toString();

  return request<{ users: User[]; pagination: Pagination }>(`/users${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function getUserListingsCount(id: string) {
  return request<{ count: number }>(`/users/${id}/listings-count`);
}

/** Permanently deletes the account and all of its listings. */
export function deleteUser(id: string) {
  return request<{ deletedListings: number; deletedReports: number }>(`/users/${id}`, { method: "DELETE" });
}

export function updateUserStatus(id: string, isActive: boolean) {
  return request<{ user: User }>(`/users/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
}

export function updateUserRole(id: string, role: Role) {
  return request<{ user: User }>(`/users/${id}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function updateBusinessApproval(id: string, status: Extract<BusinessApprovalStatus, "APPROVED" | "REJECTED">) {
  return request<{ user: User }>(`/users/${id}/business-approval`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

// Exactly one of reportedEmail (report a user) or propertyId (report a listing).
export interface CreateReportInput {
  reportedEmail?: string;
  propertyId?: string;
  reason: ReportReason;
  details: string;
}

export function createReport(input: CreateReportInput) {
  return request<{ report: Report }>("/reports", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export interface ListReportsParams {
  status?: ReportStatus;
  page?: number;
  limit?: number;
}

export function listReports(params: ListReportsParams = {}) {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  const qs = query.toString();

  return request<{ reports: Report[]; pagination: Pagination }>(`/reports${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export function updateReportStatus(id: string, status: ReportStatus) {
  return request<{ report: Report }>(`/reports/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export interface CreatePropertyInput {
  listingType: ListingType;
  city: string;
  neighborhood: string;
  description: string;
  phone: string;
  rooms: number;
  bathrooms: number;
  price: number;
  deposit: number;
  sizeSqm?: number;
  floor?: number;
  furnished?: boolean;
  parking?: boolean;
  location?: { lat: number; lng: number } | null;
  images: File[];
}

export function createProperty(input: CreatePropertyInput) {
  const form = new FormData();
  form.set("listingType", input.listingType);
  form.set("city", input.city);
  form.set("neighborhood", input.neighborhood);
  form.set("description", input.description);
  form.set("phone", input.phone);
  form.set("rooms", String(input.rooms));
  form.set("bathrooms", String(input.bathrooms));
  form.set("price", String(input.price));
  if (input.listingType === "RENT") form.set("deposit", String(input.deposit));
  if (input.sizeSqm !== undefined) form.set("sizeSqm", String(input.sizeSqm));
  if (input.floor !== undefined) form.set("floor", String(input.floor));
  if (input.furnished !== undefined) form.set("furnished", String(input.furnished));
  if (input.parking !== undefined) form.set("parking", String(input.parking));
  if (input.location) {
    form.set("lat", String(input.location.lat));
    form.set("lng", String(input.location.lng));
  }
  input.images.forEach((image) => form.append("images", image));

  return request<{ property: Property }>("/properties", { method: "POST", body: form });
}

export interface ListPropertiesParams {
  listingType?: ListingType;
  city?: string;
  neighborhood?: string;
  minPrice?: number;
  maxPrice?: number;
  minRooms?: number;
  // Admin-only filters (listAllProperties / exportProperties).
  q?: string;
  provider?: string;
  page?: number;
  limit?: number;
}

function propertiesQuery(params: ListPropertiesParams) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `?${qs}` : "";
}

/** Public listings shown on the home page. */
export function listProperties(params: ListPropertiesParams = {}) {
  return request<{ properties: Property[]; pagination: Pagination }>(`/properties${propertiesQuery(params)}`, {
    method: "GET",
  });
}

/** The logged-in business's own listings. */
export function listMyProperties(params: ListPropertiesParams = {}) {
  return request<{ properties: Property[]; pagination: Pagination }>(
    `/properties/mine${propertiesQuery(params)}`,
    { method: "GET" }
  );
}

/** Every listing with full poster details (SUPER_ADMIN only). */
export function listAllProperties(params: ListPropertiesParams = {}) {
  return request<{ properties: Property[]; pagination: Pagination }>(
    `/properties/all${propertiesQuery(params)}`,
    { method: "GET" }
  );
}

/** Fetches a file from the API and triggers a browser download of it. */
async function downloadFile(path: string, fallbackName: string) {
  const res = await fetch(`/api${path}`, { credentials: "include" });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiClientError(body?.message ?? "Unable to export right now.", res.status);
  }

  const disposition = res.headers.get("content-disposition") ?? "";
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Downloads every listing matching the admin filters as an .xlsx file
 * (SUPER_ADMIN only). Resolves once the download starts.
 */
export function exportProperties(params: Omit<ListPropertiesParams, "page" | "limit"> = {}) {
  return downloadFile(`/properties/export${propertiesQuery(params)}`, "listings.xlsx");
}

export function deleteProperty(id: string) {
  return request<void>(`/properties/${id}`, { method: "DELETE" });
}

// ---- Locations (cities and neighborhoods) ----

export function listCities() {
  return request<{ cities: City[] }>("/locations", { method: "GET" });
}

export function createCity(name: string) {
  return request<{ city: City }>("/locations", { method: "POST", body: JSON.stringify({ name }) });
}

export function deleteCity(id: string) {
  return request<void>(`/locations/${id}`, { method: "DELETE" });
}

export function addNeighborhood(cityId: string, name: string) {
  return request<{ city: City }>(`/locations/${cityId}/neighborhoods`, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function removeNeighborhood(cityId: string, name: string) {
  return request<{ city: City }>(`/locations/${cityId}/neighborhoods?name=${encodeURIComponent(name)}`, {
    method: "DELETE",
  });
}

export type ContactTopic = "GENERAL" | "RENTING" | "LISTING" | "SUPPORT";

export interface ContactInput {
  name: string;
  email: string;
  phone?: string;
  topic: ContactTopic;
  message: string;
}

export function sendContactMessage(input: ContactInput) {
  return request<Record<string, never>>("/contact", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// ---- Coming soon slides (home page hero) ----

export interface ComingSoonInput {
  title: string;
  description: string;
  location: string;
  link: string;
  isActive: boolean;
  order: number;
  // Required when creating; optional when editing (replaces the current one).
  image?: File | null;
}

/** Multipart body for admin content forms: `image` is sent as a file, everything else as text. */
function contentForm(input: object) {
  const form = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (key === "image") {
      if (value instanceof File) form.set("image", value);
    } else if (value !== undefined) {
      form.set(key, String(value));
    }
  }
  return form;
}

/** Active slides for the public home page. */
export function listComingSoon() {
  return request<{ items: ComingSoonItem[] }>("/coming-soon", { method: "GET" });
}

/** Every slide, including hidden ones (SUPER_ADMIN only). */
export function listAllComingSoon() {
  return request<{ items: ComingSoonItem[] }>("/coming-soon/all", { method: "GET" });
}

export function createComingSoon(input: ComingSoonInput) {
  return request<{ item: ComingSoonItem }>("/coming-soon", { method: "POST", body: contentForm(input) });
}

export function updateComingSoon(id: string, input: Partial<ComingSoonInput>) {
  return request<{ item: ComingSoonItem }>(`/coming-soon/${id}`, { method: "PATCH", body: contentForm(input) });
}

export function deleteComingSoon(id: string) {
  return request<void>(`/coming-soon/${id}`, { method: "DELETE" });
}

// ---- Blog ----

export interface BlogPostInput {
  title: string;
  excerpt: string;
  content: string;
  isPublished: boolean;
  // A new cover image; on edit, removeImage drops the current one instead.
  image?: File | null;
  removeImage?: boolean;
}

/** Published posts, newest first (no full text). */
export function listBlogPosts(params: { page?: number; limit?: number } = {}) {
  return request<{ posts: BlogPost[]; pagination: Pagination }>(`/blog${propertiesQuery(params)}`, {
    method: "GET",
  });
}

/** Every post, including drafts (SUPER_ADMIN only). */
export function listAllBlogPosts(params: { page?: number; limit?: number } = {}) {
  return request<{ posts: BlogPost[]; pagination: Pagination }>(`/blog/all${propertiesQuery(params)}`, {
    method: "GET",
  });
}

export function createBlogPost(input: BlogPostInput) {
  return request<{ post: BlogPost }>("/blog", { method: "POST", body: contentForm(input) });
}

export function updateBlogPost(id: string, input: Partial<BlogPostInput>) {
  return request<{ post: BlogPost }>(`/blog/posts/${id}`, { method: "PATCH", body: contentForm(input) });
}

export function deleteBlogPost(id: string) {
  return request<void>(`/blog/posts/${id}`, { method: "DELETE" });
}
