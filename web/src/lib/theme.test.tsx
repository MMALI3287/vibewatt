import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Each test loads a fresh copy of the theme store (it is module-level state), together
// with a fresh React, so the hook and the renderer always come from the same instance.
async function mount() {
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { useTheme } = await import("./theme");
  const act = React.act as unknown as (callback: () => Promise<void>) => Promise<void>;

  function Probe() {
    const [choice, cycle] = useTheme();
    return React.createElement("button", { onClick: cycle }, choice);
  }

  const element = document.createElement("div");
  document.body.append(element);
  const root = createRoot(element);
  await act(async () => root.render(React.createElement(Probe)));
  return {
    button: element.querySelector("button")!,
    act,
    unmount: async () => { await act(async () => root.unmount()); element.remove(); },
  };
}

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => vi.restoreAllMocks());

describe("theme store", () => {
  it("cycles, persists and resets to system", async () => {
    localStorage.setItem("vibewatt-theme", "light");
    const view = await mount();
    expect(view.button.textContent).toBe("light");

    await view.act(async () => view.button.click());
    expect(view.button.textContent).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("vibewatt-theme")).toBe("dark");

    await view.act(async () => view.button.click());
    expect(view.button.textContent).toBe("system");
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(localStorage.getItem("vibewatt-theme")).toBeNull();
    await view.unmount();
  });

  it("keeps the choice across a remount when storage throws", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("blocked"); });

    const first = await mount();
    expect(first.button.textContent).toBe("system");
    await first.act(async () => first.button.click()); // light, in memory only
    expect(document.documentElement.dataset.theme).toBe("light");
    await first.unmount();

    // An account switch remounts the header: the label and the DOM must agree, and the
    // next cycle must continue from the shown theme.
    const second = await mount();
    expect(second.button.textContent).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    await second.act(async () => second.button.click());
    expect(second.button.textContent).toBe("dark");
    await second.unmount();
  });

  it("reads the legacy stored key", async () => {
    localStorage.setItem("ccburn-theme", "dark");
    const view = await mount();
    expect(view.button.textContent).toBe("dark");
    await view.unmount();
  });
});
