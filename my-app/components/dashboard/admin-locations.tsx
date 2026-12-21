"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Loader2, MapPin, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useLanguage } from "@/components/language-provider";
import * as api from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { setCities as shareCities } from "@/lib/locations";
import type { City } from "@/lib/types";

const inputClass =
  "h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 outline-none transition-[border-color,box-shadow] placeholder:text-zinc-400 hover:border-zinc-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-100";

function sortCities(list: City[]) {
  return [...list].sort((a, b) => a.name.localeCompare(b.name));
}

/** Small "type a name + Add" form used for both cities and neighborhoods. */
function AddForm({
  placeholder,
  buttonLabel,
  onAdd,
}: {
  placeholder: string;
  buttonLabel: string;
  onAdd: (name: string) => Promise<boolean>;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) return;
    setSaving(true);
    const ok = await onAdd(trimmed);
    setSaving(false);
    if (ok) setName("");
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={placeholder}
        minLength={2}
        maxLength={80}
        required
        className={inputClass}
      />
      <Button type="submit" loading={saving} className="h-11 shrink-0 rounded-xl">
        {!saving && <Plus className="h-4 w-4" />}
        {buttonLabel}
      </Button>
    </form>
  );
}

export function AdminLocations() {
  const { t } = useLanguage();
  const [cities, setCityList] = useState<City[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listCities()
      .then(({ cities }) => {
        if (!cancelled) setCityList(cities);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof api.ApiClientError ? err.message : t("locations.errorLoad"));
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  /** Updates this page and every city dropdown on the site. */
  function update(next: City[]) {
    const sorted = sortCities(next);
    setCityList(sorted);
    shareCities(sorted);
  }

  function fail(err: unknown) {
    setSuccess(null);
    setError(err instanceof api.ApiClientError ? err.message : t("locations.errorGeneric"));
  }

  const list = cities ?? [];
  const selected = list.find((c) => c._id === selectedId) ?? list[0] ?? null;
  const q = query.trim().toLowerCase();
  const visible = q ? list.filter((c) => c.name.toLowerCase().includes(q)) : list;

  function select(id: string) {
    setSelectedId(id);
    setConfirmDelete(false);
  }

  async function addCity(name: string) {
    setError(null);
    try {
      const { city } = await api.createCity(name);
      update([...list, city]);
      select(city._id);
      setQuery("");
      setSuccess(t("locations.cityAdded", { name: city.name }));
      return true;
    } catch (err) {
      fail(err);
      return false;
    }
  }

  async function deleteSelected() {
    if (!selected) return;
    setError(null);
    setDeleting(true);
    try {
      await api.deleteCity(selected._id);
      update(list.filter((c) => c._id !== selected._id));
      setSelectedId(null);
      setConfirmDelete(false);
      setSuccess(t("locations.cityRemoved", { name: selected.name }));
    } catch (err) {
      fail(err);
    } finally {
      setDeleting(false);
    }
  }

  async function addNeighborhood(name: string) {
    if (!selected) return false;
    setError(null);
    try {
      const { city } = await api.addNeighborhood(selected._id, name);
      update(list.map((c) => (c._id === city._id ? city : c)));
      setSuccess(t("locations.neighborhoodAdded", { name, city: city.name }));
      return true;
    } catch (err) {
      fail(err);
      return false;
    }
  }

  async function removeNeighborhood(name: string) {
    if (!selected) return;
    setError(null);
    setRemoving(name);
    try {
      const { city } = await api.removeNeighborhood(selected._id, name);
      update(list.map((c) => (c._id === city._id ? city : c)));
      setSuccess(t("locations.neighborhoodRemoved", { name, city: city.name }));
    } catch (err) {
      fail(err);
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-900">{t("locations.title")}</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-500">{t("locations.subtitle")}</p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {success && <Alert variant="success">{success}</Alert>}

      {cities === null && !error ? (
        <Card className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("common.loading")}
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          {/* Cities */}
          <Card padded={false} className="flex flex-col overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-zinc-100 p-5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold text-zinc-900">{t("locations.citiesTitle")}</p>
                <p className="text-xs text-zinc-500">{t("locations.cityCount", { count: list.length })}</p>
              </div>
              <AddForm placeholder={t("locations.cityPlaceholder")} buttonLabel={t("locations.add")} onAdd={addCity} />
              {list.length > 6 && (
                <div className="relative">
                  <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("locations.searchCities")}
                    aria-label={t("locations.searchCities")}
                    className="h-10 w-full rounded-lg bg-zinc-50 pr-3 pl-9 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:bg-zinc-100"
                  />
                </div>
              )}
            </div>

            <ul className="dash-scrollbar max-h-[32rem] overflow-y-auto p-2">
              {visible.map((city) => {
                const active = selected?._id === city._id;
                return (
                  <li key={city._id}>
                    <button
                      type="button"
                      onClick={() => select(city._id)}
                      aria-current={active}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300",
                        active ? "bg-rose-50 text-rose-900" : "text-zinc-700 hover:bg-zinc-50",
                      )}
                    >
                      <MapPin aria-hidden className={cn("h-4 w-4 shrink-0", active ? "text-rose-600" : "text-zinc-400")} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{city.name}</span>
                      <span className={cn("text-xs tabular-nums", active ? "text-rose-700" : "text-zinc-400")}>
                        {city.neighborhoods.length}
                      </span>
                      <ChevronRight aria-hidden className={cn("h-4 w-4 shrink-0", active ? "text-rose-500" : "text-zinc-300")} />
                    </button>
                  </li>
                );
              })}
              {visible.length === 0 && (
                <li className="px-3 py-8 text-center text-sm text-zinc-400">
                  {list.length === 0 ? t("locations.noCities") : t("common.noMatches")}
                </li>
              )}
            </ul>
          </Card>

          {/* Neighborhoods of the selected city */}
          {selected ? (
            <Card className="flex flex-col gap-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xl font-semibold tracking-[-0.01em] text-zinc-900">{selected.name}</p>
                  <p className="mt-0.5 text-sm text-zinc-500">
                    {t("locations.neighborhoodCount", { count: selected.neighborhoods.length })}
                  </p>
                </div>
                {confirmDelete ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-zinc-600">{t("locations.confirmDelete", { name: selected.name })}</span>
                    <Button
                      variant="secondary"
                      className="border-red-200 text-red-700 hover:bg-red-50"
                      loading={deleting}
                      onClick={deleteSelected}
                    >
                      {t("locations.confirmDeleteYes")}
                    </Button>
                    <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                      {t("locations.cancel")}
                    </Button>
                  </div>
                ) : (
                  <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="h-4 w-4" />
                    {t("locations.deleteCity")}
                  </Button>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold text-zinc-900">{t("locations.addNeighborhood")}</p>
                <AddForm
                  key={selected._id}
                  placeholder={t("locations.neighborhoodPlaceholder")}
                  buttonLabel={t("locations.add")}
                  onAdd={addNeighborhood}
                />
              </div>

              {selected.neighborhoods.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {selected.neighborhoods.map((name) => (
                    <li
                      key={name}
                      className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white py-1 pr-1 pl-3.5 text-sm text-zinc-800"
                    >
                      {name}
                      <button
                        type="button"
                        onClick={() => removeNeighborhood(name)}
                        disabled={removing === name}
                        aria-label={t("locations.removeNeighborhood", { name })}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-50"
                      >
                        {removing === name ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-zinc-200 px-4 py-8 text-center text-sm text-zinc-500">
                  {t("locations.noNeighborhoods", { city: selected.name })}
                </p>
              )}

              <p className="text-xs leading-relaxed text-zinc-500">{t("locations.note")}</p>
            </Card>
          ) : (
            <EmptyState icon={MapPin} title={t("locations.noCities")} description={t("locations.noCitiesBody")} />
          )}
        </div>
      )}
    </div>
  );
}
