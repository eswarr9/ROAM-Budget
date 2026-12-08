import type { Metadata } from "next";
import { TripsPage } from "@/components/trips/trips-page";

export const metadata: Metadata = { title: "Your trips" };

export default function Page() {
  return <TripsPage />;
}
