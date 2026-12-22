// Draws public/brand/relief.jpg, and relief-cover.jpg with a dark side for a deck title: shaded relief of the Central Coast from open elevation tiles (USGS, NOAA and others, via Mapzen).
import sharp from "sharp";
const Z = 10, W = 1920, H = 1080, lng = -121.95, lat = 36.86, n = 2 ** Z * 256;
const X0 = Math.round(((lng + 180) / 360) * n - W * 0.55), r = (lat * Math.PI) / 180, Y0 = Math.round(((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n - H / 2);
const e = new Float32Array(W * H), jobs = [];
for (let tx = X0 >> 8; tx <= (X0 + W) >> 8; tx++) for (let ty = Y0 >> 8; ty <= (Y0 + H) >> 8; ty++) jobs.push((async () => {
  const res = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`); if (!res.ok) throw new Error(`tile ${tx}/${ty}: ${res.status}`);
  const { data, info } = await sharp(Buffer.from(await res.arrayBuffer())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const x = tx * 256 + i - X0, y = ty * 256 + j - Y0, k = (j * 256 + i) * info.channels; if (x >= 0 && y >= 0 && x < W && y < H) e[y * W + x] = data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768; }
})());
await Promise.all(jobs);
const out = Buffer.alloc(W * H * 3), at = (x, y) => e[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const sea = at(x, y) <= 0, k = sea ? 1 / 420 : 1 / 130, dx = (at(x + 1, y) - at(x - 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k;
  const lit = Math.max(0, (dx * 0.55 + dy * 0.55 + 0.62) / Math.hypot(dx, dy, 1)), o = (y * W + x) * 3, base = sea ? [22, 34, 44] : [74, 74, 77];
  for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, base[c] * (0.12 + lit * 1.45));
}
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 82 }).toFile("public/brand/relief.jpg");
const fade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g"><stop offset=".22" stop-color="#111112" stop-opacity=".86"/><stop offset=".62" stop-color="#111112" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
await sharp("public/brand/relief.jpg").composite([{ input: fade }]).jpeg({ quality: 82 }).toFile("public/brand/relief-cover.jpg");
