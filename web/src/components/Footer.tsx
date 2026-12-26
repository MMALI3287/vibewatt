import { useQuery } from "@tanstack/react-query";
import { getHealth } from "../api/client";
import { useRefreshPaused } from "../lib/liveRefresh";

export function Footer() {
  const health = useQuery({ queryKey: ["health"], queryFn: getHealth });
  const turns = health.data?.turns as { lo?: string | null; hi?: string | null } | undefined;
  const [paused, setPaused] = useRefreshPaused();

  return (
    <footer className="footer">
      <span>
        {health.isPending && "Checking data freshness…"}
        {health.isError && "Store status unavailable"}
        {health.data &&
          (turns?.hi ? `Local logs ${turns.lo} to ${turns.hi}` : "No local logs synced yet")}
        {health.data && ` · local sync ${health.data.last_sync ?? "time unavailable"}`}
        {health.data?.last_harvest && ` · last cloud harvest ${health.data.last_harvest}`}
      </span>
      <span>
        Overview, Projects and Models count local logs. Sessions and Wrapped add harvested
        cloud sessions. Local cost is an API-equivalent estimate. Harvested cost is cloud-reported.
        Plan utilization is the one account-wide number. Store views refresh every 60 seconds while visible.
        {paused && " Automatic refresh is paused in this tab; Sync and Retry still work."}
        Multi-page session lists require a manual reload.
      </span>
      <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)}>
        {paused ? "Resume automatic refresh" : "Pause automatic refresh"}
      </button>
      <nav aria-label="About vibewatt" className="footer-links">
        <a href="https://github.com/MMALI3287/vibewatt">Source</a>
        <a href="https://github.com/MMALI3287/vibewatt/blob/master/docs/DATA-SOURCES.md">Data sources</a>
        <a href="https://github.com/MMALI3287/vibewatt/blob/master/CONTRIBUTING.md">Contribute</a>
        <a href="https://github.com/MMALI3287/vibewatt/issues">Report a problem</a>
        <span>vibewatt v{__APP_VERSION__}</span>
      </nav>
    </footer>
  );
}
