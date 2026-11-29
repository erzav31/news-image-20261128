// news-image-20261128 — "The World in One Day", Saturday 28 November 2026.
// A deterministic broadsheet poster renderer (Node 22, standard library only).
// Draws 46 dated stories in 10 regions, 3 lead scenes, 6 big numbers, a dotted
// world map, a UTC timeline and a DATE CHECK box, 1024x1024 PNG, no network.
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   (writes out/entry.png)

import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const PAPER: RGB = [246, 241, 227];
const INK: RGB = [25, 23, 19];
const RED: RGB = [163, 22, 33];
const BLUE: RGB = [29, 78, 137];
const GOLD: RGB = [146, 104, 12];
const GREY: RGB = [107, 101, 90];
const PANEL: RGB = [239, 232, 214];
const PANEL2: RGB = [232, 224, 204];
const WHITE: RGB = [255, 255, 255];
const ORANGE: RGB = [214, 96, 20];

type RGB = [number, number, number];

// ---------------------------------------------------------------- bitmap font
// DejaVu Sans Mono (regular + bold), size 9, rendered to 6x12 cells and
// thresholded. 106 glyphs: codes 32..126, then 215, 8211, 8212, 8217, 8220,
// 8221, 8226, 8230, 8364, 8722, 8805. Each glyph is 12 rows of 6 bits,
// stored as 24 hex chars. Generated in-session from the system font files.
const FONT_REG =
  '00000000000000000000000000000808080808000800000000001414000000000000000000000a0a3e143e14100000000000001e10180e021c000000000018283a08160a0600000000001c1010182e261e00000000000808000000000000000000040808080808080400000000080808040408080800000000001a0c0c1a0000000000000000000008083e08080000000000000000000000080808000000000000001c000000000000000000000000000800000000000204040808101000000000001c16121a12161c00000000001c0c0c0c0c0c1e00000000001c06020408101e00000000001c06060c02021c0000000000040c0c14043e0400000000001c10101c06061c00000000000c10101c12121c00000000001e04040408080800000000001c12121c12121c00000000001c12121e02061c00000000000000080000000800000000000000080000000808080000000000061818060000000000000000003e003e0000000000000000300e0e300000000000001c0604080800080000000000001c122e2a2e100c00000000080c1414161e2200000000001c12121c12121c00000000000e10101010100e00000000001c16121212161c00000000001e10101e10101e00000000001e10101e10101000000000000e10102612120c00000000001212121e12121200000000001e08080808081e00000000000c04040404043c00000000001214181814141200000000001010101010101e00000000003236362e2a2222000000000012121a1a16161600000000001c16123212161c00000000001c12121c10101000000000001c16123212161c04000000001c16161c14121200000000001c10100c02021c00000000003e08080808080800000000001212121212121c000000000022121214140c08000000000022222a2e161616000000000012140c081c1222000000000022161c0808080800000000001e02040808101e000000000c0808080808080c00000000001010080804040200000000180000000000001800000000000c120000000000000000000000000000000000003e00000008000000000000000000000000001c021e121e000000001010101c1212121c000000000000000e1010100e000000000202021e1602161e000000000000001c121e101e000000000608081e08080808000000000000001e1602161e041c00001010101c1212121200000000080000180808081e000000000400001c0404040408180000101010161c1c141200000000180808080808080e000000000000003e2a2a2a2a000000000000001c12121212000000000000001c1212121c000000000000001c1212121c101000000000001e1612161e020200000000000e08000000000000000000001c100c061c000000000000081e0808080e00000000000000121212161e000000000000001212140c0800000000000000222a0a161400000000000000120c081412000000000000001212140c08081000000000001e0408001e00000000060808180808080600000000080808080808080808000000180808060808081800000000000000001806000000000000000000120c0c12000000000000000000003e00000000000000000000003e0000000000000c08080000000000000000000014140000000000000000001e14140000000000000000000000000c1c0c000000000000000000000000003a00000000000e103c1038100e0000000000000000003e000000000000000000300e0e303e000000';
const FONT_BOLD =
  '00000000000000000000000000000808080808000800000000001414000000000000000000000a0a3e143e141c0000000000081c181c0e0e1c080000000018281a0806060600000000001c1018183e361e0000000000080800000000000000000004080808080808040000000008080c0c0c0c08080000000000081c1c080000000000000000000008083e08080000000000000000000008080800000000000000001c0000000000000000000000000c0c00000000000204040808101000000000001c16161e16161c00000000001c0c0c0c0c0c1e00000000001c06060408103e00000000001c06060c06063c0000000000040c14143e040400000000001c10101c06061c00000000000e10101c16161c00000000001e06040c0c081800000000001c16161c16161c00000000001c16361e06061c000000000000000c0c000c0c000000000000000c0c000c0808000000000000021c301c0200000000000000003e003e0000000000000000301c061c3000000000000c16040c0800080000000000001c122e2a2a2e100e0000000c1c1c141e323200000000003c36363c32323e00000000000c18101010180c00000000001c16121212161c00000000001e10101e10101e00000000001e10101e10101000000000000c10103016120e00000000001616161e16161600000000001e08080808081e00000000001e06060604041c000000000036343c3c34363200000000001010101010101e000000000036363e3e3a32320000000000323a3a3a36363600000000001c16323232161c00000000001c16161c10101000000000001c16323232161c04000000001c16161c14161200000000001c10101c06061c00000000003e08080808080800000000003232323232161c0000000000321616141c1c0c000000000022222a3e3e1616000000000032161c0c1c1632000000000032161c0c08080800000000001e060c0c18103e000000000c0808080808080c000000000010100808040402000000001c0c0c0c0c0c0c1c00000000000c160000000000000000000000000000000000003e00001008000000000000000000000000001c061e361e000000001010101c1612161c000000000000000e1010100e000000000606061e3636361e000000000000001c163e101e000000000e08081e08080808000000000000001e1636161e061c00001010101c16161616000000000c0c001c0c0c0c1e000000000c0c001c0c0c0c0c0c180000101010161c1c141600000000380808080808080e000000000000003e3a2a2a2a000000000000001c16161616000000000000001c1632161c000000000000001c1612161c101000000000001e3636361e060600000000001e18181818000000000000001c101c061c000000000000083e0808080e00000000000000161616161e000000000000003216141c0c00000000000000222a3e1e1600000000000000161c0c1c160000000000000032161c0c0c083800000000001e040c181e000000000e0808081808080e000000000808080808080808080000001808080c0e0c081800000000000000001806000000000000000000121c1c12000000000000000000003e00000000000000000000003e0000000000000c0c080000000000000000001614140000000000000000001e16140000000000000000000000000c1c0c0000000000000000000000003e3e00000000000c183c1038180c0000000000000000003e000000000000000000300e0e303e000000';
const EXTRA_CODES = [215, 8211, 8212, 8217, 8220, 8221, 8226, 8230, 8364, 8722, 8805];

function glyphIndex(code: number): number {
  if (code >= 32 && code <= 126) return code - 32;
  const i = EXTRA_CODES.indexOf(code);
  return i < 0 ? 0 : 95 + i;
}
function glyphRows(font: string, code: number): number[] {
  const gi = glyphIndex(code);
  const base = gi * 24;
  const rows: number[] = [];
  for (let r = 0; r < 12; r++) rows.push(parseInt(font.slice(base + r * 2, base + r * 2 + 2), 16));
  return rows;
}

// ---------------------------------------------------------------- canvas
const px = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}
function set(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c);
}
function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  rect(x, y, w, t, c);
}
function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  rect(x, y, t, h, c);
}
function border(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  hline(x, y, w, c, t);
  hline(x, y + h - t, w, c, t);
  vline(x, y, h, c, t);
  vline(x + w - t, y, h, c, t);
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    set(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}
function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++)
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) set(x, y, c);
}
function ring(cx: number, cy: number, r: number, c: RGB): void {
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180;
    set(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
  }
}

// text: scale 1 = 6px per char, 12px line; scale 2 = 12px/char, 24px line.
function textWidth(s: string, scale: number): number {
  return [...s].length * 6 * scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB, bold: boolean): void {
  const font = bold ? FONT_BOLD : FONT_REG;
  let cx = x;
  for (const ch of s) {
    const rows = glyphRows(font, ch.codePointAt(0) as number);
    for (let r = 0; r < 12; r++) {
      const bits = rows[r] as number;
      for (let b = 0; b < 6; b++) {
        if ((bits >> (5 - b)) & 1) {
          for (let sy = 0; sy < scale; sy++)
            for (let sx = 0; sx < scale; sx++) set(cx + b * scale + sx, y + r * scale + sy, c);
        }
      }
    }
    cx += 6 * scale;
  }
}
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur === '') cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}
function para(x: number, y: number, s: string, maxChars: number, lh: number, c: RGB, bold: boolean): number {
  const lines = wrap(s, maxChars);
  for (let i = 0; i < lines.length; i++) drawText(x, y + i * lh, lines[i] as string, 1, c, bold);
  return y + lines.length * lh;
}

// ---------------------------------------------------------------- content
// 46 stories, verified 28 Nov 2026 (scout). Chip [CLAIM] = one side's claim,
// unverified; [ONGOING] = multi-day event, figure is 28 Nov's update.
type Story = { n: number; t: string };
type Region = { name: string; stories: Story[] };
const REGIONS: Region[] = [
  {
    name: 'NORTH AMERICA',
    stories: [
      { n: 1, t: 'Black Friday online sales hit record $13.1bn, +11.1% YoY — Adobe via Reuters' },
      { n: 2, t: 'Wall St rebounds: S&P 500 +1.60% to 7,297.49; Nasdaq +2.31%; Dow +1.18%' },
      { n: 3, t: 'M5.0 quake off Los Angeles; planes diverted, no major damage — biggest there in ~12 years' },
      { n: 4, t: 'Hundreds of thousands without power in Pennsylvania after Thanksgiving storm' },
      { n: 5, t: "Macy's Thanksgiving Parade held Saturday, 2 days late — first time ever off Thanksgiving" },
      { n: 6, t: 'Canada top court mostly upholds Quebec ban on religious symbols (2019 law)' },
      { n: 7, t: 'OpenAI countersues Apple, alleging theft of trade secrets' },
      { n: 8, t: 'US Air Force cloud platform Cloud One reported hacked; Pentagon denies it [CLAIM]' },
      { n: 9, t: 'Regulators shut United Fidelity Bank (Indiana); biggest US bank failure in 2+ years, $1.83bn cost' },
      { n: 10, t: 'US women beat El Salvador 8-0, qualify for 2027 World Cup; Sanchez first-half hat-trick' },
    ],
  },
  {
    name: 'SOUTH AMERICA',
    stories: [
      { n: 11, t: 'Peru military helicopter crashes in VRAEM valley; 8 soldiers killed, pilot survives' },
      { n: 12, t: 'El Nino floods hit Peru and Ecuador; 34 dead in Ecuador since August, 47,000 affected' },
      { n: 13, t: 'Sea tribunal rejects Argentina bid to halt Falklands oil drilling, 18-3' },
    ],
  },
  {
    name: 'MEXICO & C. AMERICA',
    stories: [
      { n: 14, t: 'Costa Rica bars UN rapporteur Francesca Albanese; she arrives in Mexico instead' },
      { n: 15, t: 'Mexico files formal complaint over US DEA tip line; Sheinbaum calls it foreign meddling' },
    ],
  },
  {
    name: 'EUROPE',
    stories: [
      { n: 16, t: 'Spain votes Sunday 29 Nov in snap election; polls put PP + Vox ahead of Sanchez' },
      { n: 17, t: 'Russia claims 1,246 Ukrainian drones downed overnight, 400+ bound for Moscow [CLAIM]' },
      { n: 18, t: 'Zelensky calls Trump-Putin friendship "strange"; Kyiv accepts front-line ceasefire' },
      { n: 19, t: 'EU leaders fail to agree 2028-2034 budget; Ukraine loan stays in limbo' },
      { n: 22, t: 'Bundestag passes record 2027 budget of €556bn, 317-260; new debt €210.4bn' },
      { n: 23, t: 'Student protests in Tirana turn violent; police use tear gas, 30+ hurt; PM Rama told to quit' },
      { n: 24, t: 'Estonia to close border with Russia for European security' },
    ],
  },
  {
    name: 'UNITED KINGDOM',
    stories: [
      { n: 20, t: 'UK net migration falls to 77,000, -60% in a year, lowest in ~30 years' },
      { n: 21, t: 'UK household energy bills to rise 26% in January on Iran-war fuel costs' },
    ],
  },
  {
    name: 'MIDDLE EAST',
    stories: [
      { n: 25, t: 'Houthis and Saudis trade blows: Riyadh intercepts cruise missile; 86 coalition strikes in 24h' },
      { n: 26, t: 'US disables Palau-flagged Pacific Archer in Gulf of Oman over alleged Iran blockade breach' },
      { n: 27, t: 'Netanyahu offers rotating PM seat to Eisenkot in unity government; deadline to form 6 Dec' },
      { n: 28, t: 'Israeli strike kills 2 MSF staff outside Gaza City clinic; MSF death toll in Gaza now 17' },
      { n: 29, t: 'Hamas says son of chief Khalil al-Hayya survived Israeli strike in Gaza; several hurt [CLAIM]' },
      { n: 30, t: 'Baghdad moves to control Kurdish oil and borders; closes crossings to Iran' },
      { n: 31, t: 'Iran-made drone killed 2 Italians in Kuwait on Thursday; UN chief condemns [28 Nov confirmation]' },
    ],
  },
  {
    name: 'AFRICA',
    stories: [
      { n: 32, t: 'Mombasa court convicts cult leader Paul Mackenzie of manslaughter of 123 followers' },
      { n: 33, t: "Uganda starts Africa's first mRNA Ebola vaccine trial (Bundibugyo strain, with Moderna)" },
      { n: 34, t: 'Uganda pulls troops from Lubero, N. Congo; blames allied militia for rising attacks' },
      { n: 35, t: 'Guinea-Bissau junta delays elections to 2028, ~2 years; promised civilian rule in 1 year' },
      { n: 36, t: 'UN: hunger worsening in 16 countries in next 6 months; Sudan and Yemen hotspots' },
    ],
  },
  {
    name: 'SOUTH & SE ASIA',
    stories: [
      { n: 37, t: 'Blast at mine explosives depot beside school in Asadabad, Kunar: 10 pupils killed, 110 hurt' },
      { n: 38, t: 'Myanmar air strike hits wedding venue in Moe Bye, Shan: ~20 killed incl. 5 children' },
    ],
  },
  {
    name: 'EAST ASIA',
    stories: [
      { n: 39, t: 'Taiwan local polls: KMT holds Taipei (Chiang 53.7% vs Shen 45.7%); KMT 11, DPP 10 of 22 areas' },
      { n: 40, t: 'Taiwan nuclear referendum PASSES: 7,434,677 Yes vs 4,557,768 No; ends nuclear-free policy' },
      { n: 41, t: 'China sends 33 warplanes and 8 warships around Taiwan on election day' },
      { n: 42, t: 'US accuses N. Korean hackers of laundering $6.3bn crypto stolen 29 Oct from Binance' },
      { n: 43, t: 'Ilia Malinin breaks men\'s short-program world record, 114.81, at NHK Trophy Tokyo' },
    ],
  },
  {
    name: 'OCEANIA',
    stories: [
      { n: 44, t: 'Liberal-National Coalition wins Victoria election in landslide, ending 12 years of Labor rule' },
      { n: 45, t: 'North Melbourne win third straight AFLW title, beating Melbourne by 26 points' },
      { n: 46, t: 'Matildas beat Colombia 3-1 in Canberra friendly ahead of World Cup' },
    ],
  },
];

const LEADS = [
  {
    tag: 'LEAD 1 — AFGHANISTAN',
    head: 'SCHOOL BLAST KILLS 10 IN KUNAR',
    sub: '110 hurt, mostly children, as a depot blew up beside a school in Asadabad — AP / Reuters',
    scene: 'blast',
  },
  {
    tag: 'LEAD 2 — TAIWAN',
    head: 'KMT HOLDS TAIPEI; NUCLEAR YES WINS',
    sub: 'Chiang 53.7% beats Shen 45.7%; referendum Yes 7,434,677 ends nuclear-free policy — CEC',
    scene: 'ballot',
  },
  {
    tag: 'LEAD 3 — UNITED STATES',
    head: 'BLACK FRIDAY: $13.1BN ONLINE',
    sub: 'Record US online sales, +11.1% on last year, beating the $12.9bn forecast — Adobe via Reuters',
    scene: 'bag',
  },
];

const NUMBERS: [string, string][] = [
  ['$13.1bn', 'Black Friday online sales, US (Adobe)'],
  ['1,246', 'drones Russia claims downed overnight'],
  ['10 / 110', 'killed / hurt, Kunar school blast'],
  ['7,434,677', 'Yes votes, Taiwan nuclear referendum'],
  ['123', 'manslaughter counts, Mackenzie cult verdict'],
  ['77,000', 'UK net migration, lowest in ~30 years'],
];

const TIMELINE: [string, string][] = [
  ['05:30', 'Blast beside school in Asadabad, Kunar (~10:00 local)'],
  ['08:00', 'Taiwan polls close (16:00 Taipei)'],
  ['11:00', 'Victoria result called; Coalition ends 12 years of Labor'],
  ['14:08', 'Adobe releases Black Friday figure: $13.1bn (09:08 ET)'],
  ['16:20', 'Taiwan count complete; nuclear Yes 7,434,677 (00:20 Sun)'],
  ['19:00', 'Short Wall Street session closes (13:00 ET); S&P +1.60%'],
];

const DATECHECK: string[] = [
  'Spain votes SUNDAY 29 Nov, not 28 Nov',
  'Bronson Reed (WWE) died 26 Nov; WWE announced 28 Nov',
  '$6.3bn crypto theft was 29 Oct; 28 Nov is the US accusation',
  'Kunar toll first reported 7 dead / 99 hurt — final is 10 / 110',
  'Trump call for GDP revision probe — 27 Nov',
  "NYC Mayor Mamdani's surgery — Friday 27 Nov",
  'Norse Atlantic bankruptcy filing — Friday 27 Nov',
  'Depardieu ordered to face rape trial — 27 Nov',
  'NY Senate leader Andrea Stewart-Cousins died — 27 Nov',
  "Thanksgiving storm / Macy's delay — 26-27 Nov; parade ran 28 Nov",
  'Myanmar wedding toll is one strike in days of strikes',
  'Ecuador flood toll "34" is cumulative since August',
  'Drone that killed 2 Italians in Kuwait struck Thu 26 Nov',
  'Antarctic sea ice record low — October 2026 data',
  'Princess Kate cancer documentary airs Sunday 29 Nov',
  '27 Nov stories (China industry +20.1%, Congo Ebola) stay 27 Nov',
];

// ---------------------------------------------------------------- scenes
function sceneBlast(x: number, y: number, s: number): void {
  const cx = x + 48;
  const cy = y + 40;
  disc(cx, cy, 30, PANEL2);
  ring(cx, cy, 30, INK);
  disc(cx, cy, 23, ORANGE);
  disc(cx, cy, 16, RED);
  disc(cx, cy, 9, GOLD);
  for (let a = 0; a < 360; a += 30) {
    const t = (a * Math.PI) / 180;
    line(cx, cy, Math.round(cx + 40 * Math.cos(t)), Math.round(cy + 40 * Math.sin(t)), RED);
  }
  disc(cx - 23, cy + 23, 8, GREY);
  disc(cx + 25, cy + 21, 6, GREY);
}
function sceneBallot(x: number, y: number): void {
  const cx = x + 48;
  const cy = y + 40;
  disc(cx, cy, 30, PANEL2);
  ring(cx, cy, 30, INK);
  rect(cx - 22, cy - 5, 44, 31, BLUE);
  rect(cx - 22, cy - 5, 44, 6, INK);
  rect(cx - 11, cy - 7, 22, 3, WHITE);
  line(cx - 15, cy + 11, cx - 5, cy + 20, WHITE);
  line(cx - 5, cy + 20, cx + 17, cy - 2, WHITE);
  line(cx - 15, cy + 12, cx - 5, cy + 21, WHITE);
  line(cx - 5, cy + 21, cx + 17, cy - 1, WHITE);
}
function sceneBag(x: number, y: number): void {
  const cx = x + 48;
  const cy = y + 40;
  disc(cx, cy, 30, PANEL2);
  ring(cx, cy, 30, INK);
  rect(cx - 20, cy - 12, 40, 36, RED);
  line(cx - 11, cy - 12, cx - 11, cy - 23, INK);
  line(cx + 11, cy - 12, cx + 11, cy - 23, INK);
  line(cx - 11, cy - 23, cx + 11, cy - 23, INK);
  drawText(cx - 6, cy - 5, '$', 2, WHITE, true);
}

// ---------------------------------------------------------------- world map
// Land as lat/lon boxes [latTop, latBottom, lonLeft, lonRight]; dots on a
// 6px grid over the map area. Markers are lon/lat points with labels.
const LAND: [number, number, number, number][] = [
  [72, 58, -168, -95], [62, 50, -130, -58], [50, 30, -125, -68], [30, 15, -110, -83],
  [18, 8, -95, -78], [78, 60, -60, -20], [58, 50, -8, 2],
  [10, 0, -80, -50], [0, -15, -78, -35], [-15, -30, -70, -38], [-30, -55, -72, -55],
  [70, 58, 5, 30], [60, 50, -10, 30], [50, 44, -10, 32], [44, 36, -10, 40],
  [35, 28, -8, 32], [30, 15, -17, 35], [15, 0, -17, 50], [0, -20, 10, 40],
  [-20, -35, 15, 33], [-13, -25, 43, 50],
  [42, 30, 26, 48], [30, 12, 43, 60],
  [75, 62, 55, 180], [62, 50, 30, 180], [50, 40, 40, 135], [40, 30, 75, 140],
  [30, 20, 78, 108], [20, 8, 95, 105], [40, 30, 127, 142], [35, 20, 105, 122],
  [30, 8, 68, 90], [40, 25, 60, 75], [0, -8, 95, 120], [-2, -10, 130, 141],
  [-10, -25, 130, 150], [-25, -40, 140, 155], [-35, -47, 166, 178],
];
const MARKERS: [number, number, string, string][] = [
  [70.5, 34.8, 'KUNAR', 'R'], [121.5, 25.0, 'TAIPEI', 'R'], [34.5, 31.5, 'GAZA', ''],
  [37.6, 55.7, 'MOSCOW', ''], [-0.1, 51.5, 'LONDON', 'L'], [-118.2, 34.0, 'LOS ANGELES', 'L'],
  [30.5, 50.4, 'KYIV', ''], [149.1, -35.3, 'CANBERRA', 'R'],
];

// ---------------------------------------------------------------- layout
function draw(): void {
  fill(PAPER);
  // frame
  border(6, 6, W - 12, H - 12, INK, 2);
  // ---- masthead
  drawText(16, 14, 'THE WORLD IN ONE DAY', 4, INK, true);
  drawText(16, 66, 'SATURDAY 28 NOVEMBER 2026', 2, RED, true);
  const tag = '46 STORIES  •  10 REGIONS  •  WORLD MAP  •  UTC TIMELINE  •  DATE CHECK';
  drawText(W - 16 - textWidth(tag, 1), 20, tag, 1, GREY, true);
  drawText(W - 16 - textWidth('ALL TIMES UTC', 1), 36, 'ALL TIMES UTC', 1, GREY, true);
  drawText(W - 16 - textWidth('DRAWN FROM REPORTS PUBLISHED 28 NOV 2026', 1), 52, 'DRAWN FROM REPORTS PUBLISHED 28 NOV 2026', 1, GREY, true);
  hline(14, 88, 996, INK, 2);
  // ---- leads
  const cardW = 324;
  for (let i = 0; i < 3; i++) {
    const lead = LEADS[i] as (typeof LEADS)[number];
    const cx0 = 14 + i * (cardW + 12);
    rect(cx0, 96, cardW, 128, PANEL);
    border(cx0, 96, cardW, 128, INK, 1);
    drawText(cx0 + 8, 102, lead.tag, 1, RED, true);
    if (lead.scene === 'blast') sceneBlast(cx0 + 8, 118, 1);
    else if (lead.scene === 'ballot') sceneBallot(cx0 + 8, 118);
    else sceneBag(cx0 + 8, 118);
    const hx = cx0 + 112;
    const headLines = wrap(lead.head, 17);
    for (let j = 0; j < headLines.length; j++)
      drawText(hx, 122 + j * 26, headLines[j] as string, 2, INK, true);
    para(cx0 + 8, 196, lead.sub, 52, 11, INK, false);
  }
  // ---- big numbers
  const numY = 234;
  hline(14, numY - 4, 996, INK, 2);
  const cellW = 166;
  for (let i = 0; i < 6; i++) {
    const [big, label] = NUMBERS[i] as [string, string];
    const x0 = 14 + i * cellW;
    if (i > 0) vline(x0 - 1, numY, 56, GREY, 1);
    drawText(x0 + 6, numY + 2, big, 2, RED, true);
    para(x0 + 6, numY + 30, label, 26, 11, INK, false);
  }
  hline(14, numY + 58, 996, INK, 2);
  // ---- stories, 3 columns
  const colX = [14, 350, 686];
  const colW = 324;
  const storyTop = 302;
  const storyBottom = 806;
  const columns: Region[][] = [
    [REGIONS[0] as Region, REGIONS[1] as Region, REGIONS[2] as Region],
    [REGIONS[3] as Region, REGIONS[4] as Region, REGIONS[5] as Region],
    [REGIONS[6] as Region, REGIONS[7] as Region, REGIONS[8] as Region, REGIONS[9] as Region],
  ];
  for (let c = 0; c < 3; c++) {
    let y = storyTop;
    const x0 = colX[c] as number;
    for (const region of columns[c] as Region[][]) {
      drawText(x0, y, region.name + ' (' + region.stories.length + ')', 1, INK, true);
      hline(x0, y + 14, colW, RED, 2);
      y += 20;
      for (const s of region.stories) {
        const num = String(s.n) + '.';
        drawText(x0, y, num, 1, RED, true);
        const tx = x0 + num.length * 6 + 4;
        const lines = wrap(s.t, Math.floor((colW - (tx - x0)) / 6));
        for (let j = 0; j < lines.length; j++) drawText(tx, y + j * 11, lines[j] as string, 1, INK, false);
        y += lines.length * 11 + 4;
      }
      y += 6;
    }
    if (y > storyBottom) console.error('OVERFLOW column ' + c + ' ends y=' + y);
  }
  hline(14, 810, 996, INK, 2);
  // ---- world map (left) + UTC timeline (right)
  const mapX = 14;
  const mapY = 816;
  const mapW = 506;
  const mapH = 84;
  drawText(mapX, mapY, 'WHERE IT HAPPENED', 1, INK, true);
  const dotOX = mapX;
  const dotOY = mapY + 14;
  const lon2x = (lon: number): number => dotOX + Math.round(((lon + 180) / 360) * mapW);
  const lat2y = (lat: number): number => dotOY + Math.round(((75 - lat) / 135) * mapH);
  for (let gy = 0; gy < 14; gy++) {
    for (let gx = 0; gx < 84; gx++) {
      const lon = -180 + ((gx + 0.5) / 84) * 360;
      const lat = 75 - ((gy + 0.5) / 14) * 135;
      const onLand = LAND.some(([t, b, l, r]) => lat <= t && lat >= b && lon >= l && lon <= r);
      if (onLand) disc(dotOX + gx * 6 + 3, dotOY + gy * 6 + 3, 2, INK);
    }
  }
  for (const [lon, lat, label, side] of MARKERS) {
    const mx = lon2x(lon);
    const my = lat2y(lat);
    disc(mx, my, 4, RED);
    disc(mx, my, 2, WHITE);
    if (side === '') continue;
    const lw = textWidth(label, 1);
    const lx =
      side === 'L'
        ? Math.max(mapX, mx - 7 - lw)
        : Math.min(mx + 7, mapX + mapW - lw);
    const ly = Math.min(Math.max(my - 4, dotOY), mapY + mapH + 2);
    rect(lx - 1, ly - 1, lw + 2, 11, PAPER);
    drawText(lx, ly, label, 1, RED, true);
  }
  // timeline
  const tlX = 536;
  drawText(tlX, mapY, 'THE DAY IN UTC', 1, INK, true);
  hline(tlX, mapY + 14, 474, RED, 2);
  let ty = mapY + 20;
  for (const [t, ev] of TIMELINE) {
    drawText(tlX, ty, t, 1, RED, true);
    drawText(tlX + 42, ty, ev, 1, INK, false);
    ty += 13;
  }
  hline(14, 916, 996, INK, 2);
  // ---- date check
  drawText(14, 922, 'DATE CHECK — WHAT WE LEFT OUT (NOT 28 NOVEMBER)', 1, RED, true);
  const srcLine = 'Sources: AP, Reuters, BBC, Guardian, AFP, CEC, Adobe, UN, MSF — [CLAIM] = unverified claim';
  drawText(1010 - textWidth(srcLine, 1), 922, srcLine, 1, GREY, false);
  for (let i = 0; i < 16; i++) {
    const col = i < 8 ? 0 : 1;
    const row = i % 8;
    const x0 = 14 + col * 502;
    drawText(x0, 936 + row * 9, '× ' + (DATECHECK[i] as string), 1, INK, false);
  }
}

// ---------------------------------------------------------------- PNG out
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE.push(c >>> 0);
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = (CRC_TABLE[(c ^ b) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

draw();
const png = encodePNG();
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), png);
console.error(
  'entry.png ' + png.length + ' bytes sha256=' + createHash('sha256').update(png).digest('hex'),
);
if (png.length > 1048576) console.error('picture cap: entry.png is over 1 MiB');
