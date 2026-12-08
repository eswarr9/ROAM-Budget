import type { Metadata } from "next";
import { ImportsPage } from "@/components/imports/imports-page";

export const metadata: Metadata = { title: "Import" };

export default function Page() {
  return <ImportsPage />;
}
