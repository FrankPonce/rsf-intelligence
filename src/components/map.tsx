"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as maplibregl from "maplibre-gl";
import { Navigation } from "lucide-react";
import type { Prospect } from "@/db/queries";
import { KindIcon } from "./ui";

maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
/** Towns drawn for orientation, as on any road map. */
const TOWNS: [string, number, number][] = [["San Jose", -121.886, 37.336], ["Santa Cruz", -122.031, 36.974], ["Watsonville", -121.757, 36.91], ["Salinas", -121.656, 36.677], ["Monterey", -121.895, 36.6]];
const BAY: [number, number] = [-122.19, 36.8];
type Tag = { id: string; p?: Prospect; n?: number; places: string[]; lines: string[]; lng: number; lat: number; x: number; y: number; w: number; h: number; r: number };
type Rect = [number, number, number, number];
const merc = (lat: number) => (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2, scale = (h: number) => Math.min(1.1, Math.max(0.8, h / 733));

/** San Jose sits near the top and Monterey near the bottom whatever size the window is, as in the mockup. */
function home(w: number, h: number) {
  h = Math.max(h, 100); // a hidden box has no height, and a zoom for zero height is not a number
  const top = merc(37.336), span = merc(36.6) - top, world = (h * 0.61) / span, cy = top + ((0.5 - 0.13) * h) / world;
  return { zoom: Math.log2(world / 512), center: [-121.79 - ((0.54 - 0.5) * w * 360) / world, (Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180) / Math.PI] as [number, number] };
}
/** Long names break once, at the space nearest the middle, so a tag is never wider than its text. */
function wrap(t: string) {
  if (t.length < 19) return [t];
  const cut = [...t.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2))[0];
  return cut ? [t.slice(0, cut), t.slice(cut + 1)] : [t];
}
/** Offices are only known to the city, so tags fan out around the city's dot, each joined to it by a line, into the nearest free space. */
function layout(m: maplibregl.Map, items: Prospect[], selected: string | null): Tag[] {
  const box = m.getContainer(), W = box.clientWidth, H = box.clientHeight, k = scale(H), g = document.createElement("canvas").getContext("2d")!; g.font = `600 ${15 * k}px "Inter Variable", Arial`;
  const taken: Rect[] = [...box.parentElement!.querySelectorAll<HTMLElement>(".legend,.home,.maplibregl-ctrl-group")].filter((e) => e.offsetWidth).map((e) => { const q = e.getBoundingClientRect(), o = box.getBoundingClientRect(); return [q.left - o.left - 6, q.top - o.top - 6, q.right - o.left + 6, q.bottom - o.top + 6]; });
  g.font = `650 ${21 * k}px "Inter Variable", Arial`;
  const names: { lng: number; lat: number; at: Rect }[] = [];
  for (const [t, lng, lat] of TOWNS) { const c = m.project([lng, lat]), w = g.measureText(t).width / 2 + 5; taken.push([c.x - w, c.y - 36 * k, c.x + w, c.y + 8 * k]); names.push({ lng, lat, at: taken[taken.length - 1] }); }
  const bay = m.project(BAY); taken.push([bay.x - 78, bay.y - 26, bay.x + 78, bay.y + 26]);
  g.font = `600 ${15 * k}px "Inter Variable", Arial`;
  const out: Tag[] = [];
  const put = (t: Pick<Tag, "id" | "p" | "n" | "lines" | "places" | "lng" | "lat">) => {
    const c = m.project([t.lng, t.lat]), r = t.n ? 0 : 20 * k, h = (t.lines.length > 1 ? 44 : 32) * k, w = Math.max(...t.lines.map((l) => g.measureText(l).width)) + (t.n ? 22 : 42) * k;
    const inside = c.x > 0 && c.x < W && c.y > 0 && c.y < H; let best: { x: number; y: number; cost: number } | null = null;
    // x, y: centre of the round icon (or left middle of a count), relative to the dot.
    for (let dx = -300 * k; dx <= 130 * k; dx += 9 * k) for (let dy = -150 * k; dy <= 150 * k; dy += 7 * k) {
      const X = c.x + dx, Y = c.y + dy, R: Rect = [X - r - 5, Y - Math.max(h / 2, r) - 5, X + w + 5, Y + Math.max(h / 2, r) + 5];
      if (inside && (R[0] < 4 || R[1] < 4 || R[2] > W - 4 || R[3] > H - 20)) continue;
      if (R[0] < c.x + 9 && R[2] > c.x - 9 && R[1] < c.y + 9 && R[3] > c.y - 9) continue;
      // Measured to the nearest edge of the tag; sitting right over or under the dot reads best.
      const near = Math.hypot(Math.max(R[0] - c.x, 0, c.x - R[2]), Math.max(R[1] - c.y, 0, c.y - R[3])), cost = near + Math.abs(dy) * 0.25 + Math.abs(X + w * 0.3 - c.x) * 0.22;
      if ((!best || cost < best.cost) && !taken.some((q) => R[0] < q[2] && R[2] > q[0] && R[1] < q[3] && R[3] > q[1])) best = { x: dx, y: dy, cost };
    }
    if (!best) return false;
    taken.push([c.x + best.x - r - 3, c.y + best.y - Math.max(h / 2, r) - 3, c.x + best.x + w + 3, c.y + best.y + Math.max(h / 2, r) + 3]); out.push({ ...t, x: best.x, y: best.y, w, h, r }); return true;
  };
  // A dot that would sit on a town's name joins that town's dot instead.
  const here = items.filter((i) => i.lat != null && i.lng != null).map((p) => {
    const c = m.project([p.lng!, p.lat!]), on = names.find((n) => c.x > n.at[0] && c.x < n.at[2] && c.y > n.at[1] && c.y < n.at[3] - 13 * k);
    return { p, lng: on?.lng ?? p.lng!, lat: on?.lat ?? p.lat!, joined: !!on };
  });
  const first = (p: Prospect) => (p.id === selected ? -1 : p.rank ? 0 : (p.cohort === "found" && p.decision === "top") ? 1 : 2), near = (q: { lng: number; lat: number }) => TOWNS.reduce((a, b) => (Math.hypot(a[1] - q.lng, a[2] - q.lat) <= Math.hypot(b[1] - q.lng, b[2] - q.lat) ? a : b));
  here.sort((a, b) => first(a.p) - first(b.p) || (a.p.rank ?? 99) - (b.p.rank ?? 99) || a.p.name.localeCompare(b.p.name));
  for (const q of here) if (!q.joined && first(q.p) < 2) { const c = m.project([q.lng, q.lat]); taken.push([c.x - 8, c.y - 8, c.x + 8, c.y + 8]); }
  // Every shortlisted name shows. Around each town one other name shows, and a count stands for the rest.
  const shown = new Set<string>(), rest = new Map<string, { town: (typeof TOWNS)[number]; places: Set<string>; n: number }>();
  for (const { p, lng, lat } of here) {
    const town = near({ lng, lat }), far = Math.hypot(town[1] - lng, town[2] - lat) > 1, extra = first(p) === 2;
    if ((!extra || far || !shown.has(town[0])) && put({ id: p.id, p, lines: wrap(p.name), places: [p.place!], lng, lat })) { if (extra) shown.add(town[0]); continue; }
    const r = rest.get(town[0]) ?? { town, places: new Set<string>(), n: 0 }; r.places.add(p.place!); r.n++; rest.set(town[0], r);
  }
  for (const [name, r] of rest) put({ id: `more-${name}`, n: r.n, lines: [`${r.n} more`], places: [...r.places], lng: r.town[1], lat: r.town[2] });
  return out;
}

/** Route markers in the shapes drivers know: interstate shield, US route shield, California spade. */
function shield(kind: "interstate" | "us" | "state") {
  const c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = c.height = 60; g.scale(2, 2); g.lineWidth = 1.4; g.lineJoin = "round";
  const path = new Path2D(kind === "interstate" ? "M4 5q5 2 11-1q6 3 11 1q4 13-11 22q-15-9-11-22z" : kind === "us" ? "M7 3q4 2 8 0q4 2 8 0l4 5q-3 5 0 10q-1 6-12 9q-11-3-12-9q3-5 0-10z" : "M15 2q3 5 8 9q5 5 3 11q-3 5-11 5t-11-5q-2-6 3-11q5-4 8-9z");
  g.fillStyle = kind === "interstate" ? "#2f4a7c" : kind === "us" ? "#f4f3f1" : "#26282a"; g.fill(path);
  if (kind === "interstate") { g.save(); g.clip(path); g.fillStyle = "#d42c25"; g.fillRect(0, 0, 30, 9.5); g.restore(); }
  g.strokeStyle = kind === "us" ? "#111" : "#e9e8e6"; g.stroke(path);
  return g.getImageData(0, 0, 60, 60);
}

/** Turns the plain dark basemap into shaded relief: land ridges, the seafloor under the bay, lit roads. */
export function relief(m: maplibregl.Map) {
  const paint = (id: string, k: string, v: unknown) => { if (m.getLayer(id)) m.setPaintProperty(id, k as never, v as never); };
  const layers = m.getStyle().layers;
  paint("background", "background-color", "#2a2a2b");
  for (const l of layers) {
    if (l.type === "fill" && l.id !== "water") { paint(l.id, "fill-color", "#262627"); paint(l.id, "fill-opacity", 0.5); }
    if (/^highway_motorway.*(inner|subtle)$/.test(l.id)) paint(l.id, "line-color", "#c9c8c6");
    else if (/^highway_major.*(inner|subtle)$/.test(l.id)) paint(l.id, "line-color", "#77777a");
    else if (/^highway_minor/.test(l.id)) paint(l.id, "line-color", "#454547");
    if (/^place_(town|city|city_large|village|other|suburb)$/.test(l.id) || /^water_name|^highway_name_motorway|^boundary/.test(l.id)) m.setLayoutProperty(l.id, "visibility", "none");
  }
  m.addSource("terrain", { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], encoding: "terrarium", tileSize: 256, maxzoom: 14, attribution: "Terrain: Mapzen, USGS, NOAA" });
  m.addLayer({ id: "relief", type: "hillshade", source: "terrain", paint: { "hillshade-method": "standard", "hillshade-exaggeration": 0.9, "hillshade-shadow-color": "#000000", "hillshade-highlight-color": "#8d8d91", "hillshade-accent-color": "#0c0c0d", "hillshade-illumination-direction": 315 } }, m.getLayer("water") ? "water" : undefined);
  paint("water", "fill-color", "#17242e"); paint("water", "fill-opacity", 0.72);
  for (const k of ["interstate", "us", "state"] as const) if (!m.hasImage(`shield-${k}`)) m.addImage(`shield-${k}`, shield(k), { pixelRatio: 2 });
  m.addLayer({ id: "shields", type: "symbol", source: "openmaptiles", "source-layer": "transportation_name", filter: ["all", ["in", ["get", "network"], ["literal", ["us-interstate", "us-highway", "us-state"]]], ["<=", ["length", ["to-string", ["get", "ref"]]], 3]],
    layout: { "symbol-placement": "line", "symbol-spacing": 420, "icon-image": ["match", ["get", "network"], "us-interstate", "shield-interstate", "us-highway", "shield-us", "shield-state"], "icon-rotation-alignment": "viewport", "text-rotation-alignment": "viewport", "text-field": ["to-string", ["get", "ref"]], "text-font": ["Noto Sans Bold"], "text-size": 10.5, "text-offset": [0, 0.1], "icon-padding": 24 },
    paint: { "text-color": ["match", ["get", "network"], "us-highway", "#111111", "#ffffff"] } });
  m.addSource("bay", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: BAY } } });
  m.addLayer({ id: "bay", type: "symbol", source: "bay", layout: { "text-field": "MONTEREY\nBAY", "text-font": ["Noto Sans Italic"], "text-size": 15, "text-letter-spacing": 0.32, "text-line-height": 1.7, "text-allow-overlap": true }, paint: { "text-color": "#93a3ae" } });
}

export default function MapView({ items, selected, onPick, onMore }: { items: Prospect[]; selected: string | null; onPick: (id: string) => void; onMore: (place: string) => void }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<maplibregl.Map | null>(null), moved = useRef(false), [size, setSize] = useState(0), [view, setView] = useState({ zoom: 0, w: 0, h: 0 }), [pins, setPins] = useState<{ el: HTMLDivElement; tags: Tag[]; town?: string }[]>([]), [note, setNote] = useState("");
  useEffect(() => {
    const el = box.current!, start = () => home(el.clientWidth, el.clientHeight);
    let m: maplibregl.Map;
    // Without WebGL the constructor throws, which would take the whole page down with it.
    try { m = new maplibregl.Map({ container: el, style: "https://tiles.openfreemap.org/styles/dark", ...start(), attributionControl: false, dragRotate: false }); } catch { setNote("This browser could not start the map. Use Network or List above; they have the same records."); return; }
    m.addControl(new maplibregl.AttributionControl({ compact: false }), "bottom-right");
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    m.on("error", (e) => { if (!m.isStyleLoaded() && !m.getSource("terrain")) setNote("The background map did not load. The list has every organization shown here."); else console.warn("Map tile", e.error?.message); });
    m.on("style.load", () => relief(m));
    const sync = () => { setSize(scale(el.clientHeight)); setView({ zoom: m.getZoom(), w: el.clientWidth, h: el.clientHeight }); };
    m.on("movestart", (e) => { if ((e as { originalEvent?: Event }).originalEvent) moved.current = true; });
    m.on("resize", () => { if (!el.clientWidth || !el.clientHeight) return; if (!moved.current) m.jumpTo(start()); sync(); }); m.on("zoomend", sync);
    map.current = m; sync();
    return () => { m.remove(); map.current = null; };
  }, []);
  const sig = items.map((i) => i.id).join(), shown = pins.some((g) => g.tags.some((t) => t.id === selected));
  useEffect(() => {
    const m = map.current; if (!m || !view.w || !view.h) return;
    const list: { el: HTMLDivElement; tags: Tag[]; town?: string; at: [number, number] }[] = TOWNS.map(([town, lng, lat]) => ({ town, at: [lng, lat], tags: [], el: document.createElement("div") }));
    for (const t of layout(m, items, selected)) {
      const same = list.find((g) => g.at[0] === t.lng && g.at[1] === t.lat);
      if (same) same.tags.push(t); else list.push({ at: [t.lng, t.lat], tags: [t], el: document.createElement("div") });
    }
    for (const g of list) { g.el.className = "pin"; new maplibregl.Marker({ element: g.el }).setLngLat(g.at).addTo(m); }
    setPins(list);
    return () => list.forEach((g) => g.el.remove());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, view.zoom, view.w, view.h, selected && !shown ? selected : ""]);
  return <div className="mapwrap" style={{ "--k": size || 1 } as React.CSSProperties}>
    <div ref={box} className="map" role="region" aria-label="Map of organizations. The list view has the same records." />
    {pins.map((g, i) => createPortal(<>
      <svg aria-hidden>{g.tags.map((t) => <line key={t.id} x1={0} y1={0} x2={t.n ? t.x + t.w / 2 : t.x} y2={t.y} className={t.id === selected ? "on" : ""} />)}</svg>
      <span className={`dot ${g.tags.some((t) => t.id === selected) ? "on" : ""}`} />{g.town && <span className="city">{g.town}</span>}
      {g.tags.map((t) => t.p ? <button key={t.id} className={`tagpin ${t.p.rank ? "top" : t.p.cohort === "found" ? "fresh" : ""}`} style={{ left: t.x, top: t.y - t.h / 2, height: t.h }} aria-pressed={selected === t.id} onClick={(e) => { e.stopPropagation(); onPick(t.id); }}><i><KindIcon kind={t.p.kind} size={20 * size} /></i><span>{t.lines.map((l) => <span key={l}>{l} </span>)}</span></button>
        : <button key={t.id} className="more" style={{ left: t.x, top: t.y - t.h / 2, height: t.h, width: t.w }} aria-label={`${t.n} more nearby, shown as a list`} onClick={(e) => { e.stopPropagation(); onMore(t.places.length === 1 ? t.places[0] : ""); }}>{t.lines[0]}</button>)}
    </>, g.el, g.town ?? String(i)))}
    <button className="home glass" aria-label="Recenter the map" title="Recenter" onClick={() => { moved.current = false; const b = box.current!; map.current?.easeTo(home(b.clientWidth, b.clientHeight)); }}><Navigation size={18} aria-hidden /></button>
    <div className="legend glass"><h2>Legend</h2>{([["foundation", "Foundation"], ["company", "Company"], ["event", "Event"]] as const).map(([k, l]) => <div key={k}><KindIcon kind={k} size={19 * size} />{l}</div>)}<div><i className="top" />Shortlisted</div>{items.some((i) => i.cohort === "found") && <div><i className="fresh" />New find</div>}<div><i />Other opportunity</div><p>Placed by city, not street address</p></div>
    {note && <p className="err glass mapnote" role="status">{note}</p>}
  </div>;
}
