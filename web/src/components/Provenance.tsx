import type { Summary } from "../api/client";
import { fmtTimestamp } from "../lib/format";



type Source = NonNullable<Summary["provenance"]>;

const SCOPES: Record<string, string> = { stored_local: "Local only", local: "Local only", harvested_session: "Harvested session", local_session: "Local session", account: "Account-wide", account_wide: "Account-wide", stored_cloud: "Harvested cloud only", harvested_cloud: "Harvested cloud only" };
const LABELS: Record<string, string> = {

  computed_local: "Computed from local logs", cloud_reported: "Cloud-reported",

  official: "Official", estimate: "Estimated API-equivalent",

};



export function Provenance({ summary, provenance }: { summary?: Summary; provenance?: Source | null }) {

  const source = provenance ?? summary?.provenance;

  if (!source) return null;

  const asOf = fmtTimestamp(source.as_of);

  return <p className="muted provenance">

    Usage: {LABELS[source.usage] ?? source.usage} · Cost: {LABELS[source.cost] ?? source.cost} · {SCOPES[source.scope] ?? source.scope.replaceAll("_", " ")} · {asOf.exact ? <>Stored as of <time dateTime={asOf.exact} title={asOf.exact}>{asOf.display}</time></> : "Source timestamp unavailable"}

  </p>;

}

