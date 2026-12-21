"use client";

import { useSyncExternalStore } from "react";
import * as api from "./api-client";
import type { City } from "./types";

/*
 * Cities and their neighborhoods come from the backend (admins manage them under
 * Dashboard → Locations). The list is fetched once per page load and shared by every
 * dropdown; the admin page pushes its edits in with setCities so they show at once.
 */

const EMPTY: City[] = [];
let cache: City[] | null = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function load() {
  if (inflight) return;
  inflight = api
    .listCities()
    .then(({ cities }) => {
      cache = cities;
      emit();
    })
    .catch(() => {
      // Let the next subscriber try again.
      inflight = null;
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!cache) load();
  return () => {
    listeners.delete(listener);
  };
}

/** All cities, sorted by name. Empty until the first fetch finishes. */
export function useCities(): City[] {
  return useSyncExternalStore(
    subscribe,
    () => cache ?? EMPTY,
    () => EMPTY,
  );
}

/** Replaces the shared list (used by the admin Locations page after each change). */
export function setCities(cities: City[]) {
  cache = cities;
  inflight = Promise.resolve();
  emit();
}

/** A city's neighborhoods, or every neighborhood (deduplicated) when no city is given. */
export function neighborhoodsOf(cities: City[], cityName?: string | null): string[] {
  if (cityName) {
    const key = cityName.toLowerCase();
    return cities.find((c) => c.name.toLowerCase() === key)?.neighborhoods ?? [];
  }
  const all = new Map<string, string>();
  for (const city of cities) for (const n of city.neighborhoods) all.set(n.toLowerCase(), n);
  return [...all.values()].sort((a, b) => a.localeCompare(b));
}
