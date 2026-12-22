"use client";
import { useEffect, useRef, useState } from "react";
import { send, useSend } from "./ui";

export type FieldSpec = { name: string; label: string; type?: "text" | "area" | "number" | "date" | "url" | "select" | "pick" | "hidden"; options?: [string, string][]; optional?: boolean; hint?: string; value?: string | number | null; rows?: number; show?: (v: Record<string, string>) => boolean; half?: boolean };
const NAME = "rsf-name";
export const myName = () => { try { return localStorage.getItem(NAME) ?? ""; } catch { return ""; } };
export const rememberName = (v: string) => { try { if (v) localStorage.setItem(NAME, v); } catch { /* private window */ } };
export const BY: FieldSpec = { name: "by", label: "Your name" };

/** One form for every record. It remembers who you are, and only clears after a save worked. */
export function Form({ path, method = "POST", fields, submit, done, extra, onDone, keep, red = true }: { path: string; method?: string; fields: FieldSpec[]; submit: string; done?: string; extra?: Record<string, unknown>; onDone?: () => void; keep?: boolean; red?: boolean }) {
  const { busy, run, status } = useSend(), ref = useRef<HTMLFormElement>(null), [v, setV] = useState<Record<string, string>>({});
  const read = () => setV(Object.fromEntries([...new FormData(ref.current!)].map(([k, x]) => [k, String(x)])));
  useEffect(() => { const el = ref.current?.elements.namedItem("by") as HTMLInputElement | null; if (el && !el.value) el.value = myName(); read(); }, []);
  return <form ref={ref} className="formgrid" onChange={read} onSubmit={(e) => {
    e.preventDefault(); const el = e.currentTarget, body = Object.fromEntries(new FormData(el)) as Record<string, string>; rememberName(body.by ?? "");
    run(async () => { const r = await send<{ summary?: string }>(method, path, { ...body, ...extra }); return r.summary ?? done ?? "Saved"; }).then((ok) => { if (!ok) return; if (!keep) { el.reset(); const n = el.elements.namedItem("by") as HTMLInputElement | null; if (n) n.value = myName(); read(); } onDone?.(); });
  }}>
    {fields.filter((f) => !f.show || f.show(v)).map((f) => f.type === "hidden" ? <input key={f.name} type="hidden" name={f.name} value={f.value ?? ""} /> : f.type === "pick"
      ? <fieldset key={f.name}><legend>{f.label}</legend><div className="opts">{f.options!.map(([k, l]) => <label key={k}><input type="radio" name={f.name} value={k} required={!f.optional} defaultChecked={f.value === k} />{l}</label>)}</div></fieldset>
      : <label className={`f ${f.half ? "half" : ""}`} key={f.name}><span>{f.label}{f.optional && <em> (optional)</em>}</span>
        {f.type === "area" ? <textarea name={f.name} rows={f.rows ?? 2} required={!f.optional} defaultValue={f.value ?? ""} />
          : f.type === "select" ? <select name={f.name} required={!f.optional} defaultValue={f.value ?? ""}><option value="" disabled={!f.optional}>{f.optional ? "None" : "Choose"}</option>{f.options!.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            : <input name={f.name} type={f.type === "number" ? "text" : f.type ?? "text"} inputMode={f.type === "number" ? "numeric" : undefined} required={!f.optional} defaultValue={f.value ?? ""} autoComplete="off" />}
        {f.hint && <span className="small">{f.hint}</span>}</label>)}
    <div className="row"><button className={`btn ${red ? "red" : ""}`} disabled={busy}>{submit}</button></div>{status}
  </form>;
}
export const Fold = ({ label, children, open }: { label: string; children: React.ReactNode; open?: boolean }) => <details className="fold" open={open}><summary>{label}</summary><div>{children}</div></details>;

export type Made = { id: string; file: string; reused: boolean; data?: string };
export const fileHref = (r: Made) => r.data ?? `/api/exports/${r.id}`;
/** Makes the file, then downloads it. An unfinished one has to be asked for by name. */
export function ExportButton({ body, label, wip, pdf }: { body: Record<string, unknown>; label: string; wip?: boolean; pdf?: boolean }) {
  const { busy, run, status } = useSend(), go = (asPdf: boolean) => run(async () => { const r = await send<Made>("POST", "exports", { by: myName(), ...body, wip, pdf: asPdf }); const a = document.createElement("a"); a.href = fileHref(r); a.download = r.file; a.click(); return `Made ${r.file}`; });
  return <div><div className="row" style={{ gap: 6 }}><button className="btn" disabled={busy} onClick={() => go(false)}>{label}</button>{pdf && <button className="btn" disabled={busy} onClick={() => go(true)} aria-label={`${label} as PDF`}>PDF</button>}</div>{status}</div>;
}
