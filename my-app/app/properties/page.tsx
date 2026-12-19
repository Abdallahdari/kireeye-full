import type { Metadata } from "next";
import { Suspense } from "react";
import { PropertiesHeader } from "./properties-header";
import { PropertyBrowser } from "@/components/property-browser";
import { PropertyGridSkeleton } from "@/components/property-card-skeleton";

export const metadata: Metadata = {
  title: "Houses for rent and sale in Somalia — Guryo kiro",
  description:
    "Browse houses and apartments for rent (kiro) or sale in Mogadishu, Hargeisa, Garowe, Kismayo and more, posted by approved businesses on Guryo.",
  alternates: { canonical: "/properties" },
};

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
