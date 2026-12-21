"use client";

import Image from "next/image";
import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeOff, Lock, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { useLanguage } from "@/components/language-provider";

export interface AuthPhoto {
  src: string;
  title: string;
  body: string;
}

/**
 * Login / register layout: a house photo panel on the left with a headline over it,
 * the form on the right. Several photos can be passed; `active` picks the one shown
 * and they cross-fade (register swaps it when the account type changes).
 */
export function AuthSplit({
  title,
  subtitle,
  photos,
  active = 0,
  children,
}: {
  title: string;
  subtitle?: string;
  photos: AuthPhoto[];
  active?: number;
  children: ReactNode;
}) {
  const current = photos[active] ?? photos[0];

  return (
    <div className="grid flex-1 bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Sticky just below the (sticky) site header, so on the long register form the photo
          and its headline stay in view while the form scrolls. */}
      <aside
        aria-hidden
        className="relative hidden overflow-hidden bg-[#16202B] lg:sticky lg:top-[6.45rem] lg:block lg:h-[calc(100svh-6.45rem)] lg:min-h-[34rem] lg:self-start"
      >
        {photos.map((photo, i) => (
          <Image
            key={photo.src}
            src={photo.src}
            alt=""
            fill
            priority={i === 0}
            sizes="50vw"
            className={cn(
              "object-cover transition-opacity duration-700 ease-out",
              i === active ? "opacity-100" : "opacity-0",
            )}
          />
        ))}
        {/* Darkens the lower part of the photo so the white headline reads. */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

        <div key={current.title} className="auth-caption-in absolute inset-x-0 bottom-0 p-10 xl:p-14">
          <p className="max-w-md text-5xl font-bold leading-[1.05] tracking-[-0.03em] text-balance text-white">
            {current.title}
          </p>
          <p className="mt-4 max-w-sm text-lg leading-relaxed text-white/85">{current.body}</p>
          <span className="mt-6 block h-1 w-24 rounded-full bg-gradient-to-r from-rose-600 to-orange-500" />
        </div>
      </aside>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-16 lg:py-16">
        <div className="mx-auto w-full max-w-[28rem]">
          <h1 className="text-[2rem] font-bold leading-tight tracking-[-0.03em] text-balance text-[#16202B]">
            {title}
          </h1>
          {subtitle && <p className="mt-3 text-base leading-relaxed text-zinc-500">{subtitle}</p>}
          <div className="auth-form mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Primary submit button style for the auth pages (rose → orange, like the site's sign-up button). */
export const authButtonClass =
  "w-full rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 py-3.5 text-base shadow-[0_8px_20px_-10px_rgba(225,29,72,0.7)] hover:from-rose-700 hover:to-orange-600";

const inputClass =
  "h-12 w-full rounded-xl border border-zinc-200 bg-white pr-3.5 pl-11 text-[0.95rem] text-zinc-900 outline-none transition-[border-color,box-shadow] placeholder:text-zinc-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-100";

interface AuthInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon: LucideIcon;
}

/** Labelled input with a leading icon. */
export const AuthInput = forwardRef<HTMLInputElement, AuthInputProps>(function AuthInput(
  { label, icon: Icon, id, className, ...props },
  ref,
) {
  const inputId = id ?? props.name;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-semibold text-[#16202B]">
        {label}
      </label>
      <div className="relative">
        <Icon aria-hidden className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-zinc-500" />
        <input ref={ref} id={inputId} className={cn(inputClass, className)} {...props} />
      </div>
    </div>
  );
});

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
}

/** Password input with a lock icon and a show / hide toggle. */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  { label, id, className, ...props },
  ref,
) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const inputId = id ?? props.name;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-semibold text-[#16202B]">
        {label}
      </label>
      <div className="relative">
        <Lock aria-hidden className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-zinc-500" />
        <input
          ref={ref}
          id={inputId}
          type={visible ? "text" : "password"}
          className={cn(inputClass, "pr-12", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-zinc-500 transition-colors hover:text-zinc-800 focus-visible:text-rose-600 focus-visible:outline-none"
        >
          {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
});
