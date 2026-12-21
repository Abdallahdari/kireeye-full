import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/auth-provider";
import { LanguageProvider } from "@/components/language-provider";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getCurrentUser } from "@/lib/api-server";
import { SEO_KEYWORDS, SITE_CONTACT, SITE_URL } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_TITLE = "Guryo — Guri kiro ah iyo iib ah Soomaaliya | Houses for rent in Somalia";
const SITE_DESCRIPTION =
  "Raadi guri kiro ah ama iib ah oo Muqdisho, Hargeysa, Garoowe iyo Soomaaliya oo dhan ah, kana yimid ganacsiyo la hubiyay. Find houses and apartments for rent (kiro) and for sale across Somalia on Guryo.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  applicationName: "Guryo",
  keywords: SEO_KEYWORDS,
  openGraph: {
    type: "website",
    siteName: "Guryo",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: "/hero/hero-1.jpg", width: 1920, height: 1274, alt: "Guryo — homes in Somalia" }],
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION, images: ["/hero/hero-1.jpg"] },
  robots: { index: true, follow: true },
  // Google Search Console "HTML tag" verification: set NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
  // to the code in content="..." from Search Console.
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

// Tells Google the brand name, so searches for "Guryo" show this site.
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Guryo",
      alternateName: ["Guryo kiro", "Guryo Somalia", "Guryo Soomaaliya"],
      url: SITE_URL,
      inLanguage: ["so", "en"],
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Guryo",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
      email: SITE_CONTACT.email,
      telephone: SITE_CONTACT.phone,
      address: { "@type": "PostalAddress", streetAddress: SITE_CONTACT.address, addressCountry: "SO" },
    },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-zinc-900">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }}
        />
        <LanguageProvider>
          <AuthProvider initialUser={user}>
            <Header />
            <div className="flex flex-1 flex-col">{children}</div>
            <Footer />
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
