"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Field } from "@/components/ui/input";
import { PhoneField } from "@/components/ui/phone-field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useAuth } from "@/components/auth-provider";
import { useLanguage } from "@/components/language-provider";
import * as api from "@/lib/api-client";
import { SOMALI_NATIONAL_NUMBER_LENGTH, toSomaliNationalDigits } from "@/lib/somali-phone";
import { neighborhoodsOf, setCities, useCities } from "@/lib/locations";
import { CitySelect } from "@/components/ui/city-select";
import { Combobox } from "@/components/ui/select";
import { MAX_ORIGINAL_IMAGE_BYTES, MAX_UPLOAD_IMAGE_BYTES, resizeImage } from "@/lib/resize-image";
import type { ListingType, Property } from "@/lib/types";
import { cn } from "@/lib/cn";
import { LocationPicker } from "@/components/map/location-picker";
import type { LatLng } from "@/lib/map";

// Kept in sync with backend/src/models/Property.ts.
const MAX_IMAGES = 4;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const textareaClass =
  "rounded-xl border border-zinc-200 px-3.5 py-2.5 text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100";

interface SelectedImage {
  file: File;
  previewUrl: string;
}

export function PropertyForm({ onCreated, onCancel }: { onCreated: (property: Property) => void; onCancel: () => void }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cities = useCities();
  const [listingType, setListingType] = useState<ListingType>("RENT");
  const forSale = listingType === "SALE";
  // Default to the business's own city from registration (the backend checks it is on the list).
  const [city, setCity] = useState<string>(() => user?.city ?? "");
  const [neighborhood, setNeighborhood] = useState("");
  // Feedback after adding a new neighborhood to the city's list.
  const [neighborhoodNote, setNeighborhoodNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState(() => (user ? toSomaliNationalDigits(user.phone) : ""));
  const [rooms, setRooms] = useState("1");
  const [bathrooms, setBathrooms] = useState("1");
  const [price, setPrice] = useState("");
  const [deposit, setDeposit] = useState("");
  const [sizeSqm, setSizeSqm] = useState("");
  const [floor, setFloor] = useState("");
  // "" = not said, so the listing page leaves it out.
  const [furnished, setFurnished] = useState<"" | "yes" | "no">("");
  const [parking, setParking] = useState<"" | "yes" | "no">("");
  const [location, setLocation] = useState<LatLng | null>(null);
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [processingImages, setProcessingImages] = useState(false);

  // Release preview object URLs when images are removed or the form unmounts.
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  useEffect(() => () => imagesRef.current.forEach((img) => URL.revokeObjectURL(img.previewUrl)), []);

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    setError(null);

    const room = MAX_IMAGES - images.length;
    if (picked.length > room) {
      setError(t("listings.form.errorTooManyImages", { max: MAX_IMAGES }));
    }

    // Photos are shrunk to web size before upload (see lib/resize-image.ts).
    setProcessingImages(true);
    const valid: SelectedImage[] = [];
    for (const original of picked.slice(0, room)) {
      if (!ACCEPTED_TYPES.includes(original.type)) {
        setError(t("listings.form.errorImageType"));
        continue;
      }
      if (original.size > MAX_ORIGINAL_IMAGE_BYTES) {
        setError(t("listings.form.errorImageSize"));
        continue;
      }
      const file = await resizeImage(original).catch(() => original);
      if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
        setError(t("listings.form.errorImageSize"));
        continue;
      }
      valid.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    setProcessingImages(false);

    setImages((prev) => [...prev, ...valid].slice(0, MAX_IMAGES));
  }

  function removeImage(index: number) {
    setImages((prev) => {
      URL.revokeObjectURL(prev[index].previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function addNeighborhood(name: string) {
    const cityRecord = cities.find((c) => c.name.toLowerCase() === city.toLowerCase());
    if (!cityRecord) return;
    setNeighborhood(name);
    setNeighborhoodNote(null);
    try {
      const { city: updated } = await api.addNeighborhood(cityRecord._id, name);
      setCities(cities.map((c) => (c._id === updated._id ? updated : c)));
      const stored = updated.neighborhoods.find((n) => n.toLowerCase() === name.toLowerCase()) ?? name;
      setNeighborhood(stored);
      setNeighborhoodNote({ ok: true, text: t("listings.form.neighborhoodAdded", { name: stored, city: updated.name }) });
    } catch (err) {
      setNeighborhoodNote({ ok: false, text: err instanceof api.ApiClientError ? err.message : t("listings.form.errorGeneric") });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (images.length === 0) {
      setError(t("listings.form.errorNoImages"));
      return;
    }
    if (phone.length !== SOMALI_NATIONAL_NUMBER_LENGTH) {
      setError(t("listings.form.errorPhone"));
      return;
    }

    setLoading(true);
    try {
      const { property } = await api.createProperty({
        listingType,
        city,
        neighborhood,
        description,
        phone: `+252${phone}`,
        rooms: Number(rooms),
        bathrooms: Number(bathrooms),
        price: Number(price),
        deposit: forSale ? 0 : Number(deposit),
        sizeSqm: sizeSqm ? Number(sizeSqm) : undefined,
        floor: floor ? Number(floor) : undefined,
        furnished: furnished ? furnished === "yes" : undefined,
        parking: parking ? parking === "yes" : undefined,
        location,
        images: images.map((img) => img.file),
      });
      onCreated(property);
    } catch (err) {
      setError(err instanceof api.ApiClientError ? err.message : t("listings.form.errorGeneric"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && <Alert variant="error">{error}</Alert>}

      <div className="flex flex-col gap-1.5 text-sm">
        <span id="listing-type-label" className="font-medium text-zinc-700">{t("listings.form.listingType")}</span>
        <div role="radiogroup" aria-labelledby="listing-type-label" className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-white p-1 sm:w-80">
          {(["RENT", "SALE"] as const).map((type) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={listingType === type}
              onClick={() => setListingType(type)}
              className={cn(
                "rounded-lg px-4 py-2 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300",
                listingType === type ? "bg-rose-600 text-white" : "text-zinc-600 hover:bg-zinc-100",
              )}
            >
              {type === "RENT" ? t("listings.form.typeRent") : t("listings.form.typeSale")}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <CitySelect
          label={t("listings.form.city")}
          placeholder={t("auth.register.cityPlaceholder")}
          required
          value={city}
          onChange={setCity}
        />
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-zinc-700">{t("listings.form.neighborhood")}</span>
          <Combobox
            name="neighborhood"
            size="sm"
            required
            minLength={2}
            maxLength={80}
            suggestions={neighborhoodsOf(cities, city)}
            placeholder="Hodan"
            value={neighborhood}
            onChange={(v) => {
              setNeighborhood(v);
              setNeighborhoodNote(null);
            }}
            onCreate={city ? addNeighborhood : undefined}
            createLabel={(name) => t("listings.form.neighborhoodAdd", { name, city })}
          />
          {neighborhoodNote ? (
            <span className={cn("text-xs", neighborhoodNote.ok ? "text-emerald-700" : "text-rose-700")}>{neighborhoodNote.text}</span>
          ) : (
            city && <span className="text-xs text-zinc-500">{t("listings.form.neighborhoodHint", { city })}</span>
          )}
        </label>

        <Field
          label={t("listings.form.rooms")}
          name="rooms"
          type="number"
          required
          min={0}
          max={50}
          value={rooms}
          onChange={(e) => setRooms(e.target.value)}
        />
        <Field
          label={t("listings.form.bathrooms")}
          name="bathrooms"
          type="number"
          required
          min={0}
          max={50}
          value={bathrooms}
          onChange={(e) => setBathrooms(e.target.value)}
        />
        <Field
          label={forSale ? t("listings.form.salePrice") : t("listings.form.price")}
          name="price"
          type="number"
          inputMode="decimal"
          required
          min={0}
          max={forSale ? 100000000 : 1000000}
          step="any"
          placeholder={forSale ? "45000" : "300"}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        {!forSale && (
          <Field
            label={t("listings.form.deposit")}
            name="deposit"
            type="number"
            inputMode="decimal"
            required
            min={0}
            max={1000000}
            step="any"
            placeholder="300"
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
          />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={`${t("listings.form.sizeSqm")} (${t("listings.form.optional")})`}
          name="sizeSqm"
          type="number"
          inputMode="decimal"
          min={1}
          max={100000}
          step="any"
          placeholder="120"
          value={sizeSqm}
          onChange={(e) => setSizeSqm(e.target.value)}
        />
        <Field
          label={`${t("listings.form.floor")} (${t("listings.form.optional")})`}
          name="floor"
          type="number"
          min={0}
          max={200}
          placeholder={t("listings.form.floorHint")}
          value={floor}
          onChange={(e) => setFloor(e.target.value)}
        />
        <YesNo label={t("listings.form.furnished")} value={furnished} onChange={setFurnished} />
        <YesNo label={t("listings.form.parking")} value={parking} onChange={setParking} />
      </div>

      <LocationPicker city={city} value={location} onChange={setLocation} />

      <PhoneField label={t("listings.form.phone")} value={phone} onChange={setPhone} required />

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-zinc-700">{t("listings.form.description")}</span>
        <textarea
          required
          minLength={20}
          maxLength={2000}
          rows={5}
          placeholder={t("listings.form.descriptionPlaceholder")}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={textareaClass}
        />
      </label>

      <div className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-zinc-700">
          {t("listings.form.images")}{" "}
          <span className="font-normal text-zinc-400">
            ({images.length}/{MAX_IMAGES})
          </span>
        </span>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((img, i) => (
            <div key={img.previewUrl} className="group relative aspect-square overflow-hidden rounded-xl bg-zinc-100">
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob: preview */}
              <img src={img.previewUrl} alt="" className="h-full w-full object-cover" />
              {i === 0 && (
                <span className="absolute left-1.5 top-1.5 rounded-full bg-zinc-900/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {t("listings.form.cover")}
                </span>
              )}
              <button
                type="button"
                onClick={() => removeImage(i)}
                aria-label={t("listings.form.removeImage")}
                className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-zinc-700 shadow hover:bg-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {images.length < MAX_IMAGES && (
            <button
              type="button"
              disabled={processingImages}
              onClick={() => fileInputRef.current?.click()}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-zinc-200 text-zinc-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-wait disabled:opacity-60"
            >
              <ImagePlus className="h-5 w-5" />
              <span className="text-xs font-medium">{t("listings.form.addImages")}</span>
            </button>
          )}
        </div>
        <span className="text-xs text-zinc-500">{t("listings.form.imagesHint", { max: MAX_IMAGES })}</span>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          multiple
          hidden
          onChange={handleFilesSelected}
        />
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
          {t("listings.form.cancel")}
        </Button>
        <Button type="submit" loading={loading} disabled={processingImages}>
          {t("listings.form.submit")}
        </Button>
      </div>
    </form>
  );
}

/** Optional yes / no question as two toggle buttons; pressing the chosen one again clears it. */
function YesNo({
  label,
  value,
  onChange,
}: {
  label: string;
  value: "" | "yes" | "no";
  onChange: (value: "" | "yes" | "no") => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-zinc-700">
        {label} <span className="font-normal text-zinc-500">({t("listings.form.optional")})</span>
      </span>
      <div role="group" aria-label={label} className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-white p-1">
        {(["yes", "no"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(value === option ? "" : option)}
            className={cn(
              "rounded-lg px-3 py-1.5 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300",
              value === option ? "bg-rose-600 text-white" : "text-zinc-600 hover:bg-zinc-100",
            )}
          >
            {option === "yes" ? t("listings.form.yes") : t("listings.form.no")}
          </button>
        ))}
      </div>
    </div>
  );
}
