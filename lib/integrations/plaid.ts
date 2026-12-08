import "server-only";
import { z } from "zod";
import type { BankTransaction } from "@/lib/imports/bank";
import { siteUrl } from "@/lib/site";
import { plaidConfig } from "./config";
import { providerRequest } from "./request";

const PAGE = 500;
const MAX_TRANSACTIONS = 2000;

function call<T>(path: string, body: object, schema: z.ZodType<T>): Promise<T> {
  const config = plaidConfig();
  if (!config) throw new Error("Bank connection is not configured");
  return providerRequest(
    "plaid",
    config.baseUrl + path,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_id: config.clientId, secret: config.secret, ...body }),
    },
    schema,
  );
}

/** Plaid hosts the whole bank sign-in, so bank credentials never touch this app. */
export async function createBankLink(userId: string): Promise<{ linkToken: string; url: string }> {
  const result = await call(
    "/link/token/create",
    {
      client_name: "ROAM Budget",
      language: "en",
      country_codes: plaidConfig()?.countries,
      products: ["transactions"],
      user: { client_user_id: userId },
      hosted_link: { completion_redirect_uri: `${siteUrl()}/api/integrations/bank/callback` },
    },
    z.object({ link_token: z.string(), hosted_link_url: z.url({ protocol: /^https$/, hostname: /(^|\.)plaid\.com$/ }) }),
  );
  return { linkToken: result.link_token, url: result.hosted_link_url };
}

/** Plaid redirects back whether or not the user finished, so ask Plaid for the outcome. */
export async function finishBankLink(linkToken: string): Promise<string | null> {
  const session = await call(
    "/link/token/get",
    { link_token: linkToken },
    z.object({
      link_sessions: z
        .array(
          z.object({
            results: z.object({ item_add_results: z.array(z.object({ public_token: z.string() })).nullish() }).nullish(),
          }),
        )
        .nullish(),
    }),
  );
  const publicToken = session.link_sessions?.flatMap((s) => s.results?.item_add_results ?? [])[0]?.public_token;
  if (!publicToken) return null;
  const item = await call("/item/public_token/exchange", { public_token: publicToken }, z.object({ access_token: z.string() }));
  return item.access_token;
}

const transactionSchema = z.object({
  transaction_id: z.string(),
  date: z.string(),
  name: z.string().nullish(),
  merchant_name: z.string().nullish(),
  amount: z.number(),
  iso_currency_code: z.string().nullish(),
  pending: z.boolean(),
});

/** Plaid reports money leaving the account as a positive amount. */
export function toBankTransaction(t: z.infer<typeof transactionSchema>): BankTransaction {
  return {
    id: t.transaction_id,
    date: t.date,
    description: (t.merchant_name || t.name || "Bank transaction").slice(0, 1000),
    amount: String(Math.abs(t.amount)),
    currency: t.iso_currency_code ?? "",
    direction: t.amount >= 0 ? "debit" : "credit",
    pending: t.pending,
  };
}

export async function fetchBankTransactions(accessToken: string, from: string, to: string): Promise<BankTransaction[]> {
  const all: BankTransaction[] = [];
  for (;;) {
    const page = await call(
      "/transactions/get",
      { access_token: accessToken, start_date: from, end_date: to, options: { count: PAGE, offset: all.length } },
      z.object({ transactions: z.array(transactionSchema), total_transactions: z.number() }),
    );
    all.push(...page.transactions.map(toBankTransaction));
    if (page.transactions.length === 0 || all.length >= Math.min(page.total_transactions, MAX_TRANSACTIONS)) {
      return all.slice(0, MAX_TRANSACTIONS);
    }
  }
}

export async function removeBankItem(accessToken: string): Promise<void> {
  await call("/item/remove", { access_token: accessToken }, z.object({}));
}
