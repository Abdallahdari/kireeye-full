import type { Metadata } from "next";
import { Suspense } from "react";
import { PropertiesHeader } from "./properties-header";
import { PropertyBrowser } from "@/components/property-browser";
import { PropertyGridSkeleton } from "@/components/property-card-skeleton";

// Somali spellings, which is what most people type into Google.
const SOMALI_CITY: Record<string, string> = {
  afgooye: "Afgooye",
  baidoa: "Baydhabo",
  balcad: "Balcad",
  beledweyne: "Beledweyne",
  berbera: "Berbera",
  borama: "Boorama",
  bosaso: "Boosaaso",
  burao: "Burco",
  dhusamareb: "Dhuusamareeb",
  erigavo: "Ceerigaabo",
  galkayo: "Gaalkacyo",
  garowe: "Garoowe",
  hargeisa: "Hargeysa",
  jowhar: "Jowhar",
  kismayo: "Kismaayo",
  "las anod": "Laascaanood",
  marka: "Marka",
  mogadishu: "Muqdisho",
};

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

/**
 * Each city and rent/sale view gets its own title and canonical address, so Google
 * can show /properties?city=Mogadishu for "guri kiro ah Muqdisho". Other filters
 * (price, rooms, page) point back to that city/type page.
 */
export async function generateMetadata({ searchParams }: PageProps<"/properties">): Promise<Metadata> {
  const params = await searchParams;
  const city = one(params.city).slice(0, 60);
  const typeParam = one(params.type).toLowerCase();
  const type = typeParam === "rent" || typeParam === "sale" ? typeParam : "";

  const canonical = new URLSearchParams();
  if (city) canonical.set("city", city);
  if (type) canonical.set("type", type);
  const query = canonical.toString();
  const alternates = { canonical: query ? `/properties?${query}` : "/properties" };

  if (!city && !type) {
    return {
      title: "Guryo kiro ah iyo iib ah — Muqdisho, Hargeysa, Garoowe | Houses for rent in Somalia",
      description:
        "Daawo guryo kiro ah iyo iib ah oo Muqdisho, Hargeysa, Garoowe, Kismaayo iyo magaalooyin kale ah. Browse houses and apartments for rent (kiro) or sale across Somalia from approved businesses on Guryo.",
      alternates,
    };
  }

  const so = city ? (SOMALI_CITY[city.toLowerCase()] ?? city) : "Soomaaliya";
  const en = city || "Somalia";
  const both = city && so !== city ? `${so} (${city})` : so;

  if (type === "sale") {
    return {
      title: `Guri iib ah ${so} — Houses for sale in ${en} | Guryo`,
      description: `Guryo iib ah oo ${both} ah, kana yimid ganacsiyo la hubiyay: sawirro, qiime iyo khariidad. Houses and apartments for sale in ${en} on Guryo.`,
      alternates,
    };
  }
  if (type === "rent") {
    return {
      title: `Guri kiro ah ${so} — Houses for rent in ${en} | Guryo kiro`,
      description: `Guryo kiro ah oo ${both} ah: kirada bishii, dibaajiga, sawirro iyo xaafadda. Ganacsiyo la hubiyay. Houses and apartments for rent (kiro) in ${en} on Guryo.`,
      alternates,
    };
  }
  return {
    title: `Guri kiro ah iyo iib ah ${so} — Houses for rent in ${en} | Guryo`,
    description: `Raadi guri kiro ah ama iib ah oo ${both} ah, xaafad iyo qiime ahaan. Ganacsiyo la hubiyay. Houses and apartments for rent (kiro) and for sale in ${en} on Guryo.`,
    alternates,
  };
}

export default function PropertiesPage() {
  return (
    <div className="flex-1 bg-zinc-50/60 px-6 py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <PropertiesHeader />
        {/* useSearchParams inside PropertyBrowser needs a Suspense boundary. */}
        <Suspense fallback={<PropertyGridSkeleton />}>
          <PropertyBrowser />
        </Suspense>
      </div>
    </div>
  );
}
