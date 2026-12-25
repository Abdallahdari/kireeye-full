"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { ArrowLeft, ArrowRight, ChevronRight, MapPin } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import * as api from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatUsd, isForSale } from "@/lib/format";
import { useCities } from "@/lib/locations";
import { loadMapLibre } from "@/lib/maplibre";
import { MAP_STYLE_URL, cityView, type LatLng } from "@/lib/map";
import { POPULAR_CITIES } from "@/lib/site";
import type { Property } from "@/lib/types";

// The API returns 50 listings at most per request.
const PAGE_SIZE = 50;
const MAX_PAGES = 10;
const PANEL_WIDTH = 380;

type TypeFilter = "all" | "rent" | "sale";

interface CitySummary {
  name: string;
  center: LatLng | null;
  homes: Property[];
}

const compactUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** "$250", or "$45K" for the large sale prices that wouldn't fit on a pin. */
const pinPrice = (price: number) => (price >= 10_000 ? compactUsd.format(price) : formatUsd(price));

function centerOf(name: string, homes: Property[]): LatLng | null {
  const view = cityView(name);
  if (view.zoom === 13) return view.center;
  // A city added by an admin: place it from the pins of its own listings.
  return homes.find((home) => home.location)?.location ?? null;
}

/** Sidebar is beside the map on large screens and below it on small ones. */
const sidePadding = () => (window.matchMedia("(min-width: 1024px)").matches ? PANEL_WIDTH : 0);

/**
 * The home page hero: a map of Somalia with a marker per city. Choosing a city
 * zooms in, drops a price pin per listing and lists the homes beside the map.
 */
export function HomeMap() {
  const { t } = useLanguage();
  const cities = useCities();
  const searchParams = useSearchParams();

  const [homes, setHomes] = useState<Property[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selected, setSelected] = useState(() => searchParams.get("city") ?? "");
  const [type, setType] = useState<TypeFilter>("all");
  const [hovered, setHovered] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const pinsRef = useRef(new Map<string, HTMLElement>());
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all: Property[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const result = await api.listProperties({ page, limit: PAGE_SIZE });
        all.push(...result.properties);
        if (page >= result.pagination.pages) break;
      }
      if (!cancelled) setHomes(all);
    })().catch(() => {
      if (cancelled) return;
      setLoadFailed(true);
      setHomes([]);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Keeps the chosen city in the address, so "back" from a listing returns to it.
  function selectCity(name: string) {
    setSelected(name);
    setHovered(null);
    window.history.replaceState(null, "", name ? `/?city=${encodeURIComponent(name)}` : "/");
  }

  const summaries = useMemo<CitySummary[]>(() => {
    const byCity = new Map<string, { name: string; homes: Property[] }>();
    for (const city of cities) byCity.set(city.name.toLowerCase(), { name: city.name, homes: [] });
    for (const home of homes ?? []) {
      if (type !== "all" && isForSale(home) !== (type === "sale")) continue;
      const key = home.city.toLowerCase();
      const entry = byCity.get(key) ?? { name: home.city, homes: [] };
      entry.homes.push(home);
      byCity.set(key, entry);
    }
    return [...byCity.values()]
      .map((c) => ({ ...c, center: centerOf(c.name, c.homes) }))
      .sort((a, b) => b.homes.length - a.homes.length || a.name.localeCompare(b.name));
  }, [cities, homes, type]);

  // Cities with something to show, plus the big ones so the country never looks blank.
  const visibleCities = useMemo(
    () => summaries.filter((c) => c.homes.length > 0 || (POPULAR_CITIES as readonly string[]).includes(c.name)),
    [summaries],
  );

  const current = selected ? summaries.find((c) => c.name.toLowerCase() === selected.toLowerCase()) : undefined;
  const cityHomes = useMemo(() => current?.homes ?? [], [current]);
  const center = current?.center ?? null;
  const centerKey = center ? `${center.lat},${center.lng}` : "";

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let map: MapLibreMap | null = null;

    (async () => {
      const maplibregl = await loadMapLibre();
      if (cancelled) return;
      libRef.current = maplibregl;
      const m = new maplibregl.Map({
        container,
        style: MAP_STYLE_URL,
        bounds: [
          [41, -1],
          [51.5, 12],
        ],
        fitBoundsOptions: { padding: { top: 40, bottom: 40, right: 40, left: 40 + sidePadding() } },
        minZoom: 3.5,
        cooperativeGestures: true,
        attributionControl: { compact: true },
      });
      map = m;
      mapRef.current = m;
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      m.on("error", () => {
        if (!m.loaded()) setMapFailed(true);
      });
      setMapReady(true);
    })().catch(() => setMapFailed(true));

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  // Move the camera when the chosen city changes (or its listings finish loading).
  const wasSelected = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = libRef.current;
    if (!mapReady || !map || !maplibregl) return;
    const left = sidePadding();

    if (!center) {
      if (!wasSelected.current) return;
      wasSelected.current = false;
      map.fitBounds(
        [
          [41, -1],
          [51.5, 12],
        ],
        { padding: { top: 40, bottom: 40, right: 40, left: 40 + left } },
      );
      return;
    }

    wasSelected.current = true;
    // An animation started before the map has loaded gets cut off, so jump there instead.
    const animate = map.loaded();
    const pinned = cityHomes.flatMap((home) => (home.location ? [home.location] : []));
    if (pinned.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      for (const p of pinned) bounds.extend([p.lng, p.lat]);
      map.fitBounds(bounds, { padding: { top: 80, bottom: 80, right: 80, left: 80 + left }, maxZoom: 14, animate });
    } else {
      const target = pinned[0] ?? center;
      map.flyTo({ center: [target.lng, target.lat], zoom: 13, offset: [left / 2, 0], animate });
    }
    // `centerKey` stands in for `center`, which is a new object on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, centerKey, cityHomes]);

  // City markers on the country view, price pins once a city is chosen.
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = libRef.current;
    if (!mapReady || !map || !maplibregl) return;
    const markers: Marker[] = [];
    const pins = pinsRef.current;
    pins.clear();

    if (!current) {
      // Added smallest first, so the busiest city is drawn on top where they crowd.
      for (const city of [...visibleCities].reverse()) {
        if (!city.center) continue;
        const el = document.createElement("button");
        el.type = "button";
        el.className = cn(
          "flex cursor-pointer items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-sm font-semibold shadow-md ring-1 transition-shadow hover:z-10 hover:shadow-lg",
          city.homes.length ? "bg-white text-[#16202B] ring-black/10" : "bg-white/85 text-zinc-500 ring-black/5",
        );
        const count = document.createElement("span");
        count.className = cn(
          "flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs tabular-nums text-white",
          city.homes.length ? "bg-rose-600" : "bg-zinc-400",
        );
        count.textContent = String(city.homes.length);
        el.append(count, city.name);
        el.addEventListener("click", () => selectCity(city.name));
        markers.push(new maplibregl.Marker({ element: el }).setLngLat([city.center.lng, city.center.lat]).addTo(map));
      }
    } else {
      for (const home of cityHomes) {
        if (!home.location) continue;
        const el = document.createElement("a");
        el.href = `/properties/${home._id}`;
        el.className =
          "block rounded-full bg-[#16202B] px-2.5 py-1 text-xs font-bold text-white shadow-md ring-2 ring-white transition-colors hover:z-10 hover:bg-rose-600 data-[active=true]:z-10 data-[active=true]:bg-rose-600";
        el.textContent = pinPrice(home.price);
        el.setAttribute("aria-label", `${formatUsd(home.price)}, ${home.neighborhood}`);
        el.addEventListener("mouseenter", () => setHovered(home._id));
        el.addEventListener("mouseleave", () => setHovered(null));
        pins.set(home._id, el);
        markers.push(new maplibregl.Marker({ element: el }).setLngLat([home.location.lng, home.location.lat]).addTo(map));
      }
    }

    return () => {
      for (const marker of markers) marker.remove();
    };
  }, [mapReady, current, cityHomes, visibleCities]);

  useEffect(() => {
    pinsRef.current.forEach((el, id) => el.setAttribute("data-active", String(id === hovered)));
  }, [hovered]);

  const unpinned = cityHomes.filter((home) => !home.location).length;
  const tabs: { value: TypeFilter; label: string }[] = [
    { value: "all", label: t("properties.typeAll") },
    { value: "rent", label: t("properties.typeRent") },
    { value: "sale", label: t("properties.typeSale") },
  ];

  return (
    <section className="relative flex flex-col border-b border-zinc-200 lg:block lg:h-[clamp(500px,calc(100svh-6.5rem),780px)]">
      <div className="relative h-[55svh] min-h-[340px] bg-[#E8ECEF] lg:absolute lg:inset-0 lg:h-auto">
        {/* MapLibre sets position: relative on its container, so size it with h-full. */}
        <div ref={containerRef} className="h-full w-full" />
        {mapFailed && (
          <p className="absolute inset-0 flex items-center justify-center bg-zinc-50 px-6 text-sm text-zinc-600 lg:pl-[380px]">
            {t("property.mapUnavailable")}
          </p>
        )}
      </div>

      <div className="flex flex-col bg-white lg:absolute lg:top-4 lg:bottom-4 lg:left-4 lg:w-[360px] lg:overflow-hidden lg:rounded-2xl lg:shadow-[0_20px_50px_-20px_rgba(15,42,63,0.45)] lg:ring-1 lg:ring-black/5">
        <div className={cn("border-b border-zinc-100", current ? "p-3" : "p-5")}>
          <h1 className={cn("text-2xl font-semibold leading-tight tracking-tight text-[#16202B]", current && "sr-only")}>{t("home.mapTitle")}</h1>
          {!current && <p className="mt-1.5 text-sm text-zinc-600">{t("home.mapSubtitle")}</p>}
          <div role="group" aria-label={t("properties.typeLabel")} className={cn("grid grid-cols-3 gap-1 rounded-full bg-zinc-100 p-1", !current && "mt-4")}>
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={type === tab.value}
                onClick={() => setType(tab.value)}
                className={cn(
                  "rounded-full py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-rose-600",
                  type === tab.value ? "bg-[#16202B] text-white" : "text-zinc-600 hover:text-zinc-900",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[28rem] overflow-y-auto lg:max-h-none lg:min-h-0 lg:flex-1">
          {homes === null ? (
            <div role="status" aria-busy className="flex flex-col gap-3 p-5">
              {Array.from({ length: 4 }, (_, i) => (
                <span key={i} className="block h-12 animate-pulse rounded-xl bg-zinc-100 motion-reduce:animate-none" />
              ))}
            </div>
          ) : loadFailed ? (
            <p className="p-5 text-sm text-zinc-600">{t("listings.errorLoad")}</p>
          ) : !current ? (
            <ul className="p-2">
              {visibleCities.map((city) => (
                <li key={city.name}>
                  <button
                    type="button"
                    onClick={() => selectCity(city.name)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-rose-600"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-[#16202B]">
                      <MapPin className="h-[18px] w-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-[#16202B]">{city.name}</span>
                      <span className="block text-xs text-zinc-500">
                        {city.homes.length
                          ? t("home.mapAvailable", { count: city.homes.length })
                          : t("home.mapNone")}
                      </span>
                    </span>
                    {city.homes.length > 0 && (
                      <span className="shrink-0 text-right text-xs text-zinc-500">
                        {t("home.mapFrom")}
                        <span className="block text-sm font-bold text-[#16202B]">
                          {pinPrice(Math.min(...city.homes.map((h) => h.price)))}
                        </span>
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-3">
              <button
                type="button"
                onClick={() => selectCity("")}
                className="flex items-center gap-1.5 px-2 py-1 text-sm font-medium text-zinc-600 hover:text-zinc-900"
              >
                <ArrowLeft className="h-4 w-4" />
                {t("home.mapAllCities")}
              </button>
              <h2 className="mt-2 px-2 text-lg font-semibold text-[#16202B]">{current.name}</h2>
              <p className="px-2 text-sm text-zinc-500">
                {cityHomes.length ? t("home.mapAvailable", { count: cityHomes.length }) : t("home.mapNoneInCity")}
              </p>

              <ul className="mt-3 flex flex-col gap-1">
                {cityHomes.map((home) => (
                  <li key={home._id}>
                    <Link
                      href={`/properties/${home._id}`}
                      onMouseEnter={() => setHovered(home._id)}
                      onMouseLeave={() => setHovered(null)}
                      className={cn(
                        "flex gap-3 rounded-xl p-2 transition-colors focus-visible:outline-2 focus-visible:outline-rose-600",
                        hovered === home._id ? "bg-zinc-100" : "hover:bg-zinc-50",
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- served by our own backend via the /api rewrite */}
                      <img
                        src={home.images[0]}
                        alt=""
                        loading="lazy"
                        className="h-20 w-24 shrink-0 rounded-lg bg-zinc-100 object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-[#16202B]">
                          {formatUsd(home.price)}
                          {!isForSale(home) && (
                            <span className="text-xs font-medium text-zinc-500"> {t("listings.perMonth")}</span>
                          )}
                        </span>
                        <span className="block truncate text-sm text-zinc-700">{home.neighborhood}</span>
                        <span className="block truncate text-xs text-zinc-500">
                          {t("listings.roomsCount", { count: home.rooms })} ·{" "}
                          {t("listings.bathroomsCount", { count: home.bathrooms })}
                        </span>
                        <span className={cn("text-xs font-semibold", isForSale(home) ? "text-[#0F2A3F]" : "text-rose-600")}>
                          {isForSale(home) ? t("listings.forSale") : t("listings.forRent")}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {unpinned > 0 && <p className="mt-3 px-2 text-xs text-zinc-500">{t("home.mapUnpinned", { count: unpinned })}</p>}
            </div>
          )}
        </div>

        <Link
          href={current ? `/properties?city=${encodeURIComponent(current.name)}` : "/properties"}
          className="flex items-center justify-center gap-2 border-t border-zinc-100 py-3.5 text-sm font-semibold text-rose-600 hover:bg-zinc-50"
        >
          {t("home.browseProperties")}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
