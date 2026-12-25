"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { Check, Copy, Loader2, MapPinned, Navigation2, Send } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { loadMapLibre } from "@/lib/maplibre";
import { cn } from "@/lib/cn";
import {
  MAP_STYLE_URL,
  NEARBY_COLOR,
  NEARBY_KINDS,
  NEARBY_RADIUS_M,
  NEARBY_ZOOM,
  circleFeature,
  directionsUrl,
  distanceMetres,
  formatDistance,
  nearbyKindOf,
  northOf,
  pinUrl,
  walkingMinutes,
  type LatLng,
  type NearbyKind,
  type NearbyPlace,
} from "@/lib/map";

const RINGS = [500, NEARBY_RADIUS_M];
const LIST_LIMIT = 6;

/**
 * The listing's location: a pin with 500 m and 1 km rings, nearby places as
 * coloured dots, and chips under the map to filter them by kind. The exact spot
 * can be sent to someone else, such as a friend or a driver.
 */
export function ListingMap({ location, place }: { location: LatLng; place: string }) {
  const { t } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [places, setPlaces] = useState<NearbyPlace[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState<NearbyKind | "ALL">("ALL");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let map: MapLibreMap | null = null;

    (async () => {
      const maplibregl = await loadMapLibre();
      if (cancelled) return;

      const m = new maplibregl.Map({
        container,
        style: MAP_STYLE_URL,
        center: [location.lng, location.lat],
        zoom: NEARBY_ZOOM,
        minZoom: 5,
        cooperativeGestures: true,
        attributionControl: { compact: true },
      });
      map = m;
      mapRef.current = m;
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      m.addControl(new maplibregl.FullscreenControl(), "top-right");
      m.on("error", () => {
        if (!m.loaded()) setFailed(true);
      });

      new maplibregl.Marker({ color: "#E11D48" }).setLngLat([location.lng, location.lat]).addTo(m);

      // Ring labels ("500 m", "1 km") sit at the top of each ring.
      for (const radius of RINGS) {
        const label = document.createElement("span");
        label.className = "rounded-full bg-white/90 px-1.5 text-[11px] font-semibold text-[#3f6212] shadow-sm";
        label.textContent = formatDistance(radius);
        const top = northOf(location, radius);
        new maplibregl.Marker({ element: label }).setLngLat([top.lng, top.lat]).addTo(m);
      }

      m.on("load", () => {
        if (!map) return;
        map.addSource("rings", {
          type: "geojson",
          data: { type: "FeatureCollection", features: RINGS.map((r) => circleFeature(location, r)) },
        });
        map.addLayer({
          id: "rings",
          type: "line",
          source: "rings",
          paint: { "line-color": "#4d7c0f", "line-width": 1.5, "line-opacity": 0.8 },
        });
        map.addSource("nearby", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        map.addLayer({
          id: "nearby",
          type: "circle",
          source: "nearby",
          paint: {
            "circle-radius": 6,
            "circle-color": ["get", "color"],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
          },
        });

        const popup = new maplibregl.Popup({ closeButton: false, offset: 10 });
        map.on("mouseenter", "nearby", (e) => {
          const f = e.features?.[0];
          if (!map || !f || f.geometry.type !== "Point") return;
          map.getCanvas().style.cursor = "pointer";
          const [lng, lat] = f.geometry.coordinates;
          const p = f.properties as { label: string; distance: string };
          popup.setLngLat([lng, lat]).addTo(map);
          const el = document.createElement("div");
          el.className = "text-xs";
          const strong = document.createElement("strong");
          strong.textContent = p.label;
          el.append(strong, document.createElement("br"), p.distance);
          popup.setDOMContent(el);
        });
        map.on("mouseleave", "nearby", () => {
          if (!map) return;
          map.getCanvas().style.cursor = "";
          popup.remove();
        });

        // Read nearby places from the tiles once they have all loaded.
        map.once("idle", () => {
          if (!map || cancelled) return;
          const seen = new Set<string>();
          const found: NearbyPlace[] = [];
          for (const f of map.querySourceFeatures("openmaptiles", { sourceLayer: "poi" })) {
            if (f.geometry.type !== "Point") continue;
            const props = f.properties as { class?: string; subclass?: string; name?: string; "name:en"?: string };
            const kind = nearbyKindOf(props.class, props.subclass);
            if (!kind) continue;
            const [lng, lat] = f.geometry.coordinates;
            const name = props["name:en"] || props.name || undefined;
            // The same place appears once per tile it touches.
            const key = `${kind}|${name ?? ""}|${lng.toFixed(5)}|${lat.toFixed(5)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const distanceM = distanceMetres(location, { lat, lng });
            if (distanceM <= NEARBY_RADIUS_M) found.push({ kind, name, lat, lng, distanceM });
          }
          found.sort((a, b) => a.distanceM - b.distanceM);
          setPlaces(found);
        });
      });
    })().catch(() => setFailed(true));

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
    };
  }, [location]);

  const kindLabel = useMemo(
    () => (kind: NearbyKind) => t(`property.nearbyKinds.${kind}` as Parameters<typeof t>[0]),
    [t],
  );

  // Keep the dots on the map in step with the chosen chip.
  useEffect(() => {
    const source = mapRef.current?.getSource("nearby") as GeoJSONSource | undefined;
    if (!source || !places) return;
    source.setData({
      type: "FeatureCollection",
      features: places
        .filter((p) => active === "ALL" || p.kind === active)
        .map((p) => ({
          type: "Feature",
          properties: {
            color: NEARBY_COLOR[p.kind],
            label: p.name ?? kindLabel(p.kind),
            distance: `${kindLabel(p.kind)} · ${formatDistance(p.distanceM)}`,
          },
          geometry: { type: "Point", coordinates: [p.lng, p.lat] },
        })),
    });
  }, [places, active, kindLabel]);

  const counts = useMemo(() => {
    const c = {} as Record<NearbyKind, number>;
    for (const p of places ?? []) c[p.kind] = (c[p.kind] ?? 0) + 1;
    return c;
  }, [places]);

  const listed = (places ?? []).filter((p) => active === "ALL" || p.kind === active).slice(0, LIST_LIMIT);

  return (
    <div className="flex flex-col gap-4">
      <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
        <div ref={containerRef} className="h-[420px] w-full sm:h-[460px]" />
        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-zinc-50 text-sm text-zinc-600">
            <MapPinned className="h-6 w-6 text-zinc-500" />
            {t("property.mapUnavailable")}
          </div>
        )}
        <a
          href={directionsUrl(location)}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-900 shadow-md ring-1 ring-zinc-200 transition-colors hover:bg-zinc-50"
        >
          <Navigation2 className="h-4 w-4" />
          {t("property.getDirections")}
        </a>
      </div>

      <ShareLocation location={location} place={place} />

      {places === null && !failed ? (
        <p className="flex items-center gap-2 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("property.nearbyLoading")}
        </p>
      ) : places && places.length === 0 ? (
        <p className="text-sm text-zinc-600">{t("property.nearbyNone")}</p>
      ) : places ? (
        <>
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Chip active={active === "ALL"} onClick={() => setActive("ALL")} color="#16202B">
              {t("property.nearbyAll")} <span className="tabular-nums">{places.length}</span>
            </Chip>
            {NEARBY_KINDS.filter(({ kind }) => counts[kind]).map(({ kind, color, icon: Icon }) => (
              <Chip key={kind} active={active === kind} onClick={() => setActive(kind)} color={color}>
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: color }}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                {kindLabel(kind)} <span className="tabular-nums">{counts[kind]}</span>
              </Chip>
            ))}
          </div>

          <ul className="grid gap-x-6 sm:grid-cols-2">
            {listed.map((p, i) => {
              const meta = NEARBY_KINDS.find((k) => k.kind === p.kind)!;
              return (
                <li key={`${p.kind}-${p.lat}-${p.lng}-${i}`} className="flex items-center gap-3 border-b border-zinc-100 py-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: meta.color }}
                  >
                    <meta.icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-zinc-900">{p.name ?? kindLabel(p.kind)}</span>
                    <span className="block text-xs text-zinc-500">{kindLabel(p.kind)}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm text-zinc-700">
                    {formatDistance(p.distanceM)}
                    <span className="block text-xs text-zinc-500">
                      {t("property.walkMinutes", { count: walkingMinutes(p.distanceM) })}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function ShareLocation({ location, place }: { location: LatLng; place: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const link = pinUrl(location);

  function sendOnWhatsApp() {
    const text = `${place}\n${t("property.shareExactSpot")}: ${link}\n${window.location.origin}${window.location.pathname}`;
    // No number in the address, so WhatsApp asks who to send it to.
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
      window.setTimeout(() => setCopied(null), 2500);
    } catch {
      // Some browsers refuse; show the link so it can be copied by hand.
      setCopied("no");
    }
  }

  const button =
    "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600";

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      <h3 className="font-semibold text-zinc-900">{t("property.shareTitle")}</h3>
      <p className="mt-0.5 text-sm text-zinc-600">{t("property.shareSubtitle")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={sendOnWhatsApp} className={cn(button, "bg-[#16202B] text-white hover:bg-black")}>
          <Send className="h-4 w-4" />
          {t("property.shareWhatsApp")}
        </button>
        <button type="button" onClick={copy} className={cn(button, "border border-zinc-200 text-zinc-800 hover:bg-zinc-50")}>
          {copied === "yes" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          <span aria-live="polite">{copied === "yes" ? t("property.locationCopied") : t("property.copyLocation")}</span>
        </button>
      </div>
      {copied === "no" && <p className="mt-2 text-sm break-all text-zinc-700 select-all">{link}</p>}
    </div>
  );
}

function Chip({
  active,
  onClick,
  color,
  children,
}: {
  active: boolean;
  onClick: () => void;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={active ? { borderColor: color, color } : undefined}
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-full border bg-white py-1.5 pr-4 pl-1.5 text-sm font-semibold transition-colors first:pl-4",
        active ? "border-2" : "border-zinc-200 text-zinc-700 hover:border-zinc-300",
      )}
    >
      {children}
    </button>
  );
}
