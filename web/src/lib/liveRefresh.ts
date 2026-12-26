import { useEffect, useRef, useSyncExternalStore } from "react";
import { useQueryClient, type Query } from "@tanstack/react-query";

const STORE_QUERIES = new Set(["activity", "context", "quota", "summary", "health", "report-context", "session-facets", "sessions", "session", "blocks", "analysis", "finding", "reconciliation", "wrapped", "alerts"]);

export function canLiveRefresh(query: Query): boolean {
  if (!STORE_QUERIES.has(String(query.queryKey[0])) || query.state.fetchStatus !== "idle") return false;
  const data = query.state.data;
  // Infinite lists can grow without a bound. Keep the reader's loaded pages until an explicit reload.
  return !(query.queryKey[0] === "sessions" && typeof data === "object" && data !== null &&
    "pages" in data && Array.isArray(data.pages) && data.pages.length > 1);
}

// Pausing is per tab and lasts until it reloads; it is not persisted.
let paused = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export function setRefreshPaused(value: boolean): void {
  if (paused === value) return;
  paused = value;
  for (const listener of listeners) listener();
}

/** The tab's pause state and its setter, shared by the refresh loop and its control. */
export function useRefreshPaused(): [boolean, (value: boolean) => void] {
  return [useSyncExternalStore(subscribe, () => paused), setRefreshPaused];
}

export function useLiveRefresh() {
  const client = useQueryClient();
  const [isPaused] = useRefreshPaused();
  const refreshOnResume = useRef(false);
  useEffect(() => {
    if (isPaused) {
      refreshOnResume.current = true;
      return;
    }
    const refresh = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      void client.invalidateQueries({ predicate: canLiveRefresh, refetchType: "active" }, { cancelRefetch: false });
    };
    // Resuming catches up once under the same bounded rules, then the timer continues.
    if (refreshOnResume.current) {
      refreshOnResume.current = false;
      refresh();
    }
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, [client, isPaused]);
}
