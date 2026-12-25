"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { PropertyCard } from "@/components/property-card";
import { BlogCard } from "@/components/blog-card";
import { PropertyGridSkeleton } from "@/components/property-card-skeleton";
import { ComingSoonSlider } from "@/components/coming-soon-slider";
import { HomeMap } from "@/components/map/home-map";
import { HowItWorks } from "@/components/how-it-works";
import { EmptyState } from "@/components/ui/empty-state";
import * as api from "@/lib/api-client";
import type { BlogPost, ComingSoonItem, Property } from "@/lib/types";

const FEATURED_LIMIT = 6;
const BLOG_LIMIT = 3;

export default function Home() {
  const { t } = useLanguage();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [slides, setSlides] = useState<ComingSoonItem[]>([]);
  const [posts, setPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    let cancelled = false;
    // Both sections are optional extras: on failure they simply stay hidden.
    api
      .listComingSoon()
      .then(({ items }) => {
        if (!cancelled) setSlides(items);
      })
      .catch(() => undefined);
    api
      .listBlogPosts({ limit: BLOG_LIMIT })
      .then(({ posts }) => {
        if (!cancelled) setPosts(posts);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .listProperties({ limit: FEATURED_LIMIT })
      .then((result) => {
        if (!cancelled) setProperties(result.properties);
      })
      .catch(() => {
        // Leave the section on its empty state if listings can't load.
      })
      .finally(() => {
        if (!cancelled) setLoadingListings(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const ownerFacts = [
    { title: t("home.ownersFact1Title"), body: t("home.ownersFact1Body") },
    { title: t("home.ownersFact2Title"), body: t("home.ownersFact2Body") },
  ];

  const steps = [
    { title: t("home.step1Title"), description: t("home.step1Body") },
    { title: t("home.step2Title"), description: t("home.step2Body") },
    { title: t("home.step3Title"), description: t("home.step3Body") },
  ];

  return (
    <div className="flex flex-1 flex-col">
      {/* useSearchParams inside HomeMap needs a Suspense boundary. */}
      <Suspense fallback={<div className="h-[560px] bg-zinc-100" />}>
        <HomeMap />
      </Suspense>

      {slides.length > 0 && (
        <section className="px-6 pt-4">
          <div className="mx-auto flex max-w-6xl justify-center">
            <ComingSoonSlider items={slides} />
          </div>
        </section>
      )}

      <section className="px-6 py-16">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-2xl font-semibold text-zinc-900">{t("home.featured")}</h2>
            <Link href="/properties" className="text-sm font-semibold text-rose-600 hover:text-rose-700">
              {t("home.viewAll")} →
            </Link>
          </div>
          {loadingListings ? (
            <PropertyGridSkeleton count={3} className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" />
          ) : properties.length === 0 ? (
            <EmptyState
              className="mt-8"
              icon={Building2}
              title={t("home.noListings")}
              description={t("home.noListingsBody")}
              action={
                <Link
                  href="/register"
                  className="rounded-full bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
                >
                  {t("home.ctaButton")}
                </Link>
              }
            />
          ) : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {properties.map((property) => (
                <PropertyCard key={property._id} property={property} />
              ))}
            </div>
          )}
        </div>
      </section>

      <HowItWorks steps={steps} />

      {posts.length > 0 && (
        <section className="px-6 py-16">
          <div className="mx-auto max-w-6xl">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-zinc-900">{t("home.blogTitle")}</h2>
                <p className="mt-1 text-sm text-zinc-500">{t("home.blogSubtitle")}</p>
              </div>
              <Link href="/blog" className="shrink-0 text-sm font-semibold text-rose-600 hover:text-rose-700">
                {t("home.viewAll")} →
              </Link>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => (
                <BlogCard key={post._id} post={post} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section aria-labelledby="owners-title" className="bg-[#F3F5F7] px-6 py-20 sm:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[5fr_7fr] lg:gap-20">
          {/* The arch echoes the logo's doorway: the one decorative gesture on this section. */}
          <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-t-full bg-[#DFE4EA] lg:max-w-none">
            <Image
              src="/hero/hero-3.jpg"
              alt=""
              fill
              sizes="(min-width: 1024px) 40vw, 384px"
              className="object-cover"
            />
          </div>

          <div>
            <h2 id="owners-title" className="max-w-xl text-3xl font-semibold tracking-[-0.02em] text-[#16202B] sm:text-4xl">
              {t("home.ctaTitle")}
            </h2>
            <p className="mt-4 max-w-lg leading-relaxed text-[#4A5868]">{t("home.ctaSubtitle")}</p>

            <dl className="mt-10 divide-y divide-[#D9DFE6] border-y border-[#D9DFE6]">
              {ownerFacts.map((fact) => (
                <div key={fact.title} className="grid gap-1 py-5 sm:grid-cols-[15rem_1fr] sm:gap-8">
                  <dt className="font-semibold text-[#16202B]">{fact.title}</dt>
                  <dd className="text-sm leading-relaxed text-[#4A5868]">{fact.body}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="rounded-full bg-rose-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
              >
                {t("home.ctaButton")}
              </Link>
              <Link
                href="/contact#faq"
                className="rounded-full border border-[#16202B]/20 px-6 py-3 text-sm font-semibold text-[#16202B] transition-colors hover:border-[#16202B]/40 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16202B]"
              >
                {t("home.ownersFaq")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
