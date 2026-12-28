import type { ReactNode } from "react";

import { LocaleProvider } from "./client";
import { dictionaryFor, prepareServerLocale } from "./server";

/** For pages whose client components build texts themselves (routes, the
 *  university results, a country with its passport block): the browser gets
 *  every translation there, not only the short list of the root layout. */
export async function FullDictionary({ children }: { children: ReactNode }) {
  const locale = await prepareServerLocale();
  const dictionary = dictionaryFor(locale);
  if (!dictionary) return children;
  return (
    <LocaleProvider locale={locale} dictionary={dictionary}>
      {children}
    </LocaleProvider>
  );
}
