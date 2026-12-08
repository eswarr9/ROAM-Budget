import { plaidConfig } from "@/lib/integrations/config";
import { fetchFromProvider } from "@/lib/integrations/fetch-route";
import { fetchBankTransactions } from "@/lib/integrations/plaid";

export const GET = (request: Request) =>
  fetchFromProvider(request, "bank", plaidConfig() !== null, fetchBankTransactions);
