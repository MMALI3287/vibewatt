import { useEffect, useRef, useState } from "react";

/**
 * Copies the current view's URL. The URL is the whole shareable view state (route,
 * filters, search, Wrapped year, open session); account selection and usage records
 * live in the local instance and are never part of it.
 */
export function CopyLink() {
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  // The fallback is useless unless the link is ready to copy.
  useEffect(() => {
    if (manual !== null) input.current?.select();
  }, [manual]);

  const copy = async () => {
    const href = window.location.href;
    // Cleared first, so repeating the same result is announced again.
    setMessage("");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(href);
      setManual(null);
      setMessage("Link copied. It opens on the recipient's own local instance; account selection and usage records are not included.");
    } catch {
      setManual(href);
      setMessage("Could not copy automatically. The link below is selected: copy it with Ctrl+C (Cmd+C on macOS).");
    }
  };

  return (
    <>
      <button type="button" onClick={() => void copy()}
        title="Copy a link to this view. It opens on the recipient's own local instance and does not carry account selection or usage records.">
        Copy link
      </button>
      {manual !== null && (
        <input ref={input} className="copy-link-input" aria-label="Link to this view" readOnly
          value={manual} onFocus={event => event.currentTarget.select()} />
      )}
      {message && <small role="status" className="muted copy-link-status">{message}</small>}
    </>
  );
}
