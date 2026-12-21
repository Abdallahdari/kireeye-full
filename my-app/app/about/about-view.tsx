"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language-provider";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600";

// The person who founded and built Guryo.
const FOUNDER_NAME = "Abdullahi Abdirizak Mohamed";
const FOUNDER_INITIALS = "AA";

export function AboutView() {
  const { t } = useLanguage();

  const problems = [1, 2, 3, 4].map((n) => ({ title: t(`about.problem${n}Title`), body: t(`about.problem${n}Body`) }));
  const solutions = [1, 2, 3, 4, 5, 6].map((n) => ({
    title: t(`about.solution${n}Title`),
    body: t(`about.solution${n}Body`),
  }));

  return (
    <div className="flex-1 bg-white">
      {/* Intro */}
      <section className="px-6 pb-16 pt-14 sm:pb-20 sm:pt-20">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-rose-700">{t("about.eyebrow")}</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-[-0.025em] text-[#16202B] sm:text-5xl">
            {t("about.title")}
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[#4A5868]">{t("about.subtitle")}</p>
        </div>
      </section>

      {/* The problem */}
      <section aria-labelledby="about-problem" className="bg-[#F3F5F7] px-6 py-20 sm:py-24">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[5fr_7fr] lg:gap-20">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#4A5868]">{t("about.problemEyebrow")}</p>
            <h2 id="about-problem" className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-[#16202B] sm:text-4xl">
              {t("about.problemTitle")}
            </h2>
            <p className="mt-5 max-w-md leading-relaxed text-[#4A5868]">{t("about.problemIntro")}</p>
          </div>
          <ol className="border-t border-[#D9DFE6]">
            {problems.map((item, i) => (
              <li key={item.title} className="grid gap-2 border-b border-[#D9DFE6] py-6 sm:grid-cols-[3rem_1fr] sm:gap-6">
                <span aria-hidden className="text-sm font-semibold tabular-nums text-[#9AA7B4]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-lg font-semibold text-[#16202B]">{item.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-[#4A5868]">{item.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* The solution */}
      <section aria-labelledby="about-solution" className="px-6 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-rose-700">{t("about.solutionEyebrow")}</p>
          <h2 id="about-solution" className="mt-3 max-w-2xl text-3xl font-semibold tracking-[-0.02em] text-[#16202B] sm:text-4xl">
            {t("about.solutionTitle")}
          </h2>
          <ul className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {solutions.map((item) => (
              <li key={item.title} className="border-t-2 border-rose-600 pt-5">
                <h3 className="text-lg font-semibold text-[#16202B]">{item.title}</h3>
                <p className="mt-2 leading-relaxed text-[#4A5868]">{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Founder */}
      <section aria-labelledby="about-founder" className="bg-[#16202B] px-6 py-20 text-white sm:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[auto_1fr] lg:gap-16">
          <div
            aria-hidden
            className="flex h-28 w-28 items-center justify-center rounded-full bg-rose-600 text-3xl font-semibold tracking-tight sm:h-36 sm:w-36 sm:text-4xl"
          >
            {FOUNDER_INITIALS}
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-rose-300">{t("about.founderEyebrow")}</p>
            <h2 id="about-founder" className="mt-3 text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
              {FOUNDER_NAME}
            </h2>
            <p className="mt-1 text-[#C9D6E3]">{t("about.founderRole")}</p>
            <blockquote className="mt-6 max-w-2xl border-l-2 border-rose-500 pl-5 text-lg leading-relaxed text-[#E4EAF0]">
              {t("about.founderQuote")}
            </blockquote>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="px-6 py-20">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <h2 className="max-w-xl text-2xl font-semibold tracking-[-0.015em] text-[#16202B] sm:text-3xl">{t("about.ctaTitle")}</h2>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/properties"
              className={`${focusRing} rounded-full bg-rose-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-rose-700`}
            >
              {t("about.ctaBrowse")}
            </Link>
            <Link
              href="/register"
              className={`${focusRing} rounded-full border border-[#D9DFE6] px-6 py-3 text-sm font-semibold text-[#16202B] transition-colors hover:border-[#16202B]`}
            >
              {t("about.ctaList")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
