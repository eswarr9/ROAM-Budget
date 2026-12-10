import type { Metadata } from "next";
import { CardPage } from "@/components/card/card-page";

export const metadata: Metadata = { title: "ROAM Card" };

export default function Page() {
  return <CardPage />;
}
