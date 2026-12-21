"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import { Crosshair, Loader2, MapPinned, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/cn";
import { loadMapLibre } from "@/lib/maplibre";
import { MAP_STYLE_URL, circleFeature, cityView, insideSomalia, type LatLng } from "@/lib/map";

// Stop searching once a reading is this precise (metres)…
const PRECISE_M = 20;
// Above this, suggest nudging the pin by hand.
const ACCEPTABLE_M = 50;
const WATCH_MS = 20_000;

type LocationError =
  | "locationBadCoords"
  | "locationReload"
  | "locationSystemOff"
  | "locationOutside"
  | "locationYouAreOutside"
  | "locationDenied"
  | "locationTimeout"
  | "locationUnavailable"
  | "locationUnsupported";

/**
 * Lets a business place the listing on the map: click (or tap) to drop a pin,
 * drag it to adjust, or use the device's location. Optional.
 */
export function LocationPicker({
  city,
  value,
  onChange,
}: {
  city: string;
  value: LatLng | null;
  onChange: (value: LatLng | null) => void;
}) {
  const { t } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const onChangeRef = useRef(onChange);
  // Message key rather than text, so `pick` never changes and map handlers can keep it.
  const [error, setError] = useState<LocationError | null>(null);
  // How precise the last "Use my location" fix was, in metres.
  const [accuracy, setAccuracy] = useState<number | null>(null);
  // While searching: the most precise reading so far.
  const [liveAccuracy, setLiveAccuracy] = useState<number | null>(null);
  // Set when the device's best reading was too rough to place the pin.
  const [roughAccuracy, setRoughAccuracy] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [locating, setLocating] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const pick = useCallback((point: LatLng) => {
    if (!insideSomalia(point)) {
      setError("locationOutside");
      return;
    }
    setError(null);
    onChangeRef.current({ lat: Number(point.lat.toFixed(6)), lng: Number(point.lng.toFixed(6)) });
  }, []);

  // Create the map once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let map: MapLibreMap | null = null;

    (async () => {
      const lib = await loadMapLibre();
      if (cancelled) return;
      libRef.current = lib;
      const view = cityView(city);
      const m = new lib.Map({
        container,
        style: MAP_STYLE_URL,
        center: [view.center.lng, view.center.lat],
        zoom: view.zoom,
        attributionControl: { compact: true },
      });
      map = m;
      mapRef.current = m;
      m.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
      m.on("error", () => {
        if (!m.loaded()) setFailed(true);
      });
      m.on("click", (e) => {
        setAccuracy(null);
        setRoughAccuracy(null);
        pick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });
    })().catch(() => setFailed(true));

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Only on mount: later city changes move the view in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick]);

  // Without a pin, follow the chosen city.
  useEffect(() => {
    if (value || !mapRef.current) return;
    const view = cityView(city);
    mapRef.current.flyTo({ center: [view.center.lng, view.center.lat], zoom: view.zoom });
  }, [city, value]);

  // Keep the marker in step with the value.
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib) return;
    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    let marker = markerRef.current;
    if (!marker) {
      const created = new lib.Marker({ color: "#E11D48", draggable: true });
      created.on("dragend", () => {
        const p = created.getLngLat();
        pick({ lat: p.lat, lng: p.lng });
      });
      markerRef.current = marker = created;
    }
    marker.setLngLat([value.lng, value.lat]).addTo(map);
  }, [value, pick]);


  /**
   * Marks the device's position right away and keeps refining it: the pin moves
   * to every more precise fresh reading (no cached positions) until one is within
   * PRECISE_M or WATCH_MS passes. The blue circle shows the remaining uncertainty.
   */
  function useMyLocation() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setError("locationUnsupported");
      return;
    }
    setError(null);
    setRoughAccuracy(null);
    setLocating(true);
    setLiveAccuracy(null);

    let best: GeolocationPosition | null = null;
    let done = false;
    let firstFix = true;

    const stop = () => {
      done = true;
      navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      setLocating(false);
      setLiveAccuracy(null);
    };

    // Put the pin on a reading and centre the map on it.
    const mark = (pos: GeolocationPosition) => {
      const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const metres = Math.max(1, Math.round(pos.coords.accuracy));
      if (!insideSomalia(point)) {
        stop();
        setAccuracy(null);
        setError("locationYouAreOutside");
        mapRef.current?.flyTo({ center: [point.lng, point.lat], zoom: 12 });
        return;
      }
      setAccuracy(metres);
      pick(point);
      showAccuracy(point, metres);
      const zoom = metres <= 30 ? 18 : metres <= 150 ? 17 : metres <= 600 ? 15 : 14;
      if (firstFix) mapRef.current?.flyTo({ center: [point.lng, point.lat], zoom });
      else mapRef.current?.easeTo({ center: [point.lng, point.lat], zoom, duration: 600 });
      firstFix = false;
    };

    const finish = () => {
      if (done) return;
      stop();
      if (!best) setError("locationTimeout");
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (done) return;
        if (best && pos.coords.accuracy >= best.coords.accuracy) return;
        best = pos;
        setLiveAccuracy(Math.round(pos.coords.accuracy));
        mark(pos);
        if (pos.coords.accuracy <= PRECISE_M) finish();
      },
      (err) => {
        if (done) return;
        if (err.code === err.PERMISSION_DENIED) {
          stop();
          void explainDenied().then(setError);
        } else if (err.code === err.POSITION_UNAVAILABLE && !best) {
          stop();
          setError("locationUnavailable");
        }
        // Timeouts: keep watching until our own deadline.
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: WATCH_MS },
    );
    const timer = setTimeout(finish, WATCH_MS);
  }

  /**
   * "Permission denied" has three different causes; work out which one so the
   * message says what to actually fix.
   */
  async function explainDenied(): Promise<LocationError> {
    // This page was loaded while the site still turned location off: a reload fixes it.
    const policy = (document as Document & { featurePolicy?: { allowsFeature(f: string): boolean } }).featurePolicy;
    if (policy && !policy.allowsFeature("geolocation")) return "locationReload";
    try {
      const { state } = await navigator.permissions.query({ name: "geolocation" });
      // The site is allowed in the browser, so the computer itself said no.
      if (state === "granted") return "locationSystemOff";
    } catch {
      // Permissions API missing: fall through to the browser message.
    }
    return "locationDenied";
  }

  /** Accepts "2.033312, 45.310456" (as copied from Google Maps) or two separate numbers. */
  function applyTyped(text: string) {
    const m = text.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
    if (!m) {
      setError("locationBadCoords");
      return;
    }
    const point = { lat: Number(m[1]), lng: Number(m[2]) };
    if (!insideSomalia(point)) {
      setError("locationOutside");
      return;
    }
    setError(null);
    setRoughAccuracy(null);
    setAccuracy(null);
    clearAccuracy();
    pick(point);
    mapRef.current?.flyTo({ center: [point.lng, point.lat], zoom: 18 });
  }

  // Light circle showing how precise the device's fix was.
  function showAccuracy(point: LatLng, metres: number) {
    const map = mapRef.current;
    if (!map) return;
    const data = { type: "FeatureCollection" as const, features: [circleFeature(point, Math.max(metres, 5), 64)] };
    const source = map.getSource("accuracy") as GeoJSONSource | undefined;
    if (source) {
      source.setData(data);
      return;
    }
    const add = () => {
      if (map.getSource("accuracy")) return;
      map.addSource("accuracy", { type: "geojson", data });
      map.addLayer({ id: "accuracy-fill", type: "fill", source: "accuracy", paint: { "fill-color": "#2563EB", "fill-opacity": 0.12 } });
      map.addLayer({ id: "accuracy-line", type: "line", source: "accuracy", paint: { "line-color": "#2563EB", "line-width": 1.5, "line-opacity": 0.6 } });
    };
    if (map.isStyleLoaded()) add();
    else map.once("load", add);
  }

  function clearAccuracy() {
    const map = mapRef.current;
    setAccuracy(null);
    if (!map?.getSource("accuracy")) return;
    map.removeLayer("accuracy-fill");
    map.removeLayer("accuracy-line");
    map.removeSource("accuracy");
  }

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-zinc-700">
        {t("listings.form.location")} <span className="font-normal text-zinc-500">({t("listings.form.optional")})</span>
      </span>
      <div className="relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
        <div ref={containerRef} className="h-72 w-full cursor-crosshair" />
        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-zinc-50 text-zinc-600">
            <MapPinned className="h-6 w-6 text-zinc-500" />
            {t("property.mapUnavailable")}
          </div>
        )}
        <div className="absolute top-3 left-3 flex gap-2">
          <button
            type="button"
            onClick={useMyLocation}
            disabled={locating}
            className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 shadow-md ring-1 ring-zinc-200 hover:bg-zinc-50 disabled:opacity-60"
          >
            {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5" />}
            {t("listings.form.locationUseMine")}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => {
                clearAccuracy();
                onChange(null);
              }}
              className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 shadow-md ring-1 ring-zinc-200 hover:bg-zinc-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("listings.form.locationRemove")}
            </button>
          )}
        </div>
      </div>
      <span
        role="status"
        className={cn(
          "text-xs",
          error
            ? "text-red-600"
            : !locating && value && accuracy !== null && accuracy > ACCEPTABLE_M
              ? "text-amber-700"
              : "text-zinc-500",
        )}
      >
        {error
          ? t(`listings.form.${error}`)
          : locating
            ? liveAccuracy === null
              ? t("listings.form.locationSearching")
              : t("listings.form.locationImproving", { metres: liveAccuracy })
            : roughAccuracy !== null && !value
              ? t("listings.form.locationTooRough", { metres: roughAccuracy })
              : value && accuracy !== null
                ? accuracy > ACCEPTABLE_M
                  ? t("listings.form.locationFromDeviceRough", { metres: accuracy })
                  : t("listings.form.locationFromDevice", { metres: accuracy })
                : value
                  ? t("listings.form.locationSet")
                  : t("listings.form.locationHint")}
      </span>

      <div className="mt-1 flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-zinc-600">
          {t("listings.form.locationCoords")}{" "}
          <span className="font-mono text-sm font-semibold text-zinc-900">
            {value ? `${value.lat.toFixed(6)}, ${value.lng.toFixed(6)}` : "—"}
          </span>
        </p>
        <div className="flex gap-2">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyTyped(typed);
              }
            }}
            inputMode="decimal"
            aria-label={t("listings.form.locationPasteLabel")}
            placeholder="2.033312, 45.310456"
            className="w-48 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
          />
          <button
            type="button"
            onClick={() => applyTyped(typed)}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            {t("listings.form.locationPasteApply")}
          </button>
        </div>
      </div>
    </div>
  );
}
