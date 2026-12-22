import { expect, test, type Page } from "@playwright/test";

// Capture what the page would put on the clipboard, without OS clipboard permissions.
function captureClipboard() {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: async (text: string) => { (window as unknown as { copied?: string }).copied = text; } },
  });
}

const copied = (page: Page) =>
  page.evaluate(() => (window as unknown as { copied?: string }).copied ?? "");

test("copy link carries the route and query and says what it does not carry", async ({ page }) => {
  await page.addInitScript(captureClipboard);
  await page.goto("/sessions?project=Demo%20Project&q=a%2Fb&metric=tokens");
  await page.getByRole("button", { name: "Copy link" }).click();

  const url = new URL(await copied(page));
  expect(url.pathname).toBe("/sessions");
  expect(url.searchParams.get("project")).toBe("Demo Project");
  expect(url.searchParams.get("q")).toBe("a/b");
  expect(url.searchParams.get("metric")).toBe("tokens");

  const status = page.locator(".copy-link-status");
  await expect(status).toContainText("Link copied");
  await expect(status).toContainText("own local instance");
  await expect(status).toContainText("account selection and usage records are not included");
});

test("copy link includes the Wrapped year and the open session", async ({ page }) => {
  await page.addInitScript(captureClipboard);

  await page.goto("/wrapped?year=2024");
  await page.locator("header").getByRole("button", { name: "Copy link" }).click();
  let url = new URL(await copied(page));
  expect(url.pathname).toBe("/wrapped");
  expect(url.searchParams.get("year")).toBe("2024");

  // The session dialog is modal, so it has its own copy action.
  await page.goto("/sessions/s1?project=demo");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Copy link" }).click();
  url = new URL(await copied(page));
  expect(url.pathname).toBe("/sessions/s1");
  expect(url.searchParams.get("project")).toBe("demo");
});

test("copy link with no filters copies the bare route", async ({ page }) => {
  await page.addInitScript(captureClipboard);
  await page.goto("/");
  await page.getByRole("button", { name: "Copy link" }).click();

  const url = new URL(await copied(page));
  expect(url.pathname).toBe("/");
  expect(url.search).toBe("");
});

test("a refused clipboard falls back to a selected link", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async () => { throw new Error("denied"); } },
    });
  });
  await page.goto("/projects?project=demo");
  await page.getByRole("button", { name: "Copy link" }).click();

  const field = page.getByLabel("Link to this view");
  await expect(field).toBeVisible();
  await expect(field).toHaveValue(/\/projects\?project=demo/);
  // Selected, so a keyboard copy works.
  expect(await field.evaluate((element: HTMLInputElement) =>
    element.selectionStart === 0 && element.selectionEnd === element.value.length)).toBe(true);
  await expect(page.locator(".copy-link-status")).toContainText("Could not copy automatically");
});

test("copy link still works when account storage is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() { throw new Error("storage blocked"); },
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => { (window as unknown as { copied?: string }).copied = text; } },
    });
  });
  await page.goto("/");

  await expect(page.getByText("Storage unavailable: account selection lasts until reload.")).toBeVisible();
  await page.getByRole("button", { name: "Copy link" }).click();
  expect(await copied(page)).toContain("http");
});
