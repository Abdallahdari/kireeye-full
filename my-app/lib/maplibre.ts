"use client";

// Loads MapLibre in the browser and points it at the worker file served from
// public/maplibre (copied there by scripts/copy-map-worker.mjs).
let loading: Promise<typeof import("maplibre-gl")> | null = null;

export function loadMapLibre() {
  loading ??= import("maplibre-gl").then((lib) => {
    lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
    return lib;
  });
  return loading;
}
