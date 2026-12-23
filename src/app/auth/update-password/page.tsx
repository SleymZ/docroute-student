import type { Metadata } from "next";

import { UpdatePasswordScreen } from "@/components/UpdatePasswordScreen";
import { translatedMetadata } from "@/lib/page-metadata";

const metadata: Metadata = {
  title: "Update password",
  robots: {
    index: false,
    follow: false,
  },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}

export default function UpdatePasswordPage() {
  return <UpdatePasswordScreen />;
}
