import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProperty } from "@/lib/api-server";
import { formatUsd, isForSale } from "@/lib/format";
import { PropertyDetail } from "@/components/property-detail";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const property = await getProperty(id);
  if (!property) return { title: "Listing not found — Guryo" };

  const forSale = isForSale(property);
  const price = forSale ? formatUsd(property.price) : `${formatUsd(property.price)}/bishii`;
  // Leads with the Somali phrase people search, e.g. "Guri kiro ah Hodan, Mogadishu".
  const kind = forSale ? "Guri iib ah" : "Guri kiro ah";
  const title = `${kind} ${property.neighborhood}, ${property.city} · ${price} — Guryo`;
  return {
    title,
    description: property.description.slice(0, 160),
    alternates: { canonical: `/properties/${property._id}` },
    openGraph: { title, images: property.images.slice(0, 1) },
  };
}

export default async function PropertyPage({ params }: Props) {
  const { id } = await params;
  const property = await getProperty(id);

  if (!property) {
    notFound();
  }

  return <PropertyDetail property={property} />;
}
