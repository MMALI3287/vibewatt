import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ShortcutsDialog } from "./ShortcutsDialog";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root;
let element: HTMLDivElement;

beforeEach(() => {
  // jsdom has the element but not the modal behaviour.
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  element = document.createElement("div");
  document.body.append(element);
  root = createRoot(element);
});

afterEach(async () => {
  await act(async () => root.unmount());
  element.remove();
});

async function mount() {
  await act(async () => root.render(<ShortcutsDialog />));
}

function press(key: string, target: EventTarget = document.body) {
  return act(async () => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
}

describe("ShortcutsDialog", () => {
  it("opens on ? and lists the shortcuts", async () => {
    await mount();
    const dialog = element.querySelector("dialog")!;
    expect(dialog.open).toBe(false);

    await press("?");

    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain("Focus session search");
  });

  it("does not open while typing ? into an input", async () => {
    await mount();
    const input = document.createElement("input");
    document.body.append(input);

    await press("?", input);

    expect(element.querySelector("dialog")!.open).toBe(false);
    input.remove();
  });
});
