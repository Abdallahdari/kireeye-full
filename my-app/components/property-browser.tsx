"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { BedDouble, Building2, DollarSign, MapPin, Navigation, Search, X } from "lucide-react";
import { PropertyCard } from "@/components/property-card";
import { PropertyGridSkeleton } from "@/components/property-card-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationFooter } from "@/components/ui/pagination";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Combobox, Select } from "@/components/ui/select";
import { useLanguage } from "@/components/language-provider";
import * as api from "@/lib/api-client";
import { neighborhoodsOf, useCities } from "@/lib/locations";
import type { ListingType, Property } from "@/lib/types";
import { cn } from "@/lib/cn";

const PAGE_SIZE = 12;
const FILTER_KEYS = ["city", "neighborhood", "maxPrice", "minRooms"] as const;

// ?type=rent / ?type=sale in the URL; no value shows both.
type TypeFilter = "" | "rent" | "sale";
function typeFilterOf(value: string | null): TypeFilter {
  return value === "rent" || value === "sale" ? value : "";
}
const LISTING_TYPE: Record<Exclude<TypeFilter, "">, ListingType> = { rent: "RENT", sale: "SALE" };

const labelClass = "flex flex-col gap-2 text-sm font-semibold text-[#16202B]";

function toNumber(value: string | null): number | undefined {
  if (!value) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/**
 * Public listing search. Filters live in the URL (?neighborhood=Hodan&maxPrice=400…)
 * so results are shareable and the home page search can link straight here.
 */
export function PropertyBrowser() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const [properties, setProperties] = useState<Property[]>([]);
  const [pagination, setPagination] = useState<api.Pagination | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The query whose results are on screen; anything else means a fetch is in flight.
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const loading = loadedQuery !== queryString;

  const cities = useCities();
  // City picked in the form but not searched yet: drives the neighborhood suggestions.
  // Tied to the query so it resets when the URL changes (back/forward, clear).
  const [cityDraft, setCityDraft] = useState({ query: queryString, city: "" });
  const draftCity = cityDraft.query === queryString ? cityDraft.city : (searchParams.get("city") ?? "");

  const page = toNumber(searchParams.get("page")) ?? 1;
  const typeFilter = typeFilterOf(searchParams.get("type"));
  const hasFilters = FILTER_KEYS.some((key) => searchParams.get(key));

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(queryString);

    api
      .listProperties({
        listingType: (() => {
          const type = typeFilterOf(params.get("type"));
          return type ? LISTING_TYPE[type] : undefined;
        })(),
        city: params.get("city") ?? undefined,
        neighborhood: params.get("neighborhood") ?? undefined,
        maxPrice: toNumber(params.get("maxPrice")),
        minRooms: toNumber(params.get("minRooms")),
        page: toNumber(params.get("page")),
        limit: PAGE_SIZE,
      })
      .then((result) => {
        if (cancelled) return;
        setProperties(result.properties);
        setPagination(result.pagination);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof api.ApiClientError ? err.message : t("listings.errorLoad"));
      })
      .finally(() => {
        if (!cancelled) setLoadedQuery(queryString);
      });

    return () => {
      cancelled = true;
    };
  }, [queryString, t]);

  function navigate(params: URLSearchParams) {
    const qs = params.toString();
    // Results are fetched in the browser, so only the URL needs to change: pushState
    // skips the server re-render that router.push would wait for on every filter.
    window.history.pushState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const params = new URLSearchParams();
    if (typeFilter) params.set("type", typeFilter);
    for (const key of FILTER_KEYS) {
      const value = String(form.get(key) ?? "").trim();
      if (value) params.set(key, value);
    }
    navigate(params);
  }

  // Switching rent/sale keeps the other filters and goes back to page 1.
  function changeType(next: TypeFilter) {
    const params = new URLSearchParams(queryString);
    params.delete("page");
    if (next) params.set("type", next);
    else params.delete("type");
    navigate(params);
  }

  const typeTabs: { value: TypeFilter; label: string }[] = [
    { value: "", label: t("properties.typeAll") },
    { value: "rent", label: t("properties.typeRent") },
    { value: "sale", label: t("properties.typeSale") },
  ];

  function changePage(next: number) {
    const params = new URLSearchParams(queryString);
    params.set("page", String(next));
    navigate(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label={t("properties.typeLabel")} className="flex w-fit gap-1 rounded-full border border-zinc-200 bg-white p-1">
        {typeTabs.map((tab) => (
          <button
            key={tab.value || "all"}
            type="button"
            aria-pressed={typeFilter === tab.value}
            onClick={() => changeType(tab.value)}
            className={cn(
              "rounded-full px-5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300",
              typeFilter === tab.value
                ? "bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow-sm"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Keyed on the query so the inputs reset when the URL changes (back/forward, clear). */}
      <form
        key={queryString}
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-2xl border border-zinc-100 bg-white p-5 shadow-[0_10px_30px_-18px_rgba(15,42,63,0.35)] sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
      >
        <label className={labelClass}>
          {t("properties.filterCity")}
          <Select
            name="city"
            icon={MapPin}
            searchable
            defaultValue={searchParams.get("city") ?? ""}
            onChange={(city) => setCityDraft({ query: queryString, city })}
            options={[
              { value: "", label: t("properties.anyCity") },
              ...cities.map((city) => ({ value: city.name, label: city.name })),
            ]}
          />
        </label>
        <label className={labelClass}>
          {t("properties.filterNeighborhood")}
          <Combobox
            name="neighborhood"
            suggestions={neighborhoodsOf(cities, draftCity)}
            icon={Navigation}
            placeholder={t("properties.anyNeighborhood")}
            defaultValue={searchParams.get("neighborhood") ?? ""}
          />
        </label>
        <label className={labelClass}>
          {typeFilter === "rent" ? t("properties.filterMaxPrice") : t("properties.filterMaxPriceAny")}
          <span className="relative">
            <DollarSign aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-zinc-500" />
            <input
              name="maxPrice"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              placeholder={t("properties.noLimit")}
              defaultValue={searchParams.get("maxPrice") ?? ""}
              className="h-12 w-full rounded-xl border border-zinc-200 bg-white pr-3.5 pl-11 text-[0.95rem] font-normal text-zinc-900 outline-none transition-[border-color,box-shadow] placeholder:text-zinc-400 hover:border-zinc-300 focus:border-rose-500 focus:ring-4 focus:ring-rose-100"
            />
          </span>
        </label>
        <label className={labelClass}>
          {t("properties.filterRooms")}
          <Select
            name="minRooms"
            icon={BedDouble}
            defaultValue={searchParams.get("minRooms") ?? ""}
            options={[
              { value: "", label: t("properties.anyRooms") },
              ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: t("properties.roomsPlus", { count: n }) })),
            ]}
          />
        </label>
        <div className="flex items-end gap-2">
          <Button
            type="submit"
            className="h-12 w-full rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 px-6 hover:from-rose-700 hover:to-orange-600 lg:w-auto"
          >
            <Search className="h-4 w-4" />
            {t("properties.search")}
          </Button>
          {hasFilters && (
            <Button
              type="button"
              variant="secondary"
              className="h-12 rounded-xl"
              aria-label={t("properties.clearFilters")}
              onClick={() => navigate(new URLSearchParams(typeFilter ? { type: typeFilter } : {}))}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </form>

      {error && <Alert variant="error">{error}</Alert>}

      {!loading && pagination && (
        <p className="text-sm text-zinc-500">{t("properties.resultsCount", { total: pagination.total })}</p>
      )}

      {loading ? (
        <PropertyGridSkeleton />
      ) : properties.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={hasFilters ? t("properties.noResults") : t("home.noListings")}
          description={hasFilters ? t("properties.noResultsBody") : t("home.noListingsBody")}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((property) => (
            <PropertyCard key={property._id} property={property} />
          ))}
        </div>
      )}

      {pagination && pagination.pages > 1 && !loading && (
        <div className="overflow-hidden rounded-2xl border border-zinc-100 bg-white">
          <PaginationFooter
            pagination={pagination}
            page={page}
            onPageChange={changePage}
            label={t("listings.pageOf", { page: pagination.page, pages: pagination.pages, total: pagination.total })}
            previousLabel={t("common.previous")}
            nextLabel={t("common.next")}
          />
        </div>
      )}
    </div>
  );
}
