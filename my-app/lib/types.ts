export type Role = "SUPER_ADMIN" | "BUSINESS" | "TENANT";

export type BusinessApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  // null for accounts created before cities were collected at registration.
  city: string | null;
  role: Role;
  businessApproval: BusinessApprovalStatus | null;
  isEmailVerified: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ReportReason = "SCAM_OR_FRAUD" | "HARASSMENT" | "SUSPICIOUS_ACTIVITY" | "FAKE_LISTING" | "OTHER";

export type ReportStatus = "OPEN" | "RESOLVED" | "DISMISSED";

export interface ReportUserSummary {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
}

export interface ReportPropertySummary {
  _id: string;
  city: string;
  neighborhood: string;
  images: string[];
}

export interface Report {
  _id: string;
  reporter: ReportUserSummary;
  reportedUser: ReportUserSummary;
  // Set for listing reports; null for user reports, or if the listing was since deleted.
  property?: ReportPropertySummary | null;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PropertyOwnerSummary {
  _id: string;
  firstName: string;
  lastName: string;
  phone: string;
  // Only included in the admin listing.
  email?: string;
  city?: string | null;
  role?: Role;
  isActive?: boolean;
}

// RENT: price is monthly rent. SALE: price is the asking price (no deposit).
export type ListingType = "RENT" | "SALE";

export interface Property {
  _id: string;
  owner: PropertyOwnerSummary;
  // Missing on listings created before sales existed; those are rentals.
  listingType?: ListingType;
  city: string;
  neighborhood: string;
  description: string;
  phone: string;
  rooms: number;
  bathrooms: number;
  // US dollars: monthly rent (or sale price) and one-off security deposit (0 for sales).
  price: number;
  deposit: number;
  images: string[];
  // Optional details; older listings have none of them.
  sizeSqm?: number;
  floor?: number;
  furnished?: boolean;
  parking?: boolean;
  // Map pin set by the poster.
  location?: { lat: number; lng: number };
  createdAt: string;
  updatedAt: string;
}

// A city on the admin-managed list, with the neighborhoods suggested for it.
export interface City {
  _id: string;
  name: string;
  neighborhoods: string[];
}

// A slide in the home page hero's "Coming soon" slider, managed by admins.
export interface ComingSoonItem {
  _id: string;
  title: string;
  description: string;
  location: string;
  // Internal path ("/properties") or http(s) URL; empty for no button.
  link: string;
  image: string;
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface BlogAuthor {
  _id: string;
  firstName: string;
  lastName: string;
}

export interface BlogPost {
  _id: string;
  title: string;
  slug: string;
  excerpt: string;
  // Plain text, blank lines between paragraphs. Left out of the public list.
  content?: string;
  coverImage: string | null;
  author: BlogAuthor | null;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
