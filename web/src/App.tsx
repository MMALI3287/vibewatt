import { useLiveRefresh } from "./lib/liveRefresh";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Route, Routes, useLocation, type Location } from "react-router";
import { FilterBar } from "./components/FilterBar";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Placeholder } from "./pages/Placeholder";
import { Phase6Panels } from "./components/Phase6Panels";
import { preloadable } from "./lib/preloadable";

const Overview = preloadable(() => import("./pages/Overview").then(m => m.Overview));
const Sessions = preloadable(() => import("./pages/Sessions").then(m => m.Sessions));
const SessionModal = lazy(() => import("./pages/Sessions").then(m => ({ default: m.SessionModal })));
const Breakdown = preloadable(() => import("./pages/Breakdown").then(m => m.Breakdown));
const Analysis = preloadable(() => import("./pages/Analysis").then(m => m.Analysis));
const FindingModal = lazy(() => import("./pages/Analysis").then(m => ({ default: m.FindingModal })));
const Wrapped = preloadable(() => import("./pages/Wrapped").then(m => m.Wrapped));
const ROUTES = [Overview, Sessions, Breakdown, Analysis, Wrapped];

/** Routes that open over the page behind them; they manage their own focus. */
const isModalPath = (pathname: string) =>
  pathname.startsWith("/sessions/") || pathname.startsWith("/analysis/findings/");

/** A short name for each primary page, for the route announcement. */
const PAGE_NAMES: readonly [RegExp, string][] = [
  [/^\/$/, "Overview"],
  [/^\/sessions$/, "Sessions"],
  [/^\/projects$/, "Projects"],
  [/^\/models$/, "Models"],
  [/^\/analysis$/, "Analysis"],
  [/^\/wrapped$/, "Wrapped"],
];

const pageName = (pathname: string) =>
  PAGE_NAMES.find(([pattern]) => pattern.test(pathname))?.[1] ?? "Not found";

/** Warm every route chunk once the first view is idle, so later tab switches never show the fallback. */
function usePreloadRoutes() {
  useEffect(() => {
    const warm = () => ROUTES.forEach(route => void route.preload());
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warm);
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(warm, 1000);
    return () => window.clearTimeout(id);
  }, []);
}

export function App() {
  useLiveRefresh();
  usePreloadRoutes();
  const location = useLocation();
  const state = location.state as { backgroundLocation?: Location } | null;
  const modal = isModalPath(location.pathname);
  const background = modal ? state?.backgroundLocation : undefined;

  // One focus and announcement policy for primary page changes: the main
  // region takes focus and a short page name is announced. Query-only edits
  // keep their own focus, and the modal routes manage (and restore) theirs.
  const [announcement, setAnnouncement] = useState("");
  const previousPath = useRef<string | null>(null);
  useEffect(() => {
    const path = location.pathname;
    const previous = previousPath.current;
    previousPath.current = path;
    // The first render is a deep link: the browser's own load focus applies.
    if (previous === null || previous === path || modal || isModalPath(previous)) return;
    document.getElementById("main")?.focus();
    setAnnouncement(pageName(path));
  }, [location.pathname, modal]);

  return (
    <div className="app">
      <p className="visually-hidden route-announcer" role="status">{announcement}</p>
      {/* Skips the header and the six filter controls on every page (A-040). */}
      <a className="skip-link" href="#main">Skip to content</a>
      <Header />
      <FilterBar />
      <main className="main" id="main" tabIndex={-1}>
        <Suspense fallback={<p role="status">Loading view…</p>}>
        <Routes location={background ?? location}>
          <Route path="/" element={<Overview />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/sessions/:id" element={<Sessions />} />
          <Route path="/projects" element={<Breakdown dimension="project" />} />
          <Route path="/models" element={<Breakdown dimension="model" />} />
          <Route path="/analysis" element={<Analysis />} />
          <Route path="/analysis/findings/:id" element={<Analysis />} />
          <Route path="/wrapped" element={<Wrapped />} />
          <Route path="*" element={<Placeholder title="Not found" />} />
        </Routes>
        </Suspense>
        {/* Its own boundary: loading the modal chunk must not unmount the page behind it. */}
        <Suspense fallback={null}>
        <Routes>
          <Route path="/sessions/:id" element={<SessionModal hasBackground={Boolean(background)} />} />
          <Route path="/analysis/findings/:id" element={<FindingModal hasBackground={Boolean(background)} />} />
          <Route path="*" element={null} />
        </Routes>
        </Suspense>
        <Phase6Panels />
      </main>
      <Footer />
    </div>
  );
}
