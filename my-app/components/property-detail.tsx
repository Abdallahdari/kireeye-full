"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building,
  Car,
  Flag,
  MapPin,
  MessageCircle,
  Phone,
  Ruler,
  Sofa,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Alert } from "@/components/ui/alert";
import { PropertyCard } from "@/components/property-card";
import { PropertyGridSkeleton } from "@/components/property-card-skeleton";
import { useAuth } from "@/components/auth-provider";
import { useLanguage } from "@/components/language-provider";
import * as api from "@/lib/api-client";
import { describeSomaliPhone } from "@/lib/somali-phone";
import { formatDate, formatUsd, isForSale } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Property, ReportReason } from "@/lib/types";

// The map library only runs in the browser and is large, so it loads on its own.
const ListingMap = dynamic(() => import("@/components/map/listing-map").then((m) => m.ListingMap), {
  ssr: false,
  loading: () => <div className="h-[420px] animate-pulse rounded-2xl bg-zinc-100 sm:h-[460px]" />,
});

const SIMILAR_LIMIT = 6;

export function PropertyDetail({ property }: { property: Property }) {
  const { t } = useLanguage();
  const [activeImage, setActiveImage] = useState(0);
  const phone = describeSomaliPhone(property.phone);
  const forSale = isForSale(property);
  const title = t(forSale ? "listings.cardTitleSale" : "listings.cardTitleRent", { count: property.rooms });
  const ownerName = `${property.owner.firstName} ${property.owner.lastName}`;
  const initials = `${property.owner.firstName[0] ?? ""}${property.owner.lastName[0] ?? ""}`.toUpperCase();
  const whatsapp = `https://wa.me/${property.phone.replace(/\D/g, "")}`;
  const yesNo = (v: boolean) => (v ? t("listings.form.yes") : t("listings.form.no"));
  const floorText = (n: number) => (n === 0 ? t("property.groundFloor") : t("property.floorN", { n }));

  // Big icon facts at the top: only what the poster filled in.
  const facts: { icon: LucideIcon; value: string; label: string }[] = [
    { icon: BedDouble, value: String(property.rooms), label: t("listings.form.rooms") },
    { icon: Bath, value: String(property.bathrooms), label: t("listings.form.bathrooms") },
  ];
  if (property.sizeSqm) facts.push({ icon: Ruler, value: `${property.sizeSqm} m²`, label: t("property.size") });
  if (property.floor !== undefined && property.floor !== null)
    facts.push({ icon: Building, value: floorText(property.floor), label: t("property.floor") });
  if (property.furnished !== undefined && property.furnished !== null)
    facts.push({ icon: Sofa, value: yesNo(property.furnished), label: t("listings.form.furnished") });
  if (property.parking !== undefined && property.parking !== null)
    facts.push({ icon: Car, value: yesNo(property.parking), label: t("listings.form.parking") });

  const details: [string, string][] = [
    [t("property.listingNumber"), property._id.slice(-6).toUpperCase()],
    [t("property.category"), forSale ? t("property.categorySale") : t("property.categoryRent")],
    [t("property.listedOn"), formatDate(property.createdAt)],
    [t("property.updatedOn"), formatDate(property.updatedAt)],
    [t("listings.form.city"), property.city],
    [t("listings.form.neighborhood"), property.neighborhood],
  ];
  if (!forSale && property.deposit > 0) details.push([t("listings.depositLabel"), formatUsd(property.deposit)]);

  return (
    <div className="flex-1 px-6 py-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <Link
          href="/properties"
          className="flex w-fit items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("property.backToAll")}
        </Link>

        <div className="grid gap-8 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
            {/* Gallery */}
            <div className="flex flex-col gap-3">
              <div className="relative h-56 overflow-hidden rounded-2xl bg-zinc-100 sm:h-72">
                {/* eslint-disable-next-line @next/next/no-img-element -- served by our own backend via the /api rewrite */}
                <img
                  src={property.images[activeImage]}
                  alt={`${property.neighborhood}, ${property.city} — ${activeImage + 1}`}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <span
                  className={cn(
                    "absolute left-4 top-4 rounded-md px-2.5 py-1 text-xs font-bold tracking-wide text-white",
                    forSale ? "bg-[#0F2A3F]" : "bg-rose-600",
                  )}
                >
                  {forSale ? t("listings.forSale") : t("listings.forRent")}
                </span>
                {property.images.length > 1 && (
                  <span className="absolute bottom-3 right-3 rounded-full bg-zinc-900/70 px-3 py-1 text-xs font-medium text-white">
                    {activeImage + 1}/{property.images.length}
                  </span>
                )}
              </div>
              {property.images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {property.images.map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setActiveImage(i)}
                      aria-label={t("listings.showImage", { n: i + 1 })}
                      aria-pressed={i === activeImage}
                      className={cn(
                        "h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-colors",
                        i === activeImage ? "border-rose-500" : "border-transparent opacity-70 hover:opacity-100"
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Heading */}
            <div>
              <p className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
                {formatUsd(property.price)}
                {!forSale && <span className="text-lg font-medium text-zinc-500"> {t("listings.perMonth")}</span>}
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-600">
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-rose-600" />
                  {property.neighborhood}, {property.city}
                </span>
                {property.location && (
                  <a href="#location" className="font-semibold text-rose-700 hover:text-rose-800">
                    {t("property.viewOnMap")}
                  </a>
                )}
              </p>
              <h1 className="mt-3 text-xl font-semibold text-zinc-900 sm:text-2xl">
                {title} — {property.neighborhood}
              </h1>
              <p className="mt-3 flex items-center gap-2 text-sm font-medium text-zinc-700">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-bold text-zinc-700">
                  {initials}
                </span>
                {ownerName}
              </p>
            </div>

            {/* Facts + details */}
            <div className="rounded-2xl border border-zinc-200 bg-white">
              <div className="grid grid-cols-2 gap-x-4 gap-y-5 p-5 sm:grid-cols-3">
                {facts.map((fact) => (
                  <div key={fact.label} className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-700">
                      <fact.icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-zinc-900">{fact.value}</span>
                      <span className="block truncate text-xs text-zinc-500">{fact.label}</span>
                    </span>
                  </div>
                ))}
              </div>
              <dl className="grid border-t border-zinc-100 px-5 py-2 sm:grid-cols-2 sm:gap-x-8">
                {details.map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-4 border-b border-zinc-100 py-3 text-sm last:border-b-0">
                    <dt className="text-zinc-600">{label}</dt>
                    <dd className="text-right font-semibold text-zinc-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <Card>
              <h2 className="font-semibold text-zinc-900">{t("property.aboutTitle")}</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-zinc-700">{property.description}</p>
            </Card>

            {/* Location + nearby places */}
            <section id="location" className="scroll-mt-28">
              <h2 className="text-lg font-semibold text-zinc-900">{t("property.locationTitle")}</h2>
              <p className="mt-1 text-sm text-zinc-600">
                {property.location ? t("property.locationSubtitle") : t("property.noLocation")}
              </p>
              {property.location && (
                <div className="mt-4">
                  <ListingMap location={property.location} place={`${property.neighborhood}, ${property.city}`} />
                </div>
              )}
            </section>
          </div>

          {/* Contact */}
          <div className="flex flex-col gap-6">
            <Card className="lg:sticky lg:top-28">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold text-zinc-900">{ownerName}</p>
                  <p className="text-sm text-zinc-500">{t("listings.postedBy")}</p>
                </div>
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-lg font-bold text-zinc-700">
                  {initials}
                </span>
              </div>
              <a
                href={`tel:${property.phone}`}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 px-5 py-3 text-sm font-semibold text-white hover:from-rose-700 hover:to-orange-600"
              >
                <Phone className="h-4 w-4" />
                {t("property.call", { phone: phone.formatted })}
              </a>
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 px-5 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
              >
                <MessageCircle className="h-4 w-4" />
                {t("property.whatsapp")}
              </a>
            </Card>

            <ReportListingPanel property={property} />
          </div>
        </div>

        <SimilarListings property={property} />
      </div>
    </div>
  );
}

/** Other listings in the same city, newest first. */
function SimilarListings({ property }: { property: Property }) {
  const { t } = useLanguage();
  const [similar, setSimilar] = useState<Property[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listProperties({ city: property.city, limit: SIMILAR_LIMIT + 1 })
      .then((result) => {
        if (!cancelled) setSimilar(result.properties.filter((p) => p._id !== property._id).slice(0, SIMILAR_LIMIT));
      })
      .catch(() => {
        if (!cancelled) setSimilar([]);
      });
    return () => {
      cancelled = true;
    };
  }, [property._id, property.city]);

  if (similar !== null && similar.length === 0) return null;

  return (
    <section className="border-t border-zinc-100 pt-8">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-xl font-semibold text-zinc-900">{t("property.moreInCity", { city: property.city })}</h2>
        <Link
          href={`/properties?city=${encodeURIComponent(property.city)}`}
          className="shrink-0 text-sm font-semibold text-rose-700 hover:text-rose-800"
        >
          {t("property.seeAll")}
        </Link>
      </div>
      <div className="mt-5">
        {similar === null ? (
          <PropertyGridSkeleton count={3} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((p) => (
              <PropertyCard key={p._id} property={p} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ReportListingPanel({ property }: { property: Property }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("FAKE_LISTING");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Businesses can't report their own listing.
  if (user && user._id === property.owner._id) return null;

  const reasons: { value: ReportReason; label: string }[] = [
    { value: "FAKE_LISTING", label: t("reportForm.reasonFakeListing") },
    { value: "SCAM_OR_FRAUD", label: t("reportForm.reasonScamOrFraud") },
    { value: "SUSPICIOUS_ACTIVITY", label: t("reportForm.reasonSuspiciousActivity") },
    { value: "HARASSMENT", label: t("reportForm.reasonHarassment") },
    { value: "OTHER", label: t("reportForm.reasonOther") },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.createReport({ propertyId: property._id, reason, details });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof api.ApiClientError ? err.message : t("property.reportError"));
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return <Alert variant="success">{t("property.reportSubmitted")}</Alert>;
  }

  if (!user) {
    return (
      <p className="flex items-center justify-center gap-1.5 text-sm text-zinc-500">
        <Flag className="h-4 w-4" />
        <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-medium text-zinc-700 underline">
          {t("property.loginToReport")}
        </Link>
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center justify-center gap-1.5 text-sm font-medium text-zinc-500 hover:text-red-700"
      >
        <Flag className="h-4 w-4" />
        {t("property.reportListing")}
      </button>
    );
  }

  return (
    <Card>
      <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
        <Flag className="h-4 w-4 text-red-600" />
        {t("property.reportListing")}
      </h2>
      <p className="mt-1 text-sm text-zinc-500">{t("property.reportSubtitle")}</p>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
        {error && <Alert variant="error">{error}</Alert>}

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-zinc-700">{t("reportForm.reason")}</span>
          <Select
            size="sm"
            value={reason}
            onChange={(v) => setReason(v as ReportReason)}
            options={reasons}
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-zinc-700">{t("reportForm.details")}</span>
          <textarea
            required
            minLength={10}
            maxLength={1000}
            rows={4}
            placeholder={t("property.reportDetailsPlaceholder")}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
          />
        </label>

        <div className="flex gap-2">
          <Button type="button" variant="secondary" className="flex-1" onClick={() => setOpen(false)} disabled={loading}>
            {t("listings.form.cancel")}
          </Button>
          <Button type="submit" className="flex-1" loading={loading}>
            {t("reportForm.submit")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
