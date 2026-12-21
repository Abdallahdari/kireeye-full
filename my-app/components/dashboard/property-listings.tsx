"use client";

import { useEffect, useState } from "react";
import { Building2, Download, MapPin, Plus, Search, Smartphone, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationFooter } from "@/components/ui/pagination";
import { PropertyCard } from "@/components/property-card";
import { PropertyGridSkeleton } from "@/components/property-card-skeleton";
import { PropertyForm } from "@/components/dashboard/property-form";
import { Select } from "@/components/ui/select";
import { useLanguage } from "@/components/language-provider";
import * as api from "@/lib/api-client";
import { useCities } from "@/lib/locations";
import { SOMALI_PROVIDERS } from "@/lib/somali-phone";
import type { Property } from "@/lib/types";

interface AdminFilters {
  q: string;
  city: string;
  provider: string;
}

const EMPTY_FILTERS: AdminFilters = { q: "", city: "", provider: "" };

function toParams(filters: AdminFilters) {
  return {
    q: filters.q.trim() || undefined,
    city: filters.city || undefined,
    provider: filters.provider || undefined,
  };
}

const PAGE_SIZE = 9;

/**
 * "business" lists the logged-in business's own listings and lets them add
 * new ones; "admin" lists every listing with the poster's full details.
 * Both can delete.
 */
export function PropertyListings({ mode }: { mode: "business" | "admin" }) {
  const { t } = useLanguage();
  const isAdmin = mode === "admin";

  const [properties, setProperties] = useState<Property[]>([]);
  const [pagination, setPagination] = useState<api.Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [refreshIndex, setRefreshIndex] = useState(0);
  // Admin filters: `draft` is what's in the inputs, `filters` is what's applied.
  const [draft, setDraft] = useState<AdminFilters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<AdminFilters>(EMPTY_FILTERS);
  const [exporting, setExporting] = useState(false);
  const hasFilters = Boolean(filters.q || filters.city || filters.provider);
  const cities = useCities();

  useEffect(() => {
    let cancelled = false;
    const request = isAdmin
      ? api.listAllProperties({ ...toParams(filters), page, limit: PAGE_SIZE })
      : api.listMyProperties({ page, limit: PAGE_SIZE });

    request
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
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, page, refreshIndex, filters, t]);

  function applyFilters(next: AdminFilters) {
    setDraft(next);
    setFilters(next);
    setPage(1);
  }

  async function handleExport() {
    setExporting(true);
    setError(null);
    try {
      await api.exportProperties(toParams(filters));
    } catch (err) {
      setError(err instanceof api.ApiClientError ? err.message : t("listings.admin.exportError"));
    } finally {
      setExporting(false);
    }
  }

  function handleCreated(property: Property) {
    setShowForm(false);
    setSuccess(t("listings.published"));
    if (page === 1) {
      // Show the new listing straight from the response instead of waiting
      // on a refetch.
      setProperties((prev) => [property, ...prev].slice(0, PAGE_SIZE));
      setPagination((p) => p && { ...p, total: p.total + 1, pages: Math.ceil((p.total + 1) / p.limit) });
    } else {
      setPage(1);
    }
  }

  async function handleDelete(id: string) {
    const index = properties.findIndex((p) => p._id === id);
    if (index === -1) return;
    const removed = properties[index];

    // Remove the card immediately; put it back if the server refuses.
    setConfirmId(null);
    setError(null);
    setSuccess(null);
    setProperties((prev) => prev.filter((p) => p._id !== id));
    setPagination((p) => p && { ...p, total: p.total - 1 });

    try {
      await api.deleteProperty(id);
      setSuccess(t("listings.deleted"));
      // Step back a page if we just removed the last item on it; otherwise
      // refetch quietly so the next listing moves up to fill the gap.
      if (properties.length === 1 && page > 1) setPage(page - 1);
      else setRefreshIndex((i) => i + 1);
    } catch (err) {
      setProperties((prev) => [...prev.slice(0, index), removed, ...prev.slice(index)]);
      setPagination((p) => p && { ...p, total: p.total + 1 });
      setError(err instanceof api.ApiClientError ? err.message : t("listings.errorDelete"));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {showForm && (
        <Card>
          <CardHeader title={t("listings.form.title")} subtitle={t("listings.form.subtitle")} className="mb-5" />
          <PropertyForm onCreated={handleCreated} onCancel={() => setShowForm(false)} />
        </Card>
      )}

      <Card padded={false}>
        <div className="border-b border-zinc-100 p-5">
          <CardHeader
            title={isAdmin ? t("listings.adminTitle") : t("listings.businessTitle")}
            subtitle={
              pagination
                ? t("listings.totalCount", { total: pagination.total })
                : isAdmin
                  ? t("listings.adminSubtitle")
                  : t("listings.businessSubtitle")
            }
            actions={
              isAdmin ? (
                <Button variant="secondary" onClick={handleExport} loading={exporting} disabled={pagination?.total === 0}>
                  <Download className="h-4 w-4" />
                  {hasFilters ? t("listings.admin.exportFiltered") : t("listings.admin.exportAll")}
                </Button>
              ) : (
                !showForm && (
                  <Button onClick={() => { setSuccess(null); setShowForm(true); }}>
                    <Plus className="h-4 w-4" />
                    {t("listings.add")}
                  </Button>
                )
              )
            }
          />

          {isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyFilters(draft);
              }}
              className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]"
            >
              <label className="relative">
                <span className="sr-only">{t("listings.admin.searchLabel")}</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={draft.q}
                  onChange={(e) => setDraft((d) => ({ ...d, q: e.target.value }))}
                  placeholder={t("listings.admin.searchPlaceholder")}
                  className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                />
              </label>
              <label>
                <span className="sr-only">{t("listings.form.city")}</span>
                <Select
                  size="sm"
                  icon={MapPin}
                  searchable
                  aria-label={t("listings.form.city")}
                  value={draft.city}
                  onChange={(city) => applyFilters({ ...draft, city })}
                  options={[
                    { value: "", label: t("properties.anyCity") },
                    ...cities.map((city) => ({ value: city.name, label: city.name })),
                  ]}
                />
              </label>
              <label>
                <span className="sr-only">{t("listings.admin.providerLabel")}</span>
                <Select
                  size="sm"
                  icon={Smartphone}
                  aria-label={t("listings.admin.providerLabel")}
                  value={draft.provider}
                  onChange={(provider) => applyFilters({ ...draft, provider })}
                  options={[
                    { value: "", label: t("listings.admin.anyProvider") },
                    ...SOMALI_PROVIDERS.map((provider) => ({ value: provider, label: provider })),
                  ]}
                />
              </label>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1 lg:flex-none">
                  <Search className="h-4 w-4" />
                  {t("properties.search")}
                </Button>
                {(hasFilters || draft.q) && (
                  <Button
                    type="button"
                    variant="secondary"
                    aria-label={t("properties.clearFilters")}
                    onClick={() => applyFilters(EMPTY_FILTERS)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </form>
          )}
        </div>

        {(error || success) && (
          <div className="p-5 pb-0">
            {error ? <Alert variant="error">{error}</Alert> : <Alert variant="success">{success}</Alert>}
          </div>
        )}

        {loading ? (
          <PropertyGridSkeleton count={3} className="grid gap-5 p-5 sm:grid-cols-2 xl:grid-cols-3" />
        ) : properties.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Building2}
              title={isAdmin && hasFilters ? t("properties.noResults") : t("listings.empty")}
              description={isAdmin ? undefined : t("listings.emptyBusinessBody")}
              action={
                !isAdmin &&
                !showForm && (
                  <Button onClick={() => setShowForm(true)}>
                    <Plus className="h-4 w-4" />
                    {t("listings.add")}
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div className="grid gap-5 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {properties.map((property) => {
              const isConfirming = confirmId === property._id;

              return (
                <PropertyCard
                  key={property._id}
                  property={property}
                  showContact
                  showOwnerEmail={isAdmin}
                  actions={
                    isConfirming ? (
                      <>
                        <Button
                          className="bg-red-600 px-3 py-1.5 text-xs hover:bg-red-700"
                          onClick={() => handleDelete(property._id)}
                        >
                          {t("listings.confirmDelete")}
                        </Button>
                        <Button
                          variant="secondary"
                          className="px-3 py-1.5 text-xs"
                          onClick={() => setConfirmId(null)}
                        >
                          {t("listings.form.cancel")}
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="secondary"
                        className="px-3 py-1.5 text-xs text-red-700"
                        onClick={() => setConfirmId(property._id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t("listings.delete")}
                      </Button>
                    )
                  }
                />
              );
            })}
          </div>
        )}

        {pagination && (
          <PaginationFooter
            pagination={pagination}
            page={page}
            onPageChange={setPage}
            label={t("listings.pageOf", { page: pagination.page, pages: pagination.pages, total: pagination.total })}
            previousLabel={t("common.previous")}
            nextLabel={t("common.next")}
          />
        )}
      </Card>
    </div>
  );
}
