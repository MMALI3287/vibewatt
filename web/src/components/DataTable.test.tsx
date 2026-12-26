import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "./DataTable";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

interface Row { name: string }

const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];
const rows: Row[] = Array.from({ length: 45 }, (_, index) => ({ name: `Row ${index + 1}` }));

let root: Root;
let element: HTMLDivElement;

beforeEach(async () => {
  element = document.createElement("div");
  document.body.append(element);
  root = createRoot(element);
  await act(async () => root.render(<DataTable rows={rows} columns={columns} label="Demo table" />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  element.remove();
});

function pager() {
  const nav = element.querySelector("nav.pager")!;
  const [previous, next] = [...nav.querySelectorAll("button")] as HTMLButtonElement[];
  const status = nav.querySelector("[role=status]")!;
  return { nav, previous, next, status };
}

describe("DataTable pagination", () => {
  it("names the navigation, announces the page politely and keeps focus predictable", async () => {
    const { nav, previous, next, status } = pager();
    expect(nav.getAttribute("aria-label")).toBe("Demo table pagination");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toBe("Page 1 of 3");
    expect(previous.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    // The activated button stays focused while it remains enabled.
    next.focus();
    await act(async () => next.click());
    expect(status.textContent).toBe("Page 2 of 3");
    expect(document.activeElement).toBe(next);

    // On the last page Next is disabled, so focus moves to Previous.
    next.focus();
    await act(async () => next.click());
    expect(status.textContent).toBe("Page 3 of 3");
    expect(next.disabled).toBe(true);
    expect(document.activeElement).toBe(previous);

    // Back on the first page, Previous is disabled, so focus moves to Next.
    previous.focus();
    await act(async () => previous.click());
    previous.focus();
    await act(async () => previous.click());
    expect(status.textContent).toBe("Page 1 of 3");
    expect(previous.disabled).toBe(true);
    expect(document.activeElement).toBe(next);
  });

  it("hides the pager when filtering leaves one page", async () => {
    await act(async () => root.render(<DataTable rows={rows.slice(0, 5)} columns={columns} label="Demo table" />));
    expect(element.querySelector("nav.pager")).toBeNull();
  });
});
