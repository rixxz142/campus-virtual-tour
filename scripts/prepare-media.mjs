// Converts the raw Insta360 exports into web-ready files for the tour.
//   node scripts/prepare-media.mjs [--force] [--only=L11,L12]
//   (needs ffmpeg on PATH, or FFMPEG=<path to ffmpeg.exe>)
//
// Raw source in source-media/ (kept untouched)  ->  public/media/
//   Basement/L.B.1.mp4  (3840x1920, 60fps, ~400 MB)
//     video/LB1.mp4    desktop: H.264 3840x1920, 30fps, ~3.5 Mbps
//     video/LB1-m.mp4  phones:  H.264 2560x1280, 30fps, ~2 Mbps (picked by PanoramaViewer)
//     posters/LB1.jpg
// A light denoise (hqdn3d) removes the camera's sensor noise, which is most of the
// bitrate in these static tripod shots; detail stays the same at a much lower size.
// Add new points to SOURCES, then add the location to the locations table (pgAdmin).
import { spawnSync } from 'node:child_process';
import { mkdirSync, existsSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'source-media');
const OUT = join(ROOT, 'public/media');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

const SOURCES = [
  ['Basement/L.B.1.mp4', 'LB1'],
  ['Basement/L.B.2.mp4', 'LB2'],
  ['Lantai 1/L.1.1.mp4', 'L11'],
  ['Lantai 1/L.1.2.mp4', 'L12'],
  ['Lantai 1/L.1.3.mp4', 'L13'],
  // L.4.3 is crossed out on source-media/Denah/Lt.4.jpeg, so it is skipped
  ...[1, 2, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => [`Lantai 4/L.4.${n}.mp4`, `L4${n}`]),
];

const DENOISE = 'hqdn3d=1.5:1.5:6:6';
const TIERS = [
  { suffix: '', vf: DENOISE, crf: 28, maxrate: '5M', bufsize: '10M' },
  { suffix: '-m', vf: `${DENOISE},scale=2560:1280:flags=lanczos`, crf: 27, maxrate: '2500k', bufsize: '5M' },
];

const FORCE = process.argv.includes('--force');
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');

mkdirSync(join(OUT, 'video'), { recursive: true });
mkdirSync(join(OUT, 'posters'), { recursive: true });

const run = (args) => {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${args.join(' ')}`);
};
const mb = (f) => `${(statSync(f).size / 1e6).toFixed(1)} MB`;
// Windows locks a video while the dev server or a browser is streaming it: retry for a
// few seconds, then leave the new encode as <name>.part.mp4 and carry on with the rest.
const replace = (tmp, out) => {
  for (let i = 0; i < 10; i += 1) {
    try { renameSync(tmp, out); return true; } catch (err) {
      if (err.code !== 'EPERM' && err.code !== 'EBUSY') throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    }
  }
  console.warn(`  ${out} is in use (close the tour/dev server), new file kept as ${tmp}`);
  return false;
};

for (const [src, id] of SOURCES) {
  if (ONLY && !ONLY.includes(id)) continue;
  const input = join(SRC, src);
  if (!existsSync(input)) { console.warn(`skip ${src} (not found)`); continue; }

  const poster = join(OUT, 'posters', `${id}.jpg`);
  if (FORCE || !existsSync(poster)) run(['-ss', '3', '-i', input, '-frames:v', '1', '-q:v', '3', poster]);

  for (const t of TIERS) {
    const out = join(OUT, 'video', `${id}${t.suffix}.mp4`);
    if (!FORCE && existsSync(out)) { console.log(`skip ${id}${t.suffix} (exists, use --force)`); continue; }
    const tmp = `${out}.part.mp4`; // the old file stays playable until the new one is done
    const started = Date.now();
    run(['-i', input, '-an', '-vf', t.vf, '-r', '30',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', String(t.crf),
      '-maxrate', t.maxrate, '-bufsize', t.bufsize, '-g', '60',
      '-profile:v', 'high', '-level', '5.1', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp]);
    if (!replace(tmp, out)) continue;
    console.log(`${src} -> ${id}${t.suffix}.mp4  ${mb(out)}  (${Math.round((Date.now() - started) / 1000)}s)`);
  }
}
console.log('done');
