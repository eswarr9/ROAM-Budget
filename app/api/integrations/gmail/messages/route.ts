import { googleConfig } from "@/lib/integrations/config";
import { fetchFromProvider } from "@/lib/integrations/fetch-route";
import { fetchReceipts } from "@/lib/integrations/google";

export const GET = (request: Request) => fetchFromProvider(request, "gmail", googleConfig() !== null, fetchReceipts);
