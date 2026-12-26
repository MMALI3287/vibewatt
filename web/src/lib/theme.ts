import { useCallback, useSyncExternalStore } from "react";

export type ThemeChoice = "system" | "light" | "dark";
const KEY = "vibewatt-theme";
// Read once so a choice saved before the rename is not lost.
const LEGACY_KEY = "ccburn-theme";

function read(): ThemeChoice {
  // The DOM attribute is what the page shows right now (index.html set it from
  // storage, or a previous choice set it while storage was blocked), so it wins
  // when the two disagree.
  const shown = document.documentElement.dataset.theme;
  if (shown === "light" || shown === "dark") return shown;
  try {
    const v = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

// One store for the page, not per component: AccountScope remounts the Header
// on an account switch, and the choice must survive that (especially when
// storage is blocked and it could not be saved).
let choice: ThemeChoice | null = null;
const listeners = new Set<() => void>();

function get(): ThemeChoice {
  return (choice ??= read());
}

function cycle(): void {
  const next: ThemeChoice = get() === "system" ? "light" : get() === "light" ? "dark" : "system";
  choice = next;
  const root = document.documentElement;
  if (next === "system") delete root.dataset.theme;
  else root.dataset.theme = next;
  try {
    if (next === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Private windows can throw; the in-memory choice still applies.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useTheme(): [ThemeChoice, () => void] {
  const choice = useSyncExternalStore(subscribe, get);
  return [choice, useCallback(cycle, [])];
}
