import type { Metadata, Viewport } from "next";
import { Inter, Sofia_Sans_Condensed } from "next/font/google";

import { ConsentedAnalytics } from "@/components/ConsentedAnalytics";
import { CookieNotice } from "@/components/CookieNotice";
import { SiteFooter } from "@/components/SiteFooter";
import { LocaleProvider } from "@/i18n/client";
import { LOCALE_TAGS } from "@/i18n/config";
import { browserDictionaryFor, prepareServerLocale } from "@/i18n/server";
import { getSiteUrl } from "@/lib/site-url";
import { themeInitScript } from "@/lib/theme";

import "./globals.css";

// Inter, the brand typeface from the DocRoute style board.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

// Sofia Sans, drawn for the city of Sofia and its public transport signs, with
// full Cyrillic: headings, names and dates of the timetable.
const sofia = Sofia_Sans_Condensed({
  variable: "--font-sofia",
  subsets: ["latin", "latin-ext", "cyrillic"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "Move to Europe on time | DocRoute",
    template: "%s | DocRoute",
  },
  description:
    "Choose your passport, country and date and see the day for every document: application, criminal record, apostille, embassy, residence permit. Free, no account.",
  applicationName: "DocRoute",
  openGraph: {
    type: "website",
    siteName: "DocRoute",
    title: "Move to Europe on time",
    description: "Your passport, your country, your date: the day for every document, counted from official rules.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Move to Europe on time",
    description: "Your passport, your country, your date: the day for every document, counted from official rules.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#101417" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The visitor's language (cookie or browser), for server components via
  // the JSX runtime and for client components via LocaleProvider.
  const locale = await prepareServerLocale();
  return (
    <html
      lang={LOCALE_TAGS[locale]}
      className={`${inter.variable} ${sofia.variable} h-full antialiased`}
      // The theme script below may set data-theme before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <LocaleProvider locale={locale} dictionary={browserDictionaryFor(locale)}>
          {children}
          <SiteFooter />
          <CookieNotice />
          <ConsentedAnalytics />
        </LocaleProvider>
      </body>
    </html>
  );
}
