"use client";
import { useEffect, useRef } from "react";
/** A link that ends in #passcode signs in by itself. Browsers never send that part to any server. */
export function KeyField() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { const code = decodeURIComponent(location.hash.slice(1)); if (!code || !ref.current) return; history.replaceState(null, "", location.pathname); ref.current.value = code; ref.current.form?.classList.add("going"); ref.current.form?.requestSubmit(); }, []);
  return <input ref={ref} name="code" type="password" required autoFocus autoComplete="current-password" />;
}
