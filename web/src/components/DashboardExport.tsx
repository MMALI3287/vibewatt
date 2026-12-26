import { useState } from "react";
import { getSessionFacets } from "../api/client";
import { getAccountPreference } from "../lib/account";
import { exportDashboardCsv, exportDashboardPng, exportFileName, STALE_EXPORT } from "../lib/exportView";
import "./DashboardExport.css";

/** The part of the view an export must not straddle: route, filters and account. */
function viewIdentity(): string {
  return `${window.location.href}\n${getAccountPreference().account ?? ""}`;
}

export function DashboardExport() {
  const [includeProjectNames, setIncludeProjectNames] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function downloadBlob(blob: Blob, extension: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = exportFileName(window.location.pathname, extension);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function download() {
    setBusy(true);
    setError("");
    // Facets and fonts are awaited before the DOM is cloned; a route, filter or
    // account change in that time must not mix two selections into one export.
    const identity = viewIdentity();
    const stillCurrent = () => viewIdentity() === identity;
    try {
      const app = document.querySelector<HTMLElement>(".app");
      if (!app) throw new Error("The dashboard is not ready to export.");
      let projects: string[] | undefined;
      if (!includeProjectNames) {
        try { projects = (await getSessionFacets()).projects; }
        catch { throw new Error("Project names could not be loaded. Retry before exporting with names masked."); }
        if (!stillCurrent()) throw new Error(STALE_EXPORT);
      }
      downloadBlob(await exportDashboardPng(app, { projects, includeProjectNames, stillCurrent }), "png");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "PNG export failed. Please try again.");
    } finally { setBusy(false); }
  }

  async function downloadCsv() {
    setBusy(true);
    setError("");
    try { downloadBlob(await exportDashboardCsv(), "csv"); }
    catch (failure) {
      setError(failure instanceof Error ? failure.message : "CSV export failed. Please try again.");
    } finally { setBusy(false); }
  }

  return <div className="dashboard-export-controls" data-export-exclude>
    <label><input type="checkbox" checked={includeProjectNames} disabled={busy}
      onChange={event => setIncludeProjectNames(event.target.checked)} />Include project names</label>
    <button type="button" disabled={busy} onClick={() => void download()}>{busy ? "Exporting…" : "Export PNG"}</button>
    <button type="button" disabled={busy} onClick={() => void downloadCsv()}>{busy ? "Exporting…" : "Download CSV"}</button>
    {error && <span role="alert">{error}</span>}
  </div>;
}
