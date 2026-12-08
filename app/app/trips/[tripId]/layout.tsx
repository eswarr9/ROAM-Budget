import { TripFrame } from "@/components/app-shell/trip-frame";
import { ExpenseDialogProvider } from "@/components/expenses/expense-dialog";
import { TripProvider } from "@/hooks/use-trip";

export default async function TripLayout({ children, params }: { children: React.ReactNode; params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  return (
    <TripProvider tripId={tripId}>
      <ExpenseDialogProvider>
        <TripFrame>{children}</TripFrame>
      </ExpenseDialogProvider>
    </TripProvider>
  );
}
