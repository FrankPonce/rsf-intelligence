"use client";
import { useEffect, useRef, useState } from "react"; import * as maplibregl from "maplibre-gl"; import { relief } from "./map";
export type Pin = { n: number; name: string; lng: number; lat: number };
/** "coast" is the opening, "all" shows every pin named so far, "end" looks back along the bay, and a number lands on that pin. */
export type Look = "coast" | "all" | "end" | number;
const HOME: [number, number] = [-122.031, 36.974], TURN = [-24, 28, -38, 18, 42], drawn = matchMedia("(prefers-reduced-motion: reduce)");
/** A line that bows out over the water, so it reads as a journey and not a road. */
function arc(to: [number, number], part: number) {
  const [a, b] = HOME, [c, d] = to, x = (a + c) / 2 - (d - b) * 0.28, y = (b + d) / 2 + (c - a) * 0.28, n = Math.max(1, Math.round(48 * part));
  return Array.from({ length: n + 1 }, (_, i) => { const t = (i / 48) * Math.min(1, (48 * part) / n), u = 1 - t; return [u * u * a + 2 * u * t * x + t * t * c, u * u * b + 2 * u * t * y + t * t * d]; });
}
/** The app's own terrain as a stage: the camera flies the coast while the words change in front of it. */
export default function PresentMap({ pins, look, shown }: { pins: Pin[]; look: Look; shown: number }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<maplibregl.Map | null>(null), marks = useRef<{ n: number; el: HTMLElement }[]>([]), [ready, setReady] = useState(false);
  useEffect(() => {
    const el = box.current!; let m: maplibregl.Map;
    try { m = new maplibregl.Map({ container: el, style: "https://tiles.openfreemap.org/styles/dark", center: [-122.6, 36.75], zoom: 7.6, pitch: 20, bearing: -8, interactive: false, attributionControl: false, maxPitch: 75, fadeDuration: 0 }); } catch { return; }
    m.addControl(new maplibregl.AttributionControl({ compact: false }), "bottom-right"); m.on("error", () => {});
    m.on("style.load", () => {
      relief(m); for (const id of ["shields", "bay"]) if (m.getLayer(id)) m.setLayoutProperty(id, "visibility", "none");
      m.addSource("height", { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], encoding: "terrarium", tileSize: 256, maxzoom: 12 }); m.setTerrain({ source: "height", exaggeration: 1.7 }); m.setSky({ "sky-color": "#0b0b0c", "horizon-color": "#2b1514", "fog-color": "#0b0b0c", "sky-horizon-blend": 0.7, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.55 });
      m.addSource("way", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({ id: "way-under", type: "line", source: "way", layout: { "line-cap": "round" }, paint: { "line-color": "#0b0b0c", "line-width": 9, "line-opacity": 0.55 } });
      m.addLayer({ id: "way", type: "line", source: "way", layout: { "line-cap": "round" }, paint: { "line-color": "#ef4037", "line-width": 4 } });
      const mark = (n: number, name: string, at: [number, number]) => { const e = document.createElement("div"), k = document.createElement("div"); k.className = n ? "stop" : "stop base"; e.append(k); k.append(Object.assign(document.createElement("b"), { textContent: n ? String(n) : "RSF" }), Object.assign(document.createElement("span"), { textContent: name })); new maplibregl.Marker({ element: e, anchor: "bottom", opacityWhenCovered: "1" }).setLngLat(at).addTo(m); marks.current.push({ n, el: k }); };
      mark(0, "Santa Cruz", HOME); for (const p of pins) mark(p.n, p.name, [p.lng, p.lat]); setReady(true);
    });
    map.current = m; return () => { m.remove(); map.current = null; marks.current = []; };
    // The pins come from the server with the page and never change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const key = `${look}|${look === "all" ? shown : ""}`;
  useEffect(() => {
    const m = map.current; if (!m || !ready) return; const still = drawn.matches, on = typeof look === "number" ? pins.filter((p) => p.n === look) : look === "all" ? pins.filter((p) => p.n <= shown) : look === "end" ? pins : [];
    for (const k of marks.current) k.el.classList.toggle("on", k.n === 0 ? look === "all" || look === "end" : on.some((p) => p.n === k.n));
    box.current!.classList.toggle("named", typeof look === "number"); // several names at once would sit on top of each other, and the list beside them has them
    const src = m.getSource("way") as maplibregl.GeoJSONSource, old = on.slice(0, -1), last = on[on.length - 1], put = (part: number) => src.setData({ type: "FeatureCollection", features: (look === "end" ? on.map((p) => [p, part] as const) : [...old.map((p) => [p, 1] as const), ...(last ? [[last, part] as const] : [])]).map(([p, k]) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: arc([p.lng, p.lat], k) } })) });
    let raf = 0; const t0 = performance.now() + (look === "all" ? 150 : 900), step = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 1300)); put(1 - (1 - k) ** 3); if (k < 1) raf = requestAnimationFrame(step); };
    if (still) put(1); else { put(0); raf = requestAnimationFrame(step); }
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);
  useEffect(() => {
    const m = map.current; if (!m || !ready) return; const w = m.getContainer().clientWidth, h = m.getContainer().clientHeight, wide = w > 900, still = drawn.matches, p = typeof look === "number" ? pins.find((x) => x.n === look) : null;
    const padding = wide ? { left: w * 0.44, right: w * (p ? 0.2 : 0.04), top: h * 0.12, bottom: 0 } : { left: 0, right: 0, top: 0, bottom: h * 0.45 };
    const to = p ? { center: [p.lng, p.lat] as [number, number], zoom: 11.3, pitch: 64, bearing: TURN[(p.n - 1) % TURN.length] } : look === "all" ? { center: [-121.88, 36.8] as [number, number], zoom: 9.15, pitch: 46, bearing: -10 } : look === "end" ? { center: [-121.95, 36.78] as [number, number], zoom: 9.3, pitch: 66, bearing: 34 } : { center: [-121.98, 36.86] as [number, number], zoom: 8.9, pitch: 58, bearing: -16 };
    m.stop(); if (still) { m.jumpTo({ ...to, padding }); return; }
    // Once it lands, the camera keeps turning very slowly, then rests.
    let live = true; m.flyTo({ ...to, padding, duration: look === "coast" ? 4200 : 2800, curve: 1.25, essential: true }); const drift = () => { if (live) m.easeTo({ bearing: to.bearing + 12, duration: 45000, easing: (t) => t, essential: true }); }; m.once("moveend", drift);
    return () => { live = false; m.off("moveend", drift); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look, ready]);
  return <div ref={box} className={`stage-map ${ready ? "in" : ""}`} aria-hidden />;
}
