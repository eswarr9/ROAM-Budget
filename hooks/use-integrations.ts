"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

const stateSchema = z.enum(["unconfigured", "signed_out", "disconnected", "connected"]);
const responseSchema = z.object({ gmail: stateSchema, bank: stateSchema });

export type IntegrationState = z.infer<typeof stateSchema> | "loading" | "error";

/** Live state of the optional integrations, as reported by the server. */
export function useIntegrations(): { gmail: IntegrationState; bank: IntegrationState } {
  const [state, setState] = useState<{ gmail: IntegrationState; bank: IntegrationState }>({ gmail: "loading", bank: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/integrations", { cache: "no-store", signal: controller.signal })
      .then(async (response) => setState(responseSchema.parse(await response.json())))
      .catch(() => {
        if (!controller.signal.aborted) setState({ gmail: "error", bank: "error" });
      });
    return () => controller.abort();
  }, []);
  return state;
}
