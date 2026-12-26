import { describe, expect, it } from "vitest";
import { NOTIFICATION_COOLDOWN, SEEN_LIMIT, emptyNotificationState, notificationStorageKey, readNotificationState, selectNotifications, deliverNotifications, failedNotification } from "./notifications";

const alert = (id: string, kind = "burn", severity: "info" | "warning" | "serious" = "warning") => ({
  id, kind, severity, title: "Usage warning", detail: "Account utilization", created_at: "2026-10-01T00:00:00Z",
});

describe("browser notification receipts", () => {
  it("defaults off and excludes informational alerts", () => {
    expect(emptyNotificationState().enabled).toBe(false);
    expect(selectNotifications([alert("i", "burn", "info"), alert("s", "spike", "serious")], emptyNotificationState(), 100)).toEqual([alert("s", "spike", "serious")]);
  });
  it("dedups ids permanently and limits each kind to one delivery per six hours", () => {
    const state = { ...emptyNotificationState(), seen: ["old"], kinds: { burn: 100 } };
    expect(selectNotifications([alert("old", "spike"), alert("new"), alert("a", "spike"), alert("b", "spike")], state, 100 + NOTIFICATION_COOLDOWN - 1)).toEqual([alert("a", "spike")]);
    expect(selectNotifications([alert("old"), alert("new")], state, 100 + NOTIFICATION_COOLDOWN)).toEqual([alert("new")]);
  });
  it("records only successful delivery so failure cannot consume dedup or cooldown", () => {
    const initial = emptyNotificationState();
    const result = deliverNotifications([alert("failed"), alert("ok", "spike")], initial, 100, a => a.id !== "failed");
    expect(result.seen).toEqual(["ok"]);
    expect(result.kinds).toEqual({ spike: 100 });
    expect(initial.seen).toEqual([]);
    expect(selectNotifications([alert("failed")], result, 101)).toEqual([alert("failed")]);
  });
  it("keeps accounts isolated through separate receipts", () => {
    const first = deliverNotifications([alert("shared")], emptyNotificationState(), 100, () => true);
    expect(selectNotifications([alert("shared")], first, 101)).toEqual([]);
    expect(selectNotifications([alert("shared")], emptyNotificationState(), 101)).toHaveLength(1);
  });
  it("an asynchronous browser error removes only its receipt and restores the prior cooldown", () => {
    const initial = { ...emptyNotificationState(), enabled: true, kinds: { burn: 10 } };
    const accepted = deliverNotifications([alert("failed"), alert("ok", "spike")], initial, 100 + NOTIFICATION_COOLDOWN, () => true);
    const restored = failedNotification(accepted, alert("failed"), 100 + NOTIFICATION_COOLDOWN, 10);
    expect(restored).toEqual({ enabled: false, seen: ["ok"], kinds: { burn: 10, spike: 100 + NOTIFICATION_COOLDOWN } });
  });

  it("bounds a large receipt set but keeps active alerts suppressed", () => {
    const many = Array.from({ length: 1000 }, (_, i) => `old-${i}`);
    const active = alert("old-0", "spike"); // the oldest receipt is still an active alert
    const state = { ...emptyNotificationState(), enabled: true, seen: many };

    const next = deliverNotifications([active, alert("new", "burn")], state, 100, () => true);

    expect(next.seen.length).toBeLessThanOrEqual(SEEN_LIMIT + 2);
    expect(next.seen).toContain("old-0");
    expect(next.seen).toContain("new");
    expect(next.seen).not.toContain("old-1");
    // The active alert is not delivered again just because receipts aged out.
    expect(selectNotifications([active], next, 101)).toEqual([]);
  });

  it("reads a legacy state and bounds it on the next delivery", () => {
    const account = "3f2a6c1e-9b7d-4e2a-8c5f-1a2b3c4d5e6f";
    localStorage.setItem(notificationStorageKey(account), JSON.stringify({
      enabled: true, seen: Array.from({ length: 500 }, (_, i) => `id-${i}`), kinds: {},
    }));

    const legacy = readNotificationState(account);
    expect(legacy.seen).toHaveLength(500);

    // Same shape, so no migration step: the next delivery shrinks it.
    const next = deliverNotifications([alert("fresh")], legacy, 100, () => true);
    expect(next.seen.length).toBeLessThanOrEqual(SEEN_LIMIT + 1);
    expect(next.seen).toContain("id-499");
    expect(next.seen).not.toContain("id-0");
  });

  it("a backwards clock keeps the cooldown and a forward jump releases it", () => {
    const state = { ...emptyNotificationState(), kinds: { burn: 1_000_000 } };
    // The clock moved back before the recorded time: still inside the window.
    expect(selectNotifications([alert("a")], state, 500_000)).toEqual([]);
    // A forward jump past the recorded time releases the kind.
    expect(selectNotifications([alert("b")], state, 1_000_000 + NOTIFICATION_COOLDOWN)).toEqual([alert("b")]);
  });
});
