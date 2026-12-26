import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const CONFIG_PATH = path.resolve('profile/config.json');
const DATA_PATH = path.resolve('profile/data/github.json');
const CARDS_DIR = path.resolve('profile/cards');
const README_PATH = path.resolve('README.md');

// 5x7 Pixel Font for A-Z, 0-9, space, hyphen, underscore
const PIXEL_FONT = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  B: ['11110','10001','10001','11110','10001','10001','11110'],
  C: ['01110','10001','10000','10000','10000','10001','01110'],
  D: ['11100','10010','10001','10001','10001','10010','11100'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  F: ['11111','10000','10000','11110','10000','10000','10000'],
  G: ['01110','10001','10000','10111','10001','10001','01110'],
  H: ['10001','10001','10001','11111','10001','10001','10001'],
  I: ['01110','00100','00100','00100','00100','00100','01110'],
  J: ['00111','00010','00010','00010','10010','10010','01100'],
  K: ['10001','10010','10100','11000','10100','10010','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  Q: ['01110','10001','10001','10001','10101','10010','01101'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
  V: ['10001','10001','10001','10001','10001','01010','00100'],
  W: ['10001','10001','10001','10101','10101','11011','10001'],
  X: ['10001','10001','01010','00100','01010','10001','10001'],
  Y: ['10001','10001','01010','00100','00100','00100','00100'],
  Z: ['11111','00001','00010','00100','01000','10000','11111'],
  '0': ['01110','10011','10101','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00110','01000','10000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['01110','10000','11110','10001','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00001','01110'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000']
};

// Crisp fallback line icons (24x24 viewBox) for brands absent from simple-icons
const FALLBACK_ICONS = {
  aws: '<path d="M4 16.5C7 19 11 20 15 19.5c2.2-.3 4-.9 5.5-1.8M18.5 16l2.3.5-.8 2.2M6 12.5V8l3-2 3 2v4.5l-3 2-3-2Zm9-1.5V6.5l3-2 3 2V11l-3 2-3-2Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 11v5M8 8v.01M12 16v-5m0 2c0-1.5 1-2.2 2.2-2.2S16 11.5 16 13v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  openjdk: '<path d="M7 17h9a3 3 0 0 0 0-6h-1M7 11h8v5a4 4 0 0 1-8 0v-5Zm2-6c0 1.5 2 1.5 2 3m3-3c0 1.5 2 1.5 2 3M5 20h13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  default: '<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 9h6v6H9z" fill="none" stroke="currentColor" stroke-width="1.8"/>'
};

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

function lerpColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
}

// Build 7 shades from the 5-step square palette
function buildSevenShades(squares) {
  const stops = [0, 0.25, 0.5, 0.75, 1];
  const out = [];
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    let idx = 0;
    while (idx < stops.length - 2 && t > stops[idx + 1]) idx++;
    const localT = (t - stops[idx]) / (stops[idx + 1] - stops[idx]);
    out.push(lerpColor(squares[idx], squares[idx + 1], localT));
  }
  return out;
}

// Build slug -> simple-icon lookup map once
const ICON_BY_SLUG = new Map();
for (const val of Object.values(simpleIcons)) {
  if (val && typeof val === 'object' && val.slug && val.path) {
    ICON_BY_SLUG.set(val.slug.toLowerCase(), val.path);
  }
}

function renderIconMarkup(slug, size, color) {
  const key = String(slug || '').toLowerCase();
  const siPath = ICON_BY_SLUG.get(key);
  if (siPath) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}"><path d="${siPath}"/></svg>`;
  }
  const fallback = FALLBACK_ICONS[key] || FALLBACK_ICONS.default;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="color:${color}">${fallback}</svg>`;
}

// Load JetBrains Mono font buffers once
let fontBuffers = null;
async function loadFonts() {
  if (fontBuffers) return fontBuffers;
  const baseDir = path.resolve('node_modules/@fontsource/jetbrains-mono/files');
  const regPath = path.join(baseDir, 'jetbrains-mono-latin-400-normal.woff2');
  const boldPath = path.join(baseDir, 'jetbrains-mono-latin-700-normal.woff2');
  fontBuffers = {
    regular: await fs.readFile(regPath),
    bold: await fs.readFile(boldPath)
  };
  return fontBuffers;
}

async function embedSubsetFontCss(textUsed) {
  const fonts = await loadFonts();
  const uniqueChars = [...new Set(textUsed + ' 0123456789')].join('');
  const [regSub, boldSub] = await Promise.all([
    subsetFont(fonts.regular, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(fonts.bold, uniqueChars, { targetFormat: 'woff2' })
  ]);
  return `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url(data:font/woff2;base64,${regSub.toString('base64')}) format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url(data:font/woff2;base64,${boldSub.toString('base64')}) format('woff2');
}`;
}

function buildSampleData(username) {
  const rand = seededRand(42);
  const weeks = [];
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - 52 * 7 + 1);

  let totalContributions = 0;
  const flatDays = [];
  for (let w = 0; w < 52; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setDate(start.getDate() + w * 7 + d);
      const dateStr = cur.toISOString().slice(0, 10);
      // Create a nice 18-day streak around week 34-36 and a 6-day current streak
      const dayIndex = w * 7 + d;
      let count = 0;
      if (dayIndex >= 240 && dayIndex <= 257) {
        count = 3 + Math.floor(rand() * 8);
      } else if (dayIndex >= 358 && dayIndex <= 363) {
        count = 2 + Math.floor(rand() * 5);
      } else {
        const r = rand();
        if (r > 0.48) count = 1 + Math.floor(rand() * 9);
      }
      const level = count === 0 ? 'NONE' : count <= 2 ? 'FIRST_QUARTILE' : count <= 4 ? 'SECOND_QUARTILE' : count <= 7 ? 'THIRD_QUARTILE' : 'FOURTH_QUARTILE';
      totalContributions += count;
      const obj = { date: dateStr, contributionCount: count, contributionLevel: level };
      contributionDays.push(obj);
      flatDays.push(obj);
    }
    weeks.push({ contributionDays });
  }

  return {
    isSample: true,
    username,
    stats: { commits: 342, prs: 18, issues: 14, stars: 29, repos: 22, followers: 12 },
    languages: [
      { name: 'Python', color: '#3572A5', size: 460000 },
      { name: 'Java', color: '#b07219', size: 270000 },
      { name: 'TypeScript', color: '#3178C6', size: 150000 },
      { name: 'JavaScript', color: '#f1e05a', size: 80000 },
      { name: 'Shell', color: '#89e051', size: 40000 }
    ],
    calendar: { totalContributions, weeks },
    streaks: {
      current: { length: 6, start: flatDays[358].date, end: flatDays[363].date },
      longest: { length: 18, start: flatDays[240].date, end: flatDays[257].date }
    }
  };
}

// Extract 40x40 luminance + foreground mask from photo using sharp
async function loadPhotoGrid(photoPath) {
  const GRID = 40;
  try {
    await fs.access(photoPath);
    const { data, info } = await sharp(photoPath)
      .resize(GRID, GRID, { fit: 'cover', position: sharp.strategy.attention })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    // Estimate background color from the 4 corners
    const corners = [0, GRID - 1, (GRID - 1) * GRID, GRID * GRID - 1].map((idx) => {
      const o = idx * info.channels;
      return [data[o], data[o + 1], data[o + 2], data[o + 3]];
    });
    const bg = [0, 1, 2].map((c) => corners.reduce((s, p) => s + p[c], 0) / corners.length);

    const grid = [];
    for (let y = 0; y < GRID; y++) {
      const row = [];
      for (let x = 0; x < GRID; x++) {
        const o = (y * GRID + x) * info.channels;
        const r = data[o], g = data[o + 1], b = data[o + 2], a = data[o + 3];
        const distBg = Math.hypot(r - bg[0], g - bg[1], b - bg[2]);
        const isEdge = x < 3 || x > GRID - 4 || y < 3 || y > GRID - 4;
        if (a < 40 || (distBg < 24 && (isEdge || Math.hypot(x - 20, y - 20) > 15))) {
          row.push(null); // empty background square
        } else {
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255; // 0 = dark, 1 = bright
          row.push(lum);
        }
      }
      grid.push(row);
    }
    return grid;
  } catch {
    // Graceful procedural avatar silhouette if profile/avatar.png is not added yet
    const grid = [];
    for (let y = 0; y < GRID; y++) {
      const row = [];
      for (let x = 0; x < GRID; x++) {
        const dx = (x - 19.5) / 11;
        const dy = (y - 15.5) / 12.5;
        const inHead = dx * dx + dy * dy <= 1;
        const sdx = (x - 19.5) / 17;
        const sdy = (y - 38) / 13;
        const inShoulders = y >= 27 && sdx * sdx + sdy * sdy <= 1;
        if (!inHead && !inShoulders) {
          row.push(null);
        } else {
          // Subtle facial shading
          const eyeL = Math.hypot(x - 15.5, y - 15) < 2.1;
          const eyeR = Math.hypot(x - 23.5, y - 15) < 2.1;
          const hair = inHead && y < 10.5;
          if (eyeL || eyeR || hair) row.push(0.18);
          else if (inShoulders) row.push(0.32 + Math.abs(x - 19.5) * 0.015);
          else row.push(0.72 - Math.hypot(x - 18, y - 14) * 0.03);
        }
      }
      grid.push(row);
    }
    return grid;
  }
}

function wrapSvg({ width, height, palette, fontCss, extraCss, body, title }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    .card-bg { fill: ${palette.card}; stroke: ${palette.border}; stroke-width: 1.5; }
    .txt { fill: ${palette.text}; }
    .sub { fill: ${palette.secondary}; }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14"/>
  ${body}
</svg>
`;
}

// 1. HEADER CARD (1280 x 420)
async function renderHeader(config, palette, mode, photoGrid) {
  const W = 1280, H = 420;
  const shades = buildSevenShades(palette.squares);
  const name = config.shortName.toUpperCase().slice(0, 8);
  const textUsed = `${name}${config.role}${config.location}@${config.username}`;
  const fontCss = await embedSubsetFontCss(textUsed);

  // Left: 40x40 portrait mosaic (each square 8px, gap 1px => 360px)
  const cell = 8, gap = 1, step = cell + gap;
  const startX = 34, startY = 30;
  const photoRects = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const lum = photoGrid[y][x];
      const px = startX + x * step;
      const py = startY + y * step;
      const delay = ((x + y) * 0.018).toFixed(3);
      if (lum === null) {
        photoRects.push(`<rect x="${px}" y="${py}" width="${cell}" height="${cell}" rx="2" fill="${palette.squares[0]}" opacity="0.55"/>`);
      } else {
        // Flip shade polarity between light & dark mode so features always read as a face
        const shadeT = mode === 'light' ? 1 - lum : lum;
        const idx = Math.max(1, Math.min(6, 1 + Math.round(shadeT * 5)));
        photoRects.push(`<rect class="p-sq" x="${px}" y="${py}" width="${cell}" height="${cell}" rx="2" fill="${shades[idx]}" style="animation-delay:${delay}s"/>`);
      }
    }
  }

  // Right: 5x7 pixel font on a contribution graph grid
  const cols = Math.max(46, name.length * 6 + 4);
  const rows = 11;
  const gCell = 14, gGap = 3, gStep = gCell + gGap;
  const gridW = cols * gStep - gGap;
  const gridX = 430 + Math.max(0, Math.floor((810 - gridW) / 2));
  const gridY = 66;
  const nameCols = name.length * 6 - 1;
  const colOffset = Math.floor((cols - nameCols) / 2);
  const rowOffset = 2;

  const isNamePixel = new Set();
  for (let ci = 0; ci < name.length; ci++) {
    const ch = PIXEL_FONT[name[ci]] || PIXEL_FONT[' '];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (ch[r][c] === '1') {
          isNamePixel.add(`${colOffset + ci * 6 + c},${rowOffset + r}`);
        }
      }
    }
  }

  const rand = seededRand(1337);
  const gridRects = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const gx = gridX + c * gStep;
      const gy = gridY + r * gStep;
      const key = `${c},${r}`;
      const noiseLvl = rand() > 0.68 ? 1 + Math.floor(rand() * 2) : 0;
      const delay = (0.4 + c * 0.045).toFixed(3);
      if (isNamePixel.has(key)) {
        const sweepDelay = (2.6 + c * 0.035).toFixed(3);
        gridRects.push(`<rect class="n-sq" x="${gx}" y="${gy}" width="${gCell}" height="${gCell}" rx="3" fill="${palette.squares[3]}" style="animation-delay:${delay}s"/>`);
        gridRects.push(`<rect class="n-sweep" x="${gx}" y="${gy}" width="${gCell}" height="${gCell}" rx="3" fill="${palette.squares[4]}" style="animation-delay:${sweepDelay}s"/>`);
      } else {
        const baseFill = noiseLvl === 0 ? palette.squares[0] : palette.squares[noiseLvl];
        gridRects.push(`<rect class="bg-sq" x="${gx}" y="${gy}" width="${gCell}" height="${gCell}" rx="3" fill="${baseFill}" opacity="${noiseLvl === 0 ? '0.6' : '0.45'}" style="animation-delay:${(c * 0.02).toFixed(3)}s"/>`);
      }
    }
  }

  const extraCss = `
    .p-sq { transform-box: fill-box; transform-origin: center; animation: sqLoop 12s ease-in-out infinite; }
    .bg-sq { animation: noiseFade 12s ease-in-out infinite; }
    .n-sq { transform-box: fill-box; transform-origin: center; animation: nameBuild 12s ease-in-out infinite; }
    .n-sweep { opacity: 0; animation: nameSweep 12s ease-in-out infinite; }
    @keyframes sqLoop {
      0%, 88%, 100% { opacity: 1; transform: scale(1); }
      92% { opacity: 0.08; transform: scale(0.5); }
      96% { opacity: 0.08; transform: scale(0.5); }
    }
    @keyframes noiseFade {
      0%, 82% { opacity: 0.25; }
      88%, 94% { opacity: 0.85; }
      100% { opacity: 0.25; }
    }
    @keyframes nameBuild {
      0%, 84% { opacity: 1; transform: scale(1); }
      88%, 93% { opacity: 0.12; transform: scale(0.6); }
      98%, 100% { opacity: 1; transform: scale(1); }
    }
    @keyframes nameSweep {
      0%, 10% { opacity: 0; }
      18% { opacity: 0.95; }
      28%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <g>${photoRects.join('')}</g>
    <g>${gridRects.join('')}</g>
    <text class="txt" x="435" y="312" font-size="22" font-weight="700">${escapeXml(config.role)}</text>
    <text class="sub" x="435" y="348" font-size="16">${escapeXml(config.location)}  ·  @${escapeXml(config.username)}</text>
    <rect x="435" y="366" width="14" height="14" rx="3" fill="${palette.squares[1]}"/>
    <rect x="454" y="366" width="14" height="14" rx="3" fill="${palette.squares[2]}"/>
    <rect x="473" y="366" width="14" height="14" rx="3" fill="${palette.squares[3]}"/>
    <rect x="492" y="366" width="14" height="14" rx="3" fill="${palette.squares[4]}"/>
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: `${config.shortName} — ${config.role}` });
}

// 2. ABOUT CARD (1280 x 260) — git log --graph
async function renderAbout(config, palette) {
  const W = 1280, H = 260;
  const commits = config.about.slice(0, 4).map((c, idx) => ({
    ...c,
    hash: shortHash(`${c.message}:${c.date}`),
    isHead: idx === 0
  }));

  const textUsed = '$ git log --graph --oneline (HEAD -> main) ' + commits.map((c) => `${c.hash}${c.message}${c.date}`).join('');
  const fontCss = await embedSubsetFontCss(textUsed);

  const lineStartY = 86;
  const rowStep = 44;
  const lineEndY = lineStartY + (commits.length - 1) * rowStep;
  const lineLen = lineEndY - lineStartY;

  const rows = commits.map((c, i) => {
    const y = lineStartY + i * rowStep;
    const delay = (i * 0.45).toFixed(2);
    const headTag = c.isHead
      ? `<tspan fill="${palette.squares[3]}" font-weight="700"> (HEAD -&gt; main)</tspan>`
      : '';
    return `
      <g class="commit-row" style="animation-delay:${delay}s">
        <rect x="52" y="${y - 7}" width="14" height="14" rx="3" fill="${i === 0 ? palette.squares[3] : palette.squares[2]}" stroke="${palette.card}" stroke-width="2"/>
        <text x="86" y="${y + 5}" font-size="16" font-weight="700" fill="${palette.squares[3]}">${c.hash}</text>
        <text x="172" y="${y + 5}" font-size="16" class="txt">${escapeXml(c.message)}${headTag}</text>
        <text x="${W - 44}" y="${y + 5}" font-size="14" class="sub" text-anchor="end">${escapeXml(c.date)}</text>
      </g>
    `;
  }).join('');

  const extraCss = `
    .branch-line { stroke-dasharray: ${lineLen}; stroke-dashoffset: 0; animation: drawBranch 12s ease-in-out infinite; }
    .commit-row { animation: rowPop 12s ease-in-out infinite; }
    @keyframes drawBranch {
      0%, 82% { stroke-dashoffset: 0; }
      87%, 91% { stroke-dashoffset: ${lineLen}; }
      100% { stroke-dashoffset: 0; }
    }
    @keyframes rowPop {
      0%, 82% { opacity: 1; transform: translateX(0); }
      87%, 91% { opacity: 0; transform: translateX(-10px); }
      97%, 100% { opacity: 1; transform: translateX(0); }
    }
  `;

  const body = `
    <text x="44" y="42" font-size="14" font-weight="700" class="sub">$ git log --graph --oneline -n ${commits.length}</text>
    <line class="branch-line" x1="59" y1="${lineStartY}" x2="59" y2="${lineEndY}" stroke="${palette.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${rows}
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: 'About — Git Log' });
}

// 3. STACK CARD (1280 x 300) — 8 square tiles per row
async function renderStack(config, palette) {
  const W = 1280, H = 300;
  const items = config.stack.slice(0, 16);
  const textUsed = 'STACK ' + items.map((i) => i.name).join('');
  const fontCss = await embedSubsetFontCss(textUsed);

  const cols = 8;
  const tileW = 136, tileH = 104, gapX = 16, gapY = 16;
  const startX = Math.floor((W - (cols * tileW + (cols - 1) * gapX)) / 2);
  const startY = 58;

  const tiles = items.map((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (idx * 0.14).toFixed(2);
    const iconSvg = renderIconMarkup(item.icon, 32, palette.squares[3]);
    return `
      <g class="tile" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
        <g transform="translate(${x + tileW / 2 - 16}, ${y + 20})">${iconSvg}</g>
        <text x="${x + tileW / 2}" y="${y + 82}" font-size="13" font-weight="700" class="txt" text-anchor="middle">${escapeXml(item.name)}</text>
      </g>
    `;
  }).join('');

  const extraCss = `
    .tile { transform-box: fill-box; transform-origin: center; animation: tileFlip 13s ease-in-out infinite; }
    @keyframes tileFlip {
      0%, 82% { opacity: 1; transform: scaleY(1); }
      87%, 91% { opacity: 0; transform: scaleY(0.1); }
      97%, 100% { opacity: 1; transform: scaleY(1); }
    }
  `;

  const body = `
    <text x="44" y="38" font-size="14" font-weight="700" class="sub">STACK</text>
    ${tiles}
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: 'Tech Stack' });
}

// 4. STATS CARD (630 x 320, half-width) — log-scale stacked block towers
async function renderStats(data, palette) {
  const W = 630, H = 320;
  const metrics = [
    { label: 'Commits', val: data.stats.commits },
    { label: 'PRs', val: data.stats.prs },
    { label: 'Issues', val: data.stats.issues },
    { label: 'Stars', val: data.stats.stars },
    { label: 'Repos', val: data.stats.repos }
  ];
  const sampleBadge = data.isSample ? 'Sample data' : '';
  const textUsed = 'STATS ' + sampleBadge + metrics.map((m) => `${m.label}${m.val}`).join('');
  const fontCss = await embedSubsetFontCss(textUsed);

  const maxLog = Math.max(1, ...metrics.map((m) => Math.log10(m.val + 1)));
  const maxBlocks = 10;
  const blockW = 46, blockH = 14, gapY = 4;
  const baseY = 264;
  const colSpacing = 112;
  const startX = 68;

  const towers = metrics.map((m, ci) => {
    const cx = startX + ci * colSpacing;
    const blocks = m.val === 0 ? 1 : Math.max(1, Math.round((Math.log10(m.val + 1) / maxLog) * maxBlocks));
    let rects = '';
    for (let b = 0; b < blocks; b++) {
      const y = baseY - (b + 1) * (blockH + gapY);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
      const delay = (ci * 0.18 + b * 0.08).toFixed(2);
      rects += `<rect class="blk" x="${cx - blockW / 2}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${palette.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`;
    }
    const topY = baseY - blocks * (blockH + gapY) - 10;
    return `
      ${rects}
      <text class="txt num" x="${cx}" y="${topY}" font-size="16" font-weight="700" text-anchor="middle" style="animation-delay:${(ci * 0.18 + blocks * 0.08).toFixed(2)}s">${m.val}</text>
      <text class="sub" x="${cx}" y="290" font-size="13" text-anchor="middle">${m.label}</text>
    `;
  }).join('');

  const extraCss = `
    .blk { animation: dropIn 12s ease-in-out infinite; }
    .num { animation: fadeIn 12s ease-in-out infinite; }
    @keyframes dropIn {
      0%, 82% { opacity: 1; transform: translateY(0); }
      87%, 91% { opacity: 0; transform: translateY(-28px); }
      97%, 100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes fadeIn {
      0%, 82% { opacity: 1; }
      87%, 91% { opacity: 0; }
      98%, 100% { opacity: 1; }
    }
  `;

  const body = `
    <text x="32" y="38" font-size="14" font-weight="700" class="sub">GITHUB STATS</text>
    ${data.isSample ? `<text x="${W - 32}" y="38" font-size="11" class="sub" text-anchor="end">Sample data</text>` : ''}
    ${towers}
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: 'GitHub Stats' });
}

// 5. LANGUAGES CARD (630 x 320, half-width) — 10x10 waffle grid
async function renderLanguages(data, palette) {
  const W = 630, H = 320;
  const langs = data.languages.slice(0, 5);
  const totalSize = langs.reduce((s, l) => s + l.size, 0) || 1;
  const pcts = langs.map((l) => ({ ...l, pct: Math.round((l.size / totalSize) * 100) }));
  // Adjust sum to exactly 100
  const sum = pcts.reduce((s, l) => s + l.pct, 0);
  if (pcts.length > 0 && sum !== 100) pcts[0].pct += 100 - sum;

  const sampleBadge = data.isSample ? 'Sample data' : '';
  const textUsed = 'LANGUAGES % ' + sampleBadge + pcts.map((l) => `${l.name}${l.pct}`).join('');
  const fontCss = await embedSubsetFontCss(textUsed);

  // Build 100 squares assigned by language percentage
  const cells = [];
  const paletteCycle = [palette.squares[4], palette.squares[3], palette.squares[2], palette.squares[1], palette.secondary];
  pcts.forEach((l, li) => {
    for (let k = 0; k < l.pct; k++) cells.push(paletteCycle[li % paletteCycle.length]);
  });
  while (cells.length < 100) cells.push(palette.squares[0]);

  const cellSize = 19, gap = 4, step = cellSize + gap;
  const gx = 36, gy = 64;
  const squaresMarkup = cells.slice(0, 100).map((fill, i) => {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const delay = (i * 0.022).toFixed(3);
    return `<rect class="w-sq" x="${gx + col * step}" y="${gy + row * step}" width="${cellSize}" height="${cellSize}" rx="4" fill="${fill}" style="animation-delay:${delay}s"/>`;
  }).join('');

  const legend = pcts.map((l, i) => {
    const ly = 96 + i * 38;
    const color = paletteCycle[i % paletteCycle.length];
    return `
      <rect x="304" y="${ly - 12}" width="14" height="14" rx="3" fill="${color}"/>
      <text x="330" y="${ly}" font-size="15" font-weight="700" class="txt">${escapeXml(l.name)}</text>
      <text x="${W - 36}" y="${ly}" font-size="15" class="sub" text-anchor="end">${l.pct}%</text>
    `;
  }).join('');

  const extraCss = `
    .w-sq { transform-box: fill-box; transform-origin: center; animation: waffle 12s ease-in-out infinite; }
    @keyframes waffle {
      0%, 82% { opacity: 1; transform: scale(1); }
      87%, 91% { opacity: 0.1; transform: scale(0.4); }
      97%, 100% { opacity: 1; transform: scale(1); }
    }
  `;

  const body = `
    <text x="36" y="38" font-size="14" font-weight="700" class="sub">LANGUAGES</text>
    ${data.isSample ? `<text x="${W - 36}" y="38" font-size="11" class="sub" text-anchor="end">Sample data</text>` : ''}
    ${squaresMarkup}
    ${legend}
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: 'Top Languages' });
}

// 6. STREAK CARD (1280 x 270) — Full year graph + longest streak spotlight
async function renderStreak(data, palette) {
  const W = 1280, H = 270;
  const weeks = data.calendar.weeks.slice(-52);
  const longest = data.streaks.longest;
  const current = data.streaks.current;
  const total = data.calendar.totalContributions;
  const fmtRange = (s) => (s.start && s.end ? `${s.start} – ${s.end}` : 'No active streak');

  const sampleBadge = data.isSample ? 'Sample data' : '';
  const textUsed = `CONTRIBUTIONS & STREAK Total Current Longest days ${total} ${current.length} ${longest.length} ${fmtRange(current)} ${fmtRange(longest)} ${sampleBadge}`;
  const fontCss = await embedSubsetFontCss(textUsed);

  const levelMap = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
  const cell = 13, gap = 3, step = cell + gap;
  const gx = 40, gy = 84;

  let streakStepIdx = 0;
  const rects = [];
  weeks.forEach((week, wi) => {
    week.contributionDays.forEach((day, di) => {
      const x = gx + wi * step;
      const y = gy + di * step;
      const lvl = levelMap[day.contributionLevel] ?? 0;
      const inLongest = longest.start && longest.end && day.date >= longest.start && day.date <= longest.end;
      if (inLongest) {
        const sDelay = (1.2 + streakStepIdx * 0.09).toFixed(2);
        streakStepIdx++;
        rects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${palette.squares[lvl]}"/>`);
        rects.push(`<rect class="streak-hi" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${palette.squares[4]}" stroke="${palette.text}" stroke-width="1" style="animation-delay:${sDelay}s"/>`);
      } else {
        const delay = (wi * 0.025).toFixed(3);
        rects.push(`<rect class="cal-sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${palette.squares[lvl]}" style="animation-delay:${delay}s"/>`);
      }
    });
  });

  const extraCss = `
    .cal-sq { animation: calLoop 13s ease-in-out infinite; }
    .streak-hi { animation: streakGlow 13s ease-in-out infinite; }
    @keyframes calLoop {
      0%, 84% { opacity: 1; }
      89%, 93% { opacity: 0.15; }
      98%, 100% { opacity: 1; }
    }
    @keyframes streakGlow {
      0%, 10% { opacity: 0.2; }
      18%, 84% { opacity: 1; }
      90%, 100% { opacity: 0.2; }
    }
  `;

  const sx = 918;
  const body = `
    <text x="40" y="42" font-size="14" font-weight="700" class="sub">CONTRIBUTIONS &amp; STREAK</text>
    ${data.isSample ? `<text x="868" y="42" font-size="11" class="sub" text-anchor="end">Sample data</text>` : ''}
    <g>${rects.join('')}</g>
    <line x1="892" y1="48" x2="892" y2="${H - 36}" stroke="${palette.border}" stroke-width="1.5"/>
    <text x="${sx}" y="76" font-size="12" class="sub">TOTAL CONTRIBUTIONS</text>
    <text x="${sx}" y="104" font-size="26" font-weight="700" class="txt">${total}</text>

    <text x="${sx}" y="144" font-size="12" class="sub">CURRENT STREAK</text>
    <text x="${sx}" y="170" font-size="22" font-weight="700" fill="${palette.squares[3]}">${current.length} days</text>
    <text x="${sx}" y="188" font-size="11" class="sub">${escapeXml(fmtRange(current))}</text>

    <text x="${sx}" y="220" font-size="12" class="sub">LONGEST STREAK</text>
    <text x="${sx}" y="246" font-size="22" font-weight="700" fill="${palette.squares[4]}">${longest.length} days</text>
    <text x="${sx + 130}" y="246" font-size="11" class="sub">${escapeXml(fmtRange(longest))}</text>
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: 'Contribution Graph and Streak' });
}

// 7a. PROJECTS HEADING CARD (1280 x 72)
async function renderProjectsHeading(palette) {
  const W = 1280, H = 72;
  const textUsed = 'SELECTED PROJECTS — CLICK ANY CARD TO OPEN REPOSITORY';
  const fontCss = await embedSubsetFontCss(textUsed);
  const squares = [0, 1, 2, 3, 4].map((i) =>
    `<rect class="hd-sq" x="${40 + i * 18}" y="29" width="14" height="14" rx="3" fill="${palette.squares[i]}" style="animation-delay:${(i * 0.12).toFixed(2)}s"/>`
  ).join('');
  const extraCss = `
    .hd-sq { animation: hdPop 11s ease-in-out infinite; }
    @keyframes hdPop {
      0%, 84% { opacity: 1; }
      89%, 93% { opacity: 0.2; }
      98%, 100% { opacity: 1; }
    }
  `;
  const body = `
    ${squares}
    <text x="144" y="41" font-size="16" font-weight="700" class="txt">SELECTED PROJECTS</text>
    <text x="${W - 40}" y="41" font-size="13" class="sub" text-anchor="end">CLICK ANY CARD TO OPEN REPOSITORY</text>
  `;
  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: 'Selected Projects' });
}

// 7b. PROJECT CARD (630 x 200, half-width)
async function renderProjectCard(project, palette) {
  const W = 630, H = 200;
  const textUsed = `${project.name}${project.description}${project.language}${project.tags.join('')}`;
  const fontCss = await embedSubsetFontCss(textUsed);

  // Simple word wrap for description (2 lines max)
  const words = project.description.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= 54) cur = (cur + ' ' + w).trim();
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);

  let tagX = 32;
  const tagsMarkup = project.tags.slice(0, 3).map((t, i) => {
    const tw = t.length * 8.4 + 22;
    const el = `
      <g class="p-tag" style="animation-delay:${(i * 0.18).toFixed(2)}s">
        <rect x="${tagX}" y="146" width="${tw}" height="26" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}"/>
        <text x="${tagX + tw / 2}" y="163" font-size="12" class="sub" text-anchor="middle">${escapeXml(t)}</text>
      </g>
    `;
    tagX += tw + 10;
    return el;
  }).join('');

  const accentSquares = [1, 2, 3].map((lvl, i) =>
    `<rect class="p-sq" x="${W - 88 + i * 18}" y="28" width="13" height="13" rx="3" fill="${palette.squares[lvl]}" style="animation-delay:${(i * 0.15).toFixed(2)}s"/>`
  ).join('');

  const extraCss = `
    .p-sq, .p-tag { animation: projLoop 12s ease-in-out infinite; }
    @keyframes projLoop {
      0%, 84% { opacity: 1; }
      89%, 93% { opacity: 0.2; }
      98%, 100% { opacity: 1; }
    }
  `;

  const body = `
    ${accentSquares}
    <text x="32" y="42" font-size="20" font-weight="700" class="txt">${escapeXml(project.name)}</text>
    <text x="32" y="80" font-size="14" class="sub">${escapeXml(lines[0] || '')}</text>
    ${lines[1] ? `<text x="32" y="102" font-size="14" class="sub">${escapeXml(lines[1])}</text>` : ''}
    ${tagsMarkup}
    <rect x="${W - 140}" y="152" width="12" height="12" rx="3" fill="${project.languageColor || palette.squares[3]}"/>
    <text x="${W - 120}" y="163" font-size="13" font-weight="700" class="txt">${escapeXml(project.language)}</text>
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: `Project: ${project.name}` });
}

// 8. LINK BUTTON CARD (300 x 92)
async function renderLinkCard(link, palette) {
  const W = 300, H = 92;
  const textUsed = `${link.name}${link.handle}`;
  const fontCss = await embedSubsetFontCss(textUsed);
  const iconSvg = renderIconMarkup(link.icon, 28, palette.squares[3]);

  const dots = [1, 2, 3].map((lvl, i) =>
    `<rect class="l-sq" x="${W - 64 + i * 14}" y="20" width="10" height="10" rx="2" fill="${palette.squares[lvl]}" style="animation-delay:${(i * 0.15).toFixed(2)}s"/>`
  ).join('');

  const extraCss = `
    .l-sq { animation: linkPulse 10s ease-in-out infinite; }
    @keyframes linkPulse {
      0%, 82% { opacity: 1; }
      88%, 92% { opacity: 0.2; }
      98%, 100% { opacity: 1; }
    }
  `;

  const body = `
    <rect x="20" y="22" width="48" height="48" rx="10" fill="${palette.squares[0]}" stroke="${palette.border}"/>
    <g transform="translate(30, 32)">${iconSvg}</g>
    ${dots}
    <text x="82" y="42" font-size="16" font-weight="700" class="txt">${escapeXml(link.name)}</text>
    <text x="82" y="64" font-size="12" class="sub">${escapeXml(link.handle)}</text>
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: `${link.name} — ${link.handle}` });
}

// 9. FOOTER CARD (1280 x 110)
async function renderFooter(palette) {
  const W = 1280, H = 110;
  const textUsed = '$ git push origin main Everything up-to-date';
  const fontCss = await embedSubsetFontCss(textUsed);

  const count = 44;
  const sq = 14, gap = 4, step = sq + gap;
  const startX = 290;
  const bar = Array.from({ length: count }, (_, i) => {
    const shade = palette.squares[1 + (i % 4)];
    const delay = (i * 0.045).toFixed(3);
    return `<rect class="f-sq" x="${startX + i * step}" y="48" width="${sq}" height="${sq}" rx="3" fill="${shade}" style="animation-delay:${delay}s"/>`;
  }).join('');

  const extraCss = `
    .f-sq { animation: barFill 11s ease-in-out infinite; }
    .done { animation: doneFade 11s ease-in-out infinite; }
    @keyframes barFill {
      0%, 82% { opacity: 1; }
      87%, 91% { opacity: 0.12; }
      97%, 100% { opacity: 1; }
    }
    @keyframes doneFade {
      0%, 82% { opacity: 1; }
      87%, 93% { opacity: 0; }
      99%, 100% { opacity: 1; }
    }
  `;

  const body = `
    <text x="40" y="60" font-size="16" font-weight="700" class="txt">$ git push origin main</text>
    ${bar}
    <text class="done" x="${W - 40}" y="60" font-size="15" font-weight="700" fill="${palette.squares[3]}" text-anchor="end">Everything up-to-date</text>
  `;

  return wrapSvg({ width: W, height: H, palette, fontCss, extraCss, body, title: 'git push origin main — Everything up-to-date' });
}

function pictureTag(baseName, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${baseName}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${baseName}-light.svg"><img alt="${escapeXml(alt)}" src="profile/cards/${baseName}-light.svg" width="${width}"></picture>`;
}

function generateReadme(config) {
  const lines = [
    '<p align="center">',
    `  ${pictureTag('header', `${config.shortName} — ${config.role}`, '100%')}`,
    '</p>',
    '<p align="center">',
    `  ${pictureTag('about', 'About — Git log timeline', '100%')}`,
    '</p>',
    '<p align="center">',
    `  ${pictureTag('stack', 'Technical stack tiles', '100%')}`,
    '</p>',
    '<p align="center">',
    `  ${pictureTag('stats', 'GitHub statistics tower chart', '49%')}`,
    `  ${pictureTag('languages', 'Top languages 10x10 waffle grid', '49%')}`,
    '</p>',
    '<p align="center">',
    `  ${pictureTag('streak', 'Contribution calendar and longest streak', '100%')}`,
    '</p>',
    '<p align="center">',
    `  ${pictureTag('projects-heading', 'Selected projects', '100%')}`,
    '</p>',
    '<p align="center">',
    `  <a href="${config.projects[0].url}">${pictureTag('project-0', `${config.projects[0].name}: ${config.projects[0].description}`, '49%')}</a>`,
    `  <a href="${config.projects[1].url}">${pictureTag('project-1', `${config.projects[1].name}: ${config.projects[1].description}`, '49%')}</a>`,
    '</p>',
    '<p align="center">',
    `  <a href="${config.projects[2].url}">${pictureTag('project-2', `${config.projects[2].name}: ${config.projects[2].description}`, '49%')}</a>`,
    `  <a href="${config.projects[3].url}">${pictureTag('project-3', `${config.projects[3].name}: ${config.projects[3].description}`, '49%')}</a>`,
    '</p>',
    '<p align="center">',
    ...config.links.slice(0, 4).map(
      (link, i) => `  <a href="${link.url}">${pictureTag(`link-${i}`, `${link.name}: ${link.handle}`, '23%')}</a>`
    ),
    '</p>',
    '<p align="center">',
    `  ${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}`,
    '</p>',
    ''
  ];
  return lines.join('\n');
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  let ghData;
  try {
    ghData = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
    ghData.isSample = false;
  } catch {
    console.log('No profile/data/github.json found — rendering with sample data.');
    ghData = buildSampleData(config.username);
  }

  const photoGrid = await loadPhotoGrid(path.resolve(config.photo));
  await fs.mkdir(CARDS_DIR, { recursive: true });

  for (const mode of ['light', 'dark']) {
    const palette = config.colors[mode];
    const outputs = [
      ['header', await renderHeader(config, palette, mode, photoGrid)],
      ['about', await renderAbout(config, palette)],
      ['stack', await renderStack(config, palette)],
      ['stats', await renderStats(ghData, palette)],
      ['languages', await renderLanguages(ghData, palette)],
      ['streak', await renderStreak(ghData, palette)],
      ['projects-heading', await renderProjectsHeading(palette)],
      ...await Promise.all(
        config.projects.slice(0, 4).map(async (p, i) => [`project-${i}`, await renderProjectCard(p, palette)])
      ),
      ...await Promise.all(
        config.links.slice(0, 4).map(async (l, i) => [`link-${i}`, await renderLinkCard(l, palette)])
      ),
      ['footer', await renderFooter(palette)]
    ];

    for (const [name, svg] of outputs) {
      await fs.writeFile(path.join(CARDS_DIR, `${name}-${mode}.svg`), svg, 'utf8');
    }
  }

  await fs.writeFile(README_PATH, generateReadme(config), 'utf8');
  console.log('Rendered all light & dark SVG cards into profile/cards/ and updated README.md.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
