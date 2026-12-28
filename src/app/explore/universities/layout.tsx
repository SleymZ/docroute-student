import type { ReactNode } from "react";

import { FullDictionary } from "@/i18n/FullDictionary";

export default function UniversityResultsLayout({ children }: { children: ReactNode }) {
  return <FullDictionary>{children}</FullDictionary>;
}
