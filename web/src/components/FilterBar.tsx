import { useQuery } from "@tanstack/react-query";
import { getReportContext, getSessionFacets, getSummary } from "../api/client";
import { DEFAULT_FILTERS, sourceLabel, toSource, useFilters, type Metric } from "../lib/filters";

// Options come from the unfiltered summary so picking one value never hides the others.
export function FilterBar() {
  const [filters, update] = useFilters();
  const context = useQuery({ queryKey: ["report-context"], queryFn: getReportContext });
  const options = useQuery({
    queryKey: ["summary", DEFAULT_FILTERS],
    queryFn: () => getSummary(DEFAULT_FILTERS),
  });
  const keys = (o?: Record<string, unknown>) => Object.keys(o ?? {}).sort();
  const facets = useQuery({ queryKey: ["session-facets"], queryFn: getSessionFacets });
  const merge = (local: string[], stored?: string[]) => [...new Set([...local, ...(stored ?? [])])].sort();
  const sources = merge(keys(options.data?.by_source), facets.data?.sources);
  const projects = merge(keys(options.data?.by_project), facets.data?.projects);
  const models = merge(keys(options.data?.by_model), facets.data?.models);
  // ISO days compare as strings. Equal dates are a valid one-day range; a
  // reversed one is kept as entered (the server is the final authority) and
  // only explained here.
  const reversed = filters.from !== null && filters.to !== null && filters.from > filters.to;

  return (
    <form className="filters" aria-label="Filters" onSubmit={(e) => e.preventDefault()}>
      <label>
        Date preset
        <select aria-label="Date preset" value={context.data ? matchingPreset(filters.from, filters.to, context.data.today) : ""} disabled={!context.data} onChange={event => {
          const value = event.target.value;
          // "custom" is a label for a manual range, not something to apply.
          if (!context.data || value === "custom") return;
          update(datePreset(value, context.data.today));
        }}>
          <option value="">Choose range</option>
          <option value="today">Today</option>
          <option value="week">Last 7 days</option>
          <option value="month">This month</option>
          <option value="all">All time</option>
          <option value="custom">Custom range</option>
        </select>
      </label>
      <label>
        From
        <input
          type="date"
          name="from"
          value={filters.from ?? ""}
          aria-invalid={reversed || undefined}
          aria-describedby={reversed ? "date-range-error" : undefined}
          onChange={(e) => update({ from: e.target.value || null })}
        />
      </label>
      <label>
        To
        <input
          type="date"
          name="to"
          value={filters.to ?? ""}
          aria-invalid={reversed || undefined}
          aria-describedby={reversed ? "date-range-error" : undefined}
          onChange={(e) => update({ to: e.target.value || null })}
        />
      </label>
      {reversed && <span id="date-range-error" role="alert" className="field-error">
        From {filters.from} is after To {filters.to}. The dates stay as entered; fix one of them to load data. The
        server rejects a reversed range.
      </span>}
      <label>
        Provider / surface
        <select name="source" value={filters.source} onChange={(e) => update({ source: toSource(e.target.value) })}>
          <option value="all">{sourceLabel("all")}</option>
          <option value="claude">{sourceLabel("claude")}</option>
          {withCurrent(sources, filters.source === "all" || filters.source === "claude" ? null : filters.source).map((s) => (
            <option key={s} value={s}>
              {sourceLabel(s)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Project
        <select
          name="project"
          value={filters.project ?? ""}
          onChange={(e) => update({ project: e.target.value || null })}
        >
          <option value="">All</option>
          {withCurrent(projects, filters.project).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>
      <label>
        Model
        <select
          name="model"
          value={filters.model ?? ""}
          onChange={(e) => update({ model: e.target.value || null })}
        >
          <option value="">All</option>
          {withCurrent(models, filters.model).map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label>
        Metric
        <select
          name="metric"
          value={filters.metric}
          onChange={(e) => update({ metric: e.target.value as Metric })}
        >
          <option value="cost">Cost</option>
          <option value="tokens">Tokens</option>
        </select>
      </label>
      <button type="button" onClick={() => update(DEFAULT_FILTERS)}>
        Reset
      </button>
      {context.data && <span className="muted">Report days: {context.data.timezone} · start {context.data.day_start_hour}:00</span>}
      {context.isError && <span role="status">Date presets unavailable</span>}
      {(facets.isError || options.isError) && <span role="alert">
        Some filter choices could not load; the current selection still applies.{" "}
        <button type="button" onClick={() => { void facets.refetch(); void options.refetch(); }}>Retry choices</button>
      </span>}
    </form>
  );
}

// A value from a shared URL must stay selectable before the options load, or the select shows "All".
function withCurrent(list: string[], current: string | null): string[] {
  return current && !list.includes(current) ? [current, ...list] : list;
}

export function datePreset(preset: string, today: string): { from: string | null; to: string | null } {
  if (preset === "all") return { from: null, to: null };
  const day = new Date(`${today}T12:00:00Z`);
  if (preset === "week") day.setUTCDate(day.getUTCDate() - 6);
  if (preset === "month") day.setUTCDate(1);
  return { from: day.toISOString().slice(0, 10), to: today };
}

export type DatePresetValue = "today" | "week" | "month" | "all" | "custom";

/**
 * Which preset the effective range exactly equals, computed from the report's
 * today. Only an exact match is named: a range is shown as "custom" (never
 * relabelled or rewritten) once the server's today moves past it. Presets are
 * checked narrowest first, so an ambiguous day (the 7th, where a week and the
 * month start together) reads as the shorter one.
 */
export function matchingPreset(from: string | null, to: string | null, today: string): DatePresetValue {
  for (const preset of ["today", "week", "month", "all"] as const) {
    const range = datePreset(preset, today);
    if (range.from === from && range.to === to) return preset;
  }
  return "custom";
}
