import { useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAccountPreference } from "../lib/account";

/**
 * One retry for a transient failure, but never for a 4xx (reversed dates, a bad
 * parameter): the same request would fail the same way and only repeat the
 * error. API errors carry their HTTP status at the start of the message.
 */
function retryQuery(failureCount: number, error: Error): boolean {
  return failureCount < 1 && !/^4\d\d\b/.test(error.message);
}

function AccountQueries({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: retryQuery, refetchOnWindowFocus: false } },
  }));
  useEffect(() => () => { void client.cancelQueries(); client.clear(); }, [client]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export function AccountScope({ children }: { children: ReactNode }) {
  const { account } = useAccountPreference();
  // A new account gets fresh query and component state, including pending requests.
  return <AccountQueries key={account ?? ""}>{children}</AccountQueries>;
}
