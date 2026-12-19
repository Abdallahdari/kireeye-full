"use client";

import Link from "next/link";
import { useState } from "react";
import { Mail, MapPin, Phone, UserCircle } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { describeSomaliPhone } from "@/lib/somali-phone";
import { formatDate, formatUsd, isForSale } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Property } from "@/lib/types";

export function PropertyCard({
  property,
  showContact = false,
  showOwnerEmail,
  actions,
}: {
  property: Property;
  // The poster's name and phone only show on the single listing page and in
  // the dashboards — public listing grids leave them out.
  showContact?: boolean;
  // Admin view: the owner's email is only returned by the admin endpoint.
  showOwnerEmail?: boolean;
  actions?: React.ReactNode;
}) {
  const { t } = useLanguage();
  const forSale = isForSale(property);
  const images = property.images;
  // Pointing across the photo flips through the listing's images, like the bars at its bottom show.
  const [activeImage, setActiveImage] = useState(0);
  const cover = images[activeImage] ?? images[0];
  // Pulse placeholder until the first image has downloaded; later images swap in without it.
  const [firstLoaded, setFirstLoaded] = useState(false);
  const phone = describeSomaliPhone(property.phone);
  const href = `/properties/${property._id}`;
  const title = t(forSale ? "listings.cardTitleSale" : "listings.cardTitleRent", { count: property.rooms });

  function handlePointerMove(e: React.PointerEvent<HTMLAnchorElement>) {
    if (images.length < 2 || e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const index = Math.min(images.length - 1, Math.floor(((e.clientX - rect.left) / rect.width) * images.length));
    if (index !== activeImage) setActiveImage(index);
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-shadow hover:shadow-[0_12px_30px_-16px_rgba(15,42,63,0.35)]">
      <Link
        href={href}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setActiveImage(0)}
        className={cn(
          "relative block aspect-[16/9] overflow-hidden bg-zinc-100",
          cover && !firstLoaded && "animate-pulse bg-zinc-200/80 motion-reduce:animate-none",
        )}
      >
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- served by our own backend via the /api rewrite
          <img
            src={cover}
            alt={`${property.neighborhood}, ${property.city}`}
            className={cn(
              "absolute inset-0 h-full w-full object-cover transition-opacity duration-500",
              firstLoaded ? "opacity-100" : "opacity-0",
            )}
            loading="lazy"
            // Cached images can finish before React attaches onLoad, so also check on mount.
            ref={(img) => {
              if (img?.complete && img.naturalWidth > 0) setFirstLoaded(true);
            }}
            onLoad={() => setFirstLoaded(true)}
            onError={() => setFirstLoaded(true)}
          />
        )}
        <span
          className={cn(
            "absolute left-3 top-3 rounded-md px-2 py-0.5 text-xs font-bold tracking-wide",
            forSale ? "bg-[#0F2A3F] text-white" : "bg-rose-600 text-white",
          )}
        >
          {forSale ? t("listings.forSale") : t("listings.forRent")}
        </span>
        {images.length > 1 && (
          <span aria-hidden className="absolute inset-x-3 bottom-2.5 flex gap-1.5">
            {images.map((src, i) => (
              <span
                key={src}
                className={cn(
                  "h-[3px] flex-1 rounded-full transition-colors",
                  i === activeImage ? "bg-white" : "bg-white/45",
                )}
              />
            ))}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <Link
          href={href}
          className="line-clamp-2 min-h-[2.75rem] font-semibold leading-snug text-zinc-900 hover:text-rose-700"
        >
          {title} — {property.neighborhood}
        </Link>
        <p className="mt-4 truncate text-sm text-zinc-600">
          {property.neighborhood}, {property.city}
        </p>
        <p className="mt-1.5 truncate text-sm text-zinc-600">
          {t("listings.roomsCount", { count: property.rooms })} · {t("listings.bathroomsCount", { count: property.bathrooms })} ·{" "}
          {formatDate(property.createdAt)}
        </p>
        <p className="mt-3 text-xl font-bold tracking-tight text-zinc-900">
          {formatUsd(property.price)}
          {!forSale && <span className="text-sm font-medium text-zinc-500"> {t("listings.perMonth")}</span>}
        </p>

        {showContact ? (
          <div className="mt-3 flex flex-col gap-1.5 rounded-xl bg-zinc-50 p-3 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{t("listings.postedBy")}</p>
            <p className="flex items-center gap-1.5 font-medium text-zinc-900">
              <UserCircle className="h-4 w-4 text-zinc-400" />
              {property.owner.firstName} {property.owner.lastName}
            </p>
            <a href={`tel:${property.phone}`} className="flex items-center gap-1.5 text-rose-700 hover:text-rose-800">
              <Phone className="h-4 w-4" />
              {phone.formatted}
              {phone.provider && <span className="text-xs text-zinc-500">· {phone.provider}</span>}
            </a>
            {showOwnerEmail && property.owner.email && (
              <p className="flex items-center gap-1.5 text-zinc-600">
                <Mail className="h-4 w-4 text-zinc-400" />
                {property.owner.email}
              </p>
            )}
            {showOwnerEmail && property.owner.city && (
              <p className="flex items-center gap-1.5 text-zinc-600">
                <MapPin className="h-4 w-4 text-zinc-400" />
                {t("listings.ownerCity", { city: property.owner.city })}
              </p>
            )}
            <p className="text-xs text-zinc-400">
              {t("listings.postedOn", { date: new Date(property.createdAt).toLocaleDateString() })}
            </p>
          </div>
        ) : null}

        {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </article>
  );
}
