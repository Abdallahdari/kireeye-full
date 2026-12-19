"use client";

import Link from "next/link";
import { useState } from "react";
import { Info, Mail, User } from "lucide-react";
import { AuthInput, AuthSplit, PasswordField, authButtonClass } from "@/components/ui/auth-split";
import { PhoneField } from "@/components/ui/phone-field";
import { CitySelect } from "@/components/ui/city-select";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/cn";
import * as api from "@/lib/api-client";
import type { RegisterInput } from "@/lib/api-client";
import { SOMALI_NATIONAL_NUMBER_LENGTH } from "@/lib/somali-phone";

export function RegisterForm() {
  const { t } = useLanguage();

  const roles: { value: RegisterInput["role"]; label: string }[] = [
    { value: "TENANT", label: t("auth.register.roleTenantShort") },
    { value: "BUSINESS", label: t("auth.register.roleBusinessShort") },
  ];

  // Tenants see a home interior, businesses a house front; the panel cross-fades between them.
  const photos = [
    {
      src: "/hero/hero-3.jpg",
      title: t("auth.register.photoTenantTitle"),
      body: t("auth.register.photoTenantBody"),
    },
    {
      src: "/hero/hero-1.jpg",
      title: t("auth.register.photoBusinessTitle"),
      body: t("auth.register.photoBusinessBody"),
    },
  ];

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    city: "",
    password: "",
    role: "TENANT" as RegisterInput["role"],
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const photoIndex = form.role === "BUSINESS" ? 1 : 0;

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (form.phone.length !== SOMALI_NATIONAL_NUMBER_LENGTH) {
      setError(t("auth.register.phoneIncomplete"));
      return;
    }
    if (!form.city) {
      setError(t("auth.register.cityRequired"));
      return;
    }

    setLoading(true);
    try {
      await api.register({ ...form, phone: `+252${form.phone}` });
      setSubmittedEmail(form.email);
    } catch (err) {
      setError(err instanceof api.ApiClientError ? err.message : "Unable to register right now.");
    } finally {
      setLoading(false);
    }
  }

  if (submittedEmail) {
    return (
      <AuthSplit title={t("auth.register.checkInboxTitle")} photos={photos} active={photoIndex}>
        <Alert variant="success">{t("auth.register.checkInboxBody", { email: submittedEmail })}</Alert>
        {form.role === "BUSINESS" && (
          <div className="mt-3">
            <Alert variant="info">{t("auth.register.businessPendingNote")}</Alert>
          </div>
        )}
        <Link href="/login" className="mt-6 block">
          <Button className={authButtonClass}>{t("auth.register.goToLogin")}</Button>
        </Link>
      </AuthSplit>
    );
  }

  return (
    <AuthSplit
      title={t("auth.register.title")}
      subtitle={t("auth.register.subtitle")}
      photos={photos}
      active={photoIndex}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {error && <Alert variant="error">{error}</Alert>}

        <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1">
          {roles.map((role) => {
            const selected = form.role === role.value;
            return (
              <button
                key={role.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => update("role", role.value)}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-sm font-semibold transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300",
                  selected
                    ? "bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow-[0_6px_14px_-8px_rgba(225,29,72,0.8)]"
                    : "text-zinc-700 hover:text-zinc-900"
                )}
              >
                {role.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-3">
          <AuthInput
            label={t("auth.register.firstName")}
            icon={User}
            name="firstName"
            autoComplete="given-name"
            required
            value={form.firstName}
            onChange={(e) => update("firstName", e.target.value)}
          />
          <AuthInput
            label={t("auth.register.lastName")}
            icon={User}
            name="lastName"
            autoComplete="family-name"
            required
            value={form.lastName}
            onChange={(e) => update("lastName", e.target.value)}
          />
        </div>

        <AuthInput
          label={t("auth.register.email")}
          icon={Mail}
          type="email"
          name="email"
          autoComplete="email"
          placeholder={t("auth.register.emailPlaceholder")}
          required
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
        />
        <PhoneField
          label={t("auth.register.phone")}
          required
          value={form.phone}
          onChange={(digits) => update("phone", digits)}
        />
        <CitySelect
          label={form.role === "BUSINESS" ? t("auth.register.cityBusiness") : t("auth.register.cityTenant")}
          placeholder={t("auth.register.cityPlaceholder")}
          required
          size="md"
          value={form.city}
          onChange={(city) => update("city", city)}
        />
        <div className="flex flex-col gap-3">
          <PasswordField
            label={t("auth.register.password")}
            name="password"
            autoComplete="new-password"
            placeholder={t("auth.register.passwordPlaceholder")}
            required
            aria-describedby="password-hint"
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
          />
          <p id="password-hint" className="flex items-start gap-2 rounded-lg bg-zinc-100 px-3 py-2.5 text-xs leading-relaxed text-zinc-600">
            <Info aria-hidden className="mt-px h-4 w-4 shrink-0 text-zinc-500" />
            {t("auth.register.passwordHint")}
          </p>
        </div>

        <Button type="submit" loading={loading} className={cn(authButtonClass, "mt-2")}>
          {t("auth.register.submit")}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-zinc-600">
        {t("auth.register.haveAccount")}{" "}
        <Link href="/login" className="font-semibold text-rose-600 underline-offset-4 hover:text-rose-700 hover:underline">
          {t("auth.register.logIn")}
        </Link>
      </p>
    </AuthSplit>
  );
}
