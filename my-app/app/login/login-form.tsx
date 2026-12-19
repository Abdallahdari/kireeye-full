"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Mail } from "lucide-react";
import { AuthInput, AuthSplit, PasswordField, authButtonClass } from "@/components/ui/auth-split";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useAuth } from "@/components/auth-provider";
import { useLanguage } from "@/components/language-provider";
import * as api from "@/lib/api-client";

function LoginFormFields() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();
  const { t } = useLanguage();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { user } = await api.login(email, password);
      setUser(user);
      router.push(safeNextPath(searchParams.get("next")));
      router.refresh();
    } catch (err) {
      setError(err instanceof api.ApiClientError ? err.message : "Unable to log in right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthSplit
      title={t("auth.login.title")}
      subtitle={t("auth.login.subtitle")}
      photos={[{ src: "/hero/hero-2.jpg", title: t("auth.login.photoTitle"), body: t("auth.login.photoBody") }]}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {error && <Alert variant="error">{error}</Alert>}

        <AuthInput
          label={t("auth.login.email")}
          icon={Mail}
          type="email"
          name="email"
          autoComplete="email"
          placeholder={t("auth.login.emailPlaceholder")}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div className="flex flex-col gap-3">
          <PasswordField
            label={t("auth.login.password")}
            name="password"
            autoComplete="current-password"
            placeholder={t("auth.login.passwordPlaceholder")}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Link
            href="/forgot-password"
            className="self-end text-sm font-semibold text-rose-600 underline-offset-4 hover:text-rose-700 hover:underline"
          >
            {t("auth.login.forgotPassword")}
          </Link>
        </div>

        <Button type="submit" loading={loading} className={cn(authButtonClass, "mt-2")}>
          {t("auth.login.submit")}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-zinc-600">
        {t("auth.login.noAccount")}{" "}
        <Link href="/register" className="font-semibold text-rose-600 underline-offset-4 hover:text-rose-700 hover:underline">
          {t("auth.login.signUp")}
        </Link>
      </p>
    </AuthSplit>
  );
}

export function LoginForm() {
  return (
    <Suspense>
      <LoginFormFields />
    </Suspense>
  );
}

/** Only same-site paths ("/x"), never "//evil.site", "/\\evil.site" or "https://…". */
function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/dashboard";
  return next;
}
