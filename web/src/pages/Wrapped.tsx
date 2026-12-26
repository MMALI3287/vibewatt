import { Provenance } from "../components/Provenance";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { getWrapped } from "../api/client";
import { useFilters } from "../lib/filters";
import { fmtCompact, fmtUsd } from "../lib/format";
import { useTitle } from "../lib/title";
import { DataTable } from "../components/DataTable";

export function Wrapped() {
  useTitle("Wrapped");
  const [params, setParams] = useSearchParams();
  const [filters] = useFilters();
  const rawYear = params.get("year");
  const year = rawYear ? Number(rawYear) : undefined;
  const valid = year === undefined || (Number.isInteger(year) && year >= 1970 && year <= 9998);
  // The previous year stays on screen while the next one loads, so the year
  // input is never unmounted mid-typing (A-051).
  const query = useQuery({ queryKey: ["wrapped", year, filters.source, filters.project, filters.model],
    queryFn: () => getWrapped(year, filters), enabled: valid, placeholderData: keepPreviousData });
  const [draft, setDraft] = useState<string | null>(null);
  const isYear = (n: number) => Number.isInteger(n) && n >= 1970 && n <= 9998;
  // Empty drops the override; a valid year applies; anything else stays in the
  // input so a half-typed number is never thrown away by a blur or Enter.
  const draftInvalid = draft !== null && draft !== "" && !isYear(Number(draft));
  const commit = () => {
    if (draft === null || draftInvalid) return;
    const next = new URLSearchParams(params);
    if (draft) next.set("year", String(Number(draft))); else next.delete("year");
    // Keep source/project/model (and q) as they are; only the year changes.
    if (next.toString() !== params.toString()) setParams(next);
    setDraft(null);
  };
  if (!valid) return <section className="state" role="alert"><h1>Invalid year</h1><p>Choose a year from 1970 to 9998.</p>
    <button onClick={() => { const next = new URLSearchParams(params); next.delete("year"); setParams(next); }}>Use current year</button></section>;
  if (query.isPending) return <section className="state" aria-busy="true">Loading year in review…</section>;
  if (query.isError) return <section className="state state-error" role="alert"><h1>Could not load Wrapped</h1>
    <p>{query.error.message}</p><button onClick={() => query.refetch()}>Retry Wrapped</button></section>;
  const data = query.data;
  function download() {
    const lines = [`vibewatt · ${data.year}`, `${fmtCompact(data.stored_tokens)} tokens`,
      `${fmtUsd(data.stored_cost_usd)} API-equivalent cost`, `${data.stored_sessions} stored sessions`,
      `${data.longest_streak} day longest streak`, "Retained local + harvested usage. Not account-wide.",
      data.unpriced_turns ? `${data.unpriced_turns} unpriced responses excluded from cost.` : "Cost is not a subscription bill."];
    const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
    // The card takes its colours from the theme tokens, not literals (A-110).
    const css = getComputedStyle(document.documentElement);
    const paper = css.getPropertyValue("--s1").trim() || "white";
    const ink = css.getPropertyValue("--tp").trim() || "black";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="440" viewBox="0 0 900 440"><rect width="900" height="440" fill="${paper}"/>${lines.map((line, index) => `<text x="40" y="${65 + index * 50}" fill="${ink}" font-family="sans-serif" font-size="${index ? 22 : 32}">${escape(line)}</text>`).join("")}</svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const link = document.createElement("a"); link.href = url; link.download = `vibewatt-wrapped-${data.year}.svg`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="wrapped-page">
    <h1>{data.year} Wrapped</h1>
    <label>Year <input aria-label="Wrapped year" type="number" min="1970" max="9998"
      value={draft ?? String(data.year)} onChange={event => setDraft(event.target.value)}
      aria-invalid={draftInvalid}
      onBlur={commit} onKeyDown={event => { if (event.key === "Enter") commit(); }} /></label>
    {query.isFetching && <p role="status" className="muted">Loading {year ?? "the current year"}…</p>}
    <p>The year uses {data.timezone}. Source, project and model filters apply. Date-range filters are replaced by the selected calendar year.</p>
    {data.stored_sessions === 0 && <p role="status">No stored usage for this year and selection. Sync local logs or choose another year.</p>}
    {data.unpriced_turns > 0 && <p className="notice">{data.unpriced_turns} unpriced responses are excluded from cost. Cost totals are incomplete.</p>}
    <section className="card" aria-label="Year figures">
      <h2>Retained local and harvested usage</h2><p>Not account-wide. Local cost is an API-equivalent estimate. Harvested cost is cloud-reported. These totals are not your subscription bill.</p>
      <Provenance provenance={data.provenance_by_source?.local} />
      <Provenance provenance={data.provenance_by_source?.cloud} />
      <dl className="finding-metrics">
        <div><dt>Stored API-equivalent cost</dt><dd>{fmtUsd(data.stored_cost_usd)}</dd></div>
        <div><dt>Harvested portion</dt><dd>{fmtUsd(data.harvested_cost_usd)}</dd></div>
        <div><dt>Stored tokens</dt><dd>{fmtCompact(data.stored_tokens)}</dd></div>
        <div><dt>Stored sessions</dt><dd>{data.stored_sessions}</dd></div>
        <div><dt>Live local-log cost</dt><dd>{fmtUsd(data.local_summary.total.cost_usd)}</dd></div>
        <div><dt>API-equivalent / annual plan</dt><dd>{data.api_equivalent_multiple === null ? "Unavailable" : `${data.api_equivalent_multiple.toFixed(2)}×`}</dd></div>
        <div><dt>Busiest day by tokens</dt><dd>{data.busiest_day ?? "Unavailable"}</dd></div>
        <div><dt>Busiest local hour</dt><dd>{data.busiest_hour === null ? "Unavailable" : `${data.busiest_hour}:00`}</dd></div>
        <div><dt>Longest observed streak</dt><dd>{data.longest_streak} days</dd></div>
        <div><dt>Local cache-read savings</dt><dd>{data.cache_savings_usd === null ? "Unavailable: unpriced model" : fmtUsd(data.cache_savings_usd)}</dd></div>
      </dl>
      {data.biggest_session && <p>Biggest session by tokens: {data.biggest_session.title} · {fmtCompact(data.biggest_session.tokens)} tokens · {fmtUsd(data.biggest_session.cost_usd)} ({data.biggest_session.harvested ? "harvested" : "local"}).</p>}
      <button onClick={download}>Download share card</button><p>The card contains aggregate figures only, without project names or session titles.</p>
    </section>
    <section className="card"><h2>Top projects by tokens</h2>{data.top_projects.length === 0 ? <p>No project usage this year.</p> :
      <DataTable label="Top projects" rows={data.top_projects} columns={[
        { accessorKey: "name", header: "Project" },
        { accessorKey: "tokens", header: "Tokens", cell: info => fmtCompact(info.row.original.tokens) },
        { accessorKey: "cost_usd", header: "Cost", cell: info => fmtUsd(info.row.original.cost_usd) },
      ]} />}</section>
    <section className="card"><h2>Model mix over time</h2>{data.model_months.length === 0 ? <p>No model usage this year.</p> :
      <DataTable label="Model mix" rows={data.model_months} columns={[
        { accessorKey: "month", header: "Month" },
        { accessorKey: "model", header: "Model" },
        { accessorKey: "tokens", header: "Tokens", cell: info => fmtCompact(info.row.original.tokens) },
        { accessorKey: "cost_usd", header: "Cost", cell: info => fmtUsd(info.row.original.cost_usd) },
      ]} />}</section>
    <details className="card"><summary>Coverage and interpretation</summary>{data.notes.map(note => <p key={note}>{note}</p>)}</details>
  </section>;
}
