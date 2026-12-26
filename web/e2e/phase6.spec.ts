import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/status", route => route.fulfill({ status: 503, body: "unavailable" }));
});

test("status failure never blocks dashboard and disabled AI summary stays local", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("kpi-responses")).toBeVisible();
  // A failing optional status stays compact, with a manual check, and never blocks the dashboard.
  const status = page.getByRole("region", { name: "Anthropic service status" });
  await expect(status).toContainText("Could not check the optional service status");
  await expect(status.getByRole("button", { name: "Check again" })).toBeEnabled();
  await page.getByText("AI weekly summary", { exact: true }).click();
  await page.getByRole("button", { name: "Generate weekly summary" }).click();
  await expect(page.getByText("AI summaries are disabled.", { exact: true })).toBeVisible();
  await expect(page.getByText("Range:", { exact: false })).toHaveCount(0);
});

test("AI summary shows the returned range and never a stale one", async ({ page }) => {
  let release: () => void = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  let calls = 0;
  await page.route("**/api/weekly-summary", async route => {
    calls += 1;
    if (calls === 1) {
      return route.fulfill({ json: { status: "unavailable", text: null, detail: "Set ANTHROPIC_API_KEY to generate a summary.", start: null, end: null } });
    }
    if (calls === 2) {
      return route.fulfill({ json: { status: "ok", text: "First text", detail: "First detail", start: "2026-09-10", end: "2026-09-16" } });
    }
    if (calls === 3) {
      await pending;
      return route.fulfill({ json: { status: "ok", text: "Second text", detail: "Second detail", start: "2026-09-11", end: "2026-09-17" } });
    }
    return route.fulfill({ status: 503, json: { detail: "Unavailable" } });
  });

  await page.goto("/");
  await page.getByText("AI weekly summary", { exact: true }).click();
  const button = page.getByRole("button", { name: "Generate weekly summary" });

  // Missing key: the server's detail is shown, with no range.
  await button.click();
  await expect(page.getByText("Set ANTHROPIC_API_KEY to generate a summary.", { exact: true })).toBeVisible();
  await expect(page.getByText("Range:", { exact: false })).toHaveCount(0);

  // Success: the returned range is shown.
  await button.click();
  await expect(page.getByText("Range: 2026-09-10 to 2026-09-16", { exact: false })).toBeVisible();

  // In flight: the previous range is not presented as the new result.
  await button.click();
  await expect(page.getByText("Range: 2026-09-10 to 2026-09-16", { exact: false })).toHaveCount(0);
  release();
  await expect(page.getByText("Range: 2026-09-11 to 2026-09-17", { exact: false })).toBeVisible();

  // Failure: the error is shown and the old range is gone.
  await button.click();
  await expect(page.getByRole("alert")).toContainText("Could not generate summary");
  await expect(page.getByText("Range:", { exact: false })).toHaveCount(0);
});

test("service status retries only when asked", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/status", route => {
    calls += 1;
    if (calls === 1) return route.fulfill({ status: 503, json: { detail: "Unavailable" } });
    if (calls === 2) return route.fulfill({ json: null });
    return route.fulfill({ json: { indicator: "minor", description: "Elevated errors", url: "https://status.claude.com" } });
  });
  await page.goto("/");
  const status = page.getByRole("region", { name: "Anthropic service status" });
  await expect(status).toContainText("Could not check the optional service status");
  // No retry on its own: the count only moves with the button.
  await page.waitForTimeout(500);
  expect(calls).toBe(1);
  await status.getByRole("button", { name: "Check again" }).click();
  await expect(status).toContainText("offline mode may be on");
  await status.getByRole("button", { name: "Check again" }).click();
  await expect(status).toContainText("Elevated errors");
  await expect(status.getByRole("button")).toHaveCount(0);
  expect(calls).toBe(3);
});

test("Wrapped year, filters, share card and empty state", async ({ page }) => {
  await page.goto("/wrapped?year=2026");
  await expect(page.getByRole("heading", { name: "2026 Wrapped" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Model mix over time" })).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download share card" }).click();
  expect((await downloaded).suggestedFilename()).toBe("vibewatt-wrapped-2026.svg");
  await page.reload();
  await expect(page.getByLabel("Wrapped year")).toHaveValue("2026");
  await page.goto("/wrapped?year=2000");
  await expect(page.getByText("No stored usage for this year and selection. Sync local logs or choose another year.")).toBeVisible();
});

for (const width of [1440, 1024, 768, 390]) {
  test(`Wrapped and expanded tools fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/wrapped?year=2026");
    await expect(page.getByRole("heading", { name: "2026 Wrapped" })).toBeVisible();
    await page.locator("details").evaluateAll(elements => elements.forEach(element => element.setAttribute("open", "")));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("Wrapped loading and error states", async ({ page }) => {
  let release: () => void = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/wrapped**", async route => {
    await pending;
    await route.fulfill({ status: 500, contentType: "application/json", body: '{"detail":"fixture failure"}' });
  });
  await page.goto("/wrapped?year=2026");
  await expect(page.getByText("Loading year in review…")).toBeVisible();
  release();
  await expect(page.getByRole("heading", { name: "Could not load Wrapped" })).toBeVisible({ timeout: 15000 });
});

test("Wrapped year accepts a typed four-digit year", async ({ page }) => {
  // A-051: typing used to commit the first digit and unmount the input.
  await page.goto("/wrapped?year=2026");
  const input = page.getByLabel("Wrapped year");
  await input.fill("2025");
  await input.press("Enter");
  await expect(page).toHaveURL(/year=2025/);
  await expect(input).toHaveValue("2025");
  await expect(page.getByText("No project usage this year.")).toBeVisible();
});

test("Wrapped year clears the override when emptied and keeps invalid drafts", async ({ page }) => {
  // The server's report year, never the browser clock, decides the fallback.
  const context = await (await page.request.get("/api/report-context")).json() as { today: string };
  const currentYear = context.today.slice(0, 4);
  await page.goto("/wrapped?year=2000&source=claude-code");
  const input = page.getByLabel("Wrapped year");
  await expect(input).toHaveValue("2000");

  // An invalid number is never committed, so the draft survives.
  await input.fill("12");
  await input.press("Enter");
  await expect(page).toHaveURL(/year=2000/);
  await expect(input).toHaveValue("12");
  await expect(input).toHaveAttribute("aria-invalid", "true");

  // Clearing commits on Enter: the year override goes, other filters stay.
  await input.fill("");
  await input.press("Enter");
  await expect(page).not.toHaveURL(/year=/);
  await expect(page).toHaveURL(/source=claude-code/);
  await expect(page.getByRole("heading", { name: `${currentYear} Wrapped` })).toBeVisible();

  // Blur commits a valid year.
  await input.fill("2025");
  await page.getByRole("heading", { level: 1 }).click();
  await expect(page).toHaveURL(/year=2025/);

  // A draft is not lost when back/forward changes the URL mid-edit.
  await input.fill("2024");
  await page.goBack();
  await expect(page).toHaveURL(/\/wrapped\?source=claude-code$/);
  await expect(input).toHaveValue("2024");
  await page.goForward();
  await expect(page).toHaveURL(/year=2025/);
  await expect(input).toHaveValue("2024");
});

test("Overview explains why numbers differ from Claude's Stats", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Why these numbers differ from Claude's Stats").click();
  const table = page.getByRole("table", { name: "vibewatt compared with Claude's Stats" });
  await expect(table).toContainText("Input + output tokens");
  await expect(page.getByText("Session:", { exact: false })).toBeVisible();
});

test("project brief feedback follows the selected text and preserves keyboard fallback", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw new Error("denied"); } } });
  });
  let release: () => void = () => {};
  let calls = 0;
  await page.route("**/api/concierge?**", async route => {
    calls++;
    if (calls === 2) await new Promise<void>(resolve => { release = resolve; });
    await route.fulfill({ json: { project: "synthetic", text: `Synthetic brief ${calls}`, notes: [] } });
  });
  await page.goto("/?project=synthetic");
  await page.getByText("Project resume brief", { exact: true }).click();
  const prepare = page.getByRole("button", { name: "Prepare brief for synthetic" });
  await prepare.focus(); await page.keyboard.press("Enter");
  const brief = page.getByRole("textbox", { name: "Project resume brief" });
  await expect(brief).toHaveValue("Synthetic brief 1");
  const copy = page.getByRole("button", { name: "Copy brief", exact: true });
  await copy.focus(); await page.keyboard.press("Enter");
  const fallback = page.getByText("Select the brief text to copy it.", { exact: true });
  await expect(fallback).toBeVisible();
  await brief.focus(); await page.keyboard.press("ControlOrMeta+A");
  expect(await brief.evaluate((node: HTMLTextAreaElement) => node.value.slice(node.selectionStart, node.selectionEnd))).toBe("Synthetic brief 1");
  await prepare.click(); await expect(page.getByRole("button", { name: "Preparing…" })).toBeDisabled();
  await expect(brief).toHaveCount(0); await expect(fallback).toHaveCount(0);
  await expect.poll(() => calls).toBe(2);
  release(); await expect(brief).toHaveValue("Synthetic brief 2"); await expect(fallback).toHaveCount(0);
});
