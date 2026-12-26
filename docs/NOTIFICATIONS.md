# Browser notifications

The dashboard can show a browser notification when a warning or serious alert
appears - if you turn it on. It is only this dashboard tab's browser
notification: there is no desktop app notification daemon and no webhook, and
nothing leaves your machine.

## Turn it on

1. Click **Notifications: off** in the dashboard header. That click is the only
   thing that asks for permission; the button reads **Requesting…** while the
   browser prompt is open.
2. Allow it. The button then reads **Notifications: on**.
3. Leave the tab **visible and online**. Notifications are delivered only while
   this dashboard tab is visible and the browser is online; a hidden tab or an
   offline browser shows none (the alerts stay on the dashboard).
4. Click the button again to turn them off.

## What you get

- Only **warning** and **serious** alerts, at most one per kind every **six
  hours**, and never the same alert twice.
- Receipts are **per account**: each account in the header keeps its own record
  in this browser's local storage, so switching accounts does not mix them
  (Unknown account is its own entry).
- The notification is a copy of the alert; the dashboard list is still the
  record.

## When it stays off

| What you see | Why | What to do |
|---|---|---|
| **Notifications unavailable** | The browser has no Notification API, or the page is not in a secure context. | Use a current browser at `http://127.0.0.1` or over HTTPS. |
| **Notifications blocked. Allow them in browser settings to enable.** | Permission was denied. | Allow notifications for this site in the browser's site settings, then click the button again. |
| **Notifications off: browser storage unavailable.** | The browser refused local storage for the receipts. | The alerts still show on the dashboard; allow site data for this page if you want the setting to persist. |
| **Notifications off: browser delivery unavailable.** | The browser accepted the setting but could not show the notification, so it is turned off again. | Check the operating system's and browser's notification settings (including Do Not Disturb). |

These messages appear next to the button. Browser notifications are separate
from the alerts themselves: the dashboard always lists them, with or without
notifications.
