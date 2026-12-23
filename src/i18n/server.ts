import { cookies, headers } from "next/headers";

import es from "./catalogs/es.json";
import hi from "./catalogs/hi.json";
import ru from "./catalogs/ru.json";
import zh from "./catalogs/zh.json";
import clientKeys from "./client-keys.json";
import { isLocale, LOCALE_COOKIE, LOCALE_HEADER, resolveLocale, type Locale } from "./config";
import { serverCatalogStore } from "./server-store";
import { buildCatalog, translateText, type Catalog, type Dictionary } from "./translate";

const dictionaries: Record<Exclude<Locale, "en">, Dictionary> = { ru, es, zh, hi };
const built = new Map<Locale, Catalog>();

/** Every translation: for pages that build texts in the browser. */
export function dictionaryFor(locale: Locale): Dictionary | null {
  return locale === "en" ? null : dictionaries[locale];
}

const browserDictionaries = new Map<Locale, Dictionary>();

/** Only what client components translate themselves (client-keys.json, made
 *  by `npm run i18n:client`). Pages are translated on the server, so the
 *  whole dictionary would only make them heavier. */
export function browserDictionaryFor(locale: Locale): Dictionary | null {
  if (locale === "en") return null;
  let dictionary = browserDictionaries.get(locale);
  if (!dictionary) {
    const all = dictionaries[locale];
    dictionary = Object.fromEntries(clientKeys.flatMap((key) => (all[key] ? [[key, all[key]]] : [])));
    browserDictionaries.set(locale, dictionary);
  }
  return dictionary;
}

export function catalogFor(locale: Locale): Catalog | null {
  if (locale === "en") return null;
  let catalog = built.get(locale);
  if (!catalog) {
    catalog = buildCatalog(locale, dictionaries[locale]);
    built.set(locale, catalog);
  }
  return catalog;
}

/** The language of the address (/ru/…), or null for an address without one. */
export async function getPathLocale(): Promise<Locale | null> {
  const value = (await headers()).get(LOCALE_HEADER);
  return isLocale(value) ? value : null;
}

/** The visitor's language: the address, the cookie, then the browser's
 *  languages. */
export async function getLocale(): Promise<Locale> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const fromPath = headerStore.get(LOCALE_HEADER);
  if (isLocale(fromPath)) return fromPath;
  return resolveLocale(cookieStore.get(LOCALE_COOKIE)?.value, headerStore.get("accept-language"));
}

/** Fill the per-request store the JSX runtime reads in server components.
 *  Every page awaits this first: the layout renders in parallel and is not
 *  rendered at all on client navigation, so a page cannot rely on it. */
export async function prepareServerLocale(): Promise<Locale> {
  const locale = await getLocale();
  const store = serverCatalogStore();
  store.catalog = catalogFor(locale);
  store.ready = true;
  return locale;
}

/** Translate text outside JSX on the server (metadata, emails). */
export async function getT() {
  const catalog = catalogFor(await getLocale());
  return (text: string) => translateText(catalog, text);
}
