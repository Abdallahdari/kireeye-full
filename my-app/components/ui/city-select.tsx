"use client";

import { MapPin } from "lucide-react";
import { useCities } from "@/lib/locations";
import { Select } from "@/components/ui/select";

/** Searchable dropdown of the admin-managed cities. An empty value shows `placeholder`. */
export function CitySelect({
  label,
  value,
  onChange,
  placeholder,
  required,
  name = "city",
  size = "sm",
  className,
}: {
  label: string;
  value: string;
  onChange: (city: string) => void;
  placeholder: string;
  required?: boolean;
  name?: string;
  size?: "md" | "sm";
  className?: string;
}) {
  const cities = useCities();
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-zinc-700">{label}</span>
      <Select
        options={cities.map((city) => ({ value: city.name, label: city.name }))}
        value={value}
        onChange={onChange}
        name={name}
        required={required}
        placeholder={placeholder}
        icon={MapPin}
        searchable
        size={size}
        className={className}
      />
    </label>
  );
}
