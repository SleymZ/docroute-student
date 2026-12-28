import type { ReactNode } from "react";

import { FullDictionary } from "@/i18n/FullDictionary";

export default function RouteLayout({ children }: { children: ReactNode }) {
  return <FullDictionary>{children}</FullDictionary>;
}
