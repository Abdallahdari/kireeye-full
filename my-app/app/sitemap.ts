import type { MetadataRoute } from "next";
import { POPULAR_CITIES, SITE_URL } from "@/lib/site";

const INTERNAL_API_URL = process.env.INTERNAL_API_URL ?? "http://localhost:5000";
const PAGE_SIZE = 50; // the backend's maximum
const MAX_PAGES = 40; // up to 2,000 listings

// Built when Google asks for it, not at build time: the API isn't reachable while
// the Docker image is built, which left every listing out of the sitemap.
export const dynamic = "force-dynamic";

async function fetchAll<T>(path: string, key: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    try {
      const res = await fetch(`${INTERNAL_API_URL}${path}?page=${page}&limit=${PAGE_SIZE}`);
      if (!res.ok) break;
      const body = await res.json();
      const batch: T[] = body?.data?.[key] ?? [];
      items.push(...batch);
      if (page >= (body?.data?.pagination?.pages ?? 1)) break;
    } catch {
      break;
    }
  }
  return items;
}

/** Every city on the site, falling back to the popular ones if the API is down. */
async function fetchCityNames(): Promise<string[]> {
  try {
    const res = await fetch(`${INTERNAL_API_URL}/api/locations`);
    if (res.ok) {
      const body = await res.json();
      const names: string[] = (body?.data?.cities ?? []).map((c: { name: string }) => c.name);
      if (names.length > 0) return names;
    }
  } catch {
    // fall through
  }
  return [...POPULAR_CITIES];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [properties, posts, cities] = await Promise.all([
    fetchAll<{ _id: string; updatedAt?: string }>("/api/properties", "properties"),
    fetchAll<{ slug: string; updatedAt?: string; publishedAt?: string }>("/api/blog", "posts"),
    fetchCityNames(),
  ]);

  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/properties`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/properties?type=rent`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/properties?type=sale`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    // One page per city ("guri kiro ah iyo iib ah Muqdisho") and its rent-only page
    // ("guri kiro ah Muqdisho"), spelled exactly like the canonical links on those pages.
    ...cities.flatMap((city) => [
      { url: `${SITE_URL}/properties?${new URLSearchParams({ city })}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.8 },
      { url: `${SITE_URL}/properties?${new URLSearchParams({ city, type: "rent" })}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.7 },
    ]),
    { url: `${SITE_URL}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/about`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/contact`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/register`, changeFrequency: "yearly", priority: 0.4 },
    ...properties.map((p) => ({
      url: `${SITE_URL}/properties/${p._id}`,
      lastModified: p.updatedAt ? new Date(p.updatedAt) : now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...posts.map((post) => ({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: new Date(post.updatedAt ?? post.publishedAt ?? now),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
