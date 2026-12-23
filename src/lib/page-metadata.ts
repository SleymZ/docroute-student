import type { Metadata } from "next";

import { DEFAULT_LOCALE, LOCALES, LOCALE_TAGS, localizedPath, type Locale } from "@/i18n/config";
import { getLocale, getPathLocale, getT } from "@/i18n/server";

// Title, description, canonical address and the addresses in the other
// languages for a page that search engines may list. The English text is
// translated by the catalogs like everything else on the site.

export async function pageMetadata({
  path,
  title,
  description,
  absoluteTitle = false,
  titleSuffix = "",
  imageParams = "",
  index = true,
  locales = LOCALES,
}: {
  /** The address without a language prefix. */
  path: string;
  title: string;
  description: string;
  /** Without "| DocRoute" added by the root layout. */
  absoluteTitle?: boolean;
  /** Added after the translated title, already in the visitor's language. */
  titleSuffix?: string;
  /** Answers for the share picture (a timetable). */
  imageParams?: string;
  index?: boolean;
  /** The languages this page is complete in: only these are listed. */
  locales?: readonly Locale[];
}): Promise<Metadata> {
  const [t, locale, pathLocale] = await Promise.all([getT(), getLocale(), getPathLocale()]);
  const canonical = localizedPath(path, pathLocale ?? DEFAULT_LOCALE);
  const shownTitle = `${t(title)}${titleSuffix}`;
  const shownDescription = t(description);
  const image = `/api/timetable-image?${new URLSearchParams([...new URLSearchParams(imageParams), ["lang", locale]]).toString()}`;
  const images = [{ url: image, width: 1200, height: 630, alt: shownTitle }];
  return {
    title: absoluteTitle ? { absolute: shownTitle } : shownTitle,
    description: shownDescription,
    alternates: {
      canonical,
      languages: Object.fromEntries([
        ...locales.map((item) => [LOCALE_TAGS[item], localizedPath(path, item)]),
        ["x-default", path],
      ]),
    },
    openGraph: {
      type: "website",
      siteName: "DocRoute",
      title: shownTitle,
      description: shownDescription,
      url: canonical,
      images,
    },
    twitter: { card: "summary_large_image", title: shownTitle, description: shownDescription, images },
    ...(index && locales.includes(pathLocale ?? DEFAULT_LOCALE) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** Title and description of a page that search engines should not list, in
 *  the visitor's language. Everything else stays as written. */
export async function translatedMetadata(metadata: Metadata): Promise<Metadata> {
  const t = await getT();
  return {
    ...metadata,
    ...(typeof metadata.title === "string" ? { title: t(metadata.title) } : {}),
    ...(metadata.description ? { description: t(metadata.description) } : {}),
  };
}
