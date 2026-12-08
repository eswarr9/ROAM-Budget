import type { Metadata } from "next";
import { TripDashboard } from "@/components/dashboard/trip-dashboard";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <TripDashboard />;
}
