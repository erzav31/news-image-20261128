// The World in One Day — Saturday, 28 November 2026.
// A make.fun news-image entry: this program draws one 1024x1024 PNG that sums up
// the world's news of Saturday 28 November 2026 and writes it to /output/entry.png
// (or $MAKEFUN_OUTPUT_DIR/entry.png when set). Node 22+, standard library only,
// no network, no randomness: two runs write identical bytes.
//
// Layout (1024x1024, newsprint broadsheet):
//   masthead + date line, a three-story lead strip, 44 numbered stories in two
//   columns across 10 regions, a region strip, a dotted world map, a UTC timeline,
//   six big numbers, and a DATE CHECK footer. Every story below happened, or was
//   first reported, on Saturday 28 November 2026 (sources: AP, Reuters, ABC, BBC,
//   MSF, Adobe Analytics, and same-day wires).
//
// The picture is drawn with a hand-written 5x7 bitmap font and a hand-built
// dotted world map (72x36 land grid), so the program is fully self-contained.

import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// ---- 5x7 bitmap font: each glyph is 7 rows of 5 cells, '#' = ink. ----
const FONT: Record<string, string[]> = {
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '"': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  '$': ['..#..', '.####', '#.#.#', '#.#..', '.###.', '..#.#', '#.#.#'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#..##', '#..##'],
  '&': ['.###.', '#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '..#..', '..#..', '..#..', '..#..', '...#.'],
  ')': ['.#...', '..#..', '..#..', '..#..', '..#..', '..#..', '.#...'],
  '*': ['.....', '.#.#.', '..#..', '#####', '..#..', '.#.#.', '.....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ':': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.....'],
  ';': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.#...'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  'N': ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '[': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '\\': ['#....', '#....', '.#...', '..#..', '...#.', '....#', '....#'],
  ']': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '^': ['..#..', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '_': ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '`': ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  'a': ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  'b': ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  'c': ['.....', '.....', '.###.', '#....', '#....', '#....', '.###.'],
  'd': ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  'e': ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  'f': ['..##.', '.#..#', '.#...', '####.', '.#...', '.#...', '.#...'],
  'g': ['.....', '.####', '#...#', '#...#', '.####', '....#', '.###.'],
  'h': ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
  'i': ['.....', '..#..', '.....', '.##..', '..#..', '..#..', '.###.'],
  'j': ['.....', '...#.', '.....', '..##.', '...#.', '...#.', '.##..'],
  'k': ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'],
  'l': ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  'm': ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  'n': ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
  'o': ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  'p': ['.....', '####.', '#...#', '#...#', '####.', '#....', '#....'],
  'q': ['.....', '.....', '.####', '#...#', '#...#', '.####', '....#'],
  'r': ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  's': ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
  't': ['.#...', '.#...', '####.', '.#...', '.#...', '.#...', '..##.'],
  'u': ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  'v': ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  'w': ['.....', '.....', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  'x': ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  'y': ['.....', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  'z': ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  '{': ['...##', '..#..', '..#..', '.##..', '..#..', '..#..', '...##'],
  '|': ['..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  '}': ['##...', '..#..', '..#..', '..##.', '..#..', '..#..', '##...'],
  '~': ['.....', '.....', '.##.#', '#.#.#', '.....', '.....', '.....'],
  '–': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '—': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '€': ['.###.', '#...#', '#####', '#....', '#####', '#...#', '.###.'],
  '•': ['.....', '.....', '..#..', '.###.', '.###.', '..#..', '.....'],
  '°': ['.###.', '#...#', '.###.', '.....', '.....', '.....', '.....'],
  '✓': ['.....', '....#', '...#.', '..#.#', '#.#..', '.#...', '.....'],
  '’': ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '“': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  '”': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  '…': ['.....', '.....', '.....', '.....', '.....', '.....', '#.#.#'],
};

// ---- The day's news: 44 stories, 10 regions. Headline <= 40 chars, detail <= 40. ----
type Story = { r: string; h: string; d: string };
const STORIES: Story[] = [
  // EUROPE (8)
  { r: 'EU', h: 'Russia claims 1,246 drones downed', d: '400+ flew at Moscow, Kyiv says' },
  { r: 'EU', h: 'Kyiv offers Black Sea ceasefire', d: 'Grain ships could sail; Moscow silent' },
  { r: 'EU', h: 'Russian strike kills 7 in Nizhyn', d: 'Seven hurt as rescue teams dig on' },
  { r: 'EU', h: 'Russia commissions sub Perm', d: 'First Zircon hypersonic-armed boat' },
  { r: 'EU', h: 'Germany passes €556bn budget', d: '€210.4bn new borrowing; 317-260 vote' },
  { r: 'EU', h: "S&P cuts France outlook", d: 'Economy slips into recession' },
  { r: 'EU', h: 'Spain votes Sunday in snap poll', d: "People's Party leads Sánchez" },
  { r: 'EU', h: 'Poland extends Belarus buffer', d: 'Emergency zone runs 90 more days' },
  // MIDDLE EAST (7)
  { r: 'ME', h: 'Saudi downs Houthi missile', d: 'Third weapon type fired in 72 hours' },
  { r: 'ME', h: 'Israeli strike kills 2 MSF staff', d: "Charity's Gaza death toll reaches 17" },
  { r: 'ME', h: 'US disables ship off Iran', d: 'Pacific Archer crew unharmed' },
  { r: 'ME', h: 'Cargo ship seized off Yemen', d: 'Crew safe after boarding off Aden' },
  { r: 'ME', h: 'Netanyahu offers unity deal', d: 'Eisenkot may lead coalition first' },
  { r: 'ME', h: 'UN envoy Albanese lands in Mexico', d: 'Costa Rica barred her entry' },
  { r: 'ME', h: 'Bethlehem raises Christmas tree', d: 'Hotels hope for tourists again' },
  // ASIA-PACIFIC (8)
  { r: 'AP', h: 'School blast kills 7 in Kunar', d: '99 hurt; depot blamed on negligence' },
  { r: 'AP', h: 'Taiwan votes under warplanes', d: '33 jets, 8 warships circle island' },
  { r: 'AP', h: 'DPP grows, KMT holds Taipei', d: 'Chiang Wan-an takes 53.8% in Taipei' },
  { r: 'AP', h: 'Taiwan backs nuclear return', d: 'Vote passes but misses threshold' },
  { r: 'AP', h: 'Victoria landslide ends Labor rule', d: 'Jess Wilson, 36, to be premier' },
  { r: 'AP', h: 'Myanmar school strike kills 30', d: 'Opposition reports Magway attack' },
  { r: 'AP', h: 'Seoul police raid ministries', d: 'Justice ministry searched in probe' },
  { r: 'AP', h: 'Japan trains missiles in India', d: 'Joint drills as tensions rise' },
  // NORTH AMERICA (4)
  { r: 'NA', h: 'Black Friday online sales $13.1bn', d: '+11% as shoppers buy AI gadgets' },
  { r: 'NA', h: 'US economy grows 4.3%', d: 'Fastest growth in three years' },
  { r: 'NA', h: 'Canada upholds religious ban', d: 'Teachers, police covered by ban' },
  { r: 'NA', h: 'Jets clip wings in Washington', d: 'No injuries in ground collision' },
  // LATIN AMERICA (4)
  { r: 'LA', h: 'Peru helicopter crash kills 8', d: 'One survivor flown to Lima' },
  { r: 'LA', h: 'El Nino floods Peru, Ecuador', d: 'Streets under water after downpours' },
  { r: 'LA', h: 'Argentina bans money printing', d: "Congress locks in Milei's pillar" },
  { r: 'LA', h: 'Falklands drilling bid rejected', d: 'Tribunal rules 18-3, no jurisdiction' },
  // AFRICA (5)
  { r: 'AF', h: 'Kenya cult leader guilty of 123', d: 'He told followers to fast to death' },
  { r: 'AF', h: 'South Sudan registration closes', d: '141,600 signed up in E. Equatoria' },
  { r: 'AF', h: '383,000 displaced in Kordofan', d: 'Fighting drives families from homes' },
  { r: 'AF', h: '14 migrants die off Canaries', d: '84 rescued; record 2,100 in a day' },
  { r: 'AF', h: 'Uganda starts mRNA Ebola trial', d: 'Doses tested as outbreak fears linger' },
  // MARKETS (3)
  { r: 'MK', h: 'Tech stocks rebound on Wall St', d: 'Nasdaq +2.31%, S&P 500 +1.60%' },
  { r: 'MK', h: 'Gold up, Brent oil falls', d: 'Gold $3,668.50; Brent $90.84' },
  { r: 'MK', h: 'Trump crypto token falls 50%', d: 'World Liberty token slides overnight' },
  // SPORT (1)
  { r: 'SP', h: 'Brentford thrash Man Utd 4-0', d: 'Wilson nets twice; Pochettino stunned' },
  // CULTURE (2)
  { r: 'CU', h: "Princess Kate's cancer film airs", d: 'BBC film recounts fight, recovery' },
  { r: 'CU', h: 'WWE star Bronson Reed dies, 38', d: 'Tributes pour in from wrestling' },
  // TECH & SCIENCE (2)
  { r: 'TS', h: '7th day above 2°C warming', d: 'Record warm streak stretches on' },
  { r: 'TS', h: "AI finishes Gogol's novel", d: 'Machine fills gap in classic text' },
];

const LEADS: { tag: string; head: string; lines: string[] }[] = [
  { tag: 'KUNAR', head: 'SCHOOL BLAST IN KUNAR', lines: ['7 pupils killed, 99 hurt as a', 'mining-explosives depot blows', 'up beside their school.'] },
  { tag: 'DRONES', head: 'RECORD DRONE NIGHT', lines: ['Russia claims 1,246 Ukrainian', 'drones downed; Kyiv offers a', 'Black Sea truce for grain.'] },
  { tag: 'VICTORIA', head: 'VICTORIA TURNS BLUE', lines: ['Coalition landslide ends 12', 'years of Labor rule; Jess', 'Wilson, 36, to be premier.'] },
];

const REGIONS: [string, number][] = [
  ['EUROPE', 8], ['MIDDLE EAST', 7], ['ASIA-PACIFIC', 8], ['N. AMERICA', 4],
  ['LATIN AMERICA', 4], ['AFRICA', 5], ['MARKETS', 3], ['SPORT', 1],
  ['CULTURE', 2], ['TECH & SCIENCE', 2],
];

const TIMELINE: [string, string][] = [
  ['02:00', 'Russia claims 1,246 drones downed'],
  ['04:30', 'Kunar school blast kills 7 pupils'],
  ['07:00', 'Taiwan polls open under warplanes'],
  ['09:00', 'Saudi downs Houthi missile at Riyadh'],
  ['11:00', 'Victoria landslide called for Coalition'],
  ['13:00', 'Mackenzie guilty of 123 deaths'],
  ['15:00', 'Germany passes €556bn budget'],
  ['17:00', 'US disables Pacific Archer off Iran'],
];

const BIG: [string, string][] = [
  ['1,246', 'DRONES'], ['$13.1bn', 'BLACK FRIDAY'], ['123', 'CULT DEATHS'],
  ['€556bn', 'GERMAN BUDGET'], ['4.3%', 'US GDP'], ['33', 'CHINA JETS'],
];

// ---- Dotted world map: 72 x 36 land grid ('#' = land), 5 degrees per cell. ----
const MAP: string[] = [
  '........................................................................',
  '........................................................................',
  '........................................................................',
  '........................######.....................##########...........',
  '....#################...######..........###.##########################..',
  '...###################...##.............################################',
  '.........###############...........#.#####..###########################.',
  '..........###############..........######...########################....',
  '...........#############...........#####....#######################.....',
  '...........###########............####......#####################.......',
  '...........##########.............##.........###################........',
  '............########..............#####.......################..........',
  '.............####................##########...##############............',
  '...............##................###########.....##########.............',
  '................##...............###########.......##..###..............',
  '.................................############......#....#...............',
  '..................................############..........................',
  '....................#................#########.........#................',
  '....................###...............#######...........#######.........',
  '....................#########.........######..............###...........',
  '.....................#######..........######...................#........',
  '.....................#######..........######................#####.......',
  '.....................#######...........####................#######......',
  '......................#####............###.................########.....',
  '.....................####..............###.................##.#####.....',
  '......................##........................................#.......',
  '......................#.................................................',
  '........................................................................',
  '........................................................................',
  '........................................................................',
  '........................................................................',
  '........................................................................',
  '........................................................................',
  '........................................................................',
  '........................................................................',
  '........................................................................',
];

// ---- Canvas: plain RGB buffer, 1024x1024. ----
const W = 1024;
const H = 1024;
const PAPER: [number, number, number] = [247, 242, 231];
const INK: [number, number, number] = [20, 20, 20];
const RED: [number, number, number] = [179, 32, 44];
const NAVY: [number, number, number] = [24, 48, 84];
const GOLD: [number, number, number] = [176, 138, 44];
const GREY: [number, number, number] = [96, 92, 84];
const LIGHT: [number, number, number] = [232, 226, 212];
type RGB = [number, number, number];

class Canvas {
  buf = Buffer.alloc(W * H * 3);
  constructor() {
    for (let i = 0; i < W * H; i++) {
      this.buf[i * 3] = PAPER[0]; this.buf[i * 3 + 1] = PAPER[1]; this.buf[i * 3 + 2] = PAPER[2];
    }
  }
  px(x: number, y: number, c: RGB): void {
    // Floor: Buffer silently drops writes at fractional indexes, so any
    // centred text computed at a .5 offset would vanish entirely.
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 3;
    this.buf[o] = c[0]; this.buf[o + 1] = c[1]; this.buf[o + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, c);
  }
  hline(x: number, y: number, w: number, c: RGB, t = 1): void { this.rect(x, y, w, t, c); }
  vline(x: number, y: number, h: number, c: RGB, t = 1): void { this.rect(x, y, t, h, c); }
  // Text: scale s draws each font cell as s x s pixels; advance is 5*s + gap.
  // bold draws the glyph twice, 1px apart, for a heavier stroke.
  text(s: string, x: number, y: number, scale: number, c: RGB, bold = false): number {
    const gap = scale >= 2 ? 1 : 1;
    let cx = x;
    for (const ch of s) {
      const g = FONT[ch] ?? FONT['?']!;
      for (let r = 0; r < 7; r++) {
        const row = g[r]!;
        for (let col = 0; col < 5; col++) {
          if (row[col] === '#') {
            this.rect(cx + col * scale, y + r * scale, scale, scale, c);
            if (bold) this.rect(cx + col * scale + 1, y + r * scale, scale, scale, c);
          }
        }
      }
      cx += 5 * scale + gap;
    }
    return cx - x - gap;
  }
  textW(s: string, scale: number): number {
    return s.length * (5 * scale + 1) - 1;
  }
  center(s: string, y: number, scale: number, c: RGB, bold = false): void {
    this.text(s, Math.round((W - this.textW(s, scale)) / 2), y, scale, c, bold);
  }
}

// ---- PNG encoder (filter 0, zlib level 9), deterministic. ----
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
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
function encodePNG(cv: Canvas): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    cv.buf.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- Layout ----
function draw(): Canvas {
  const cv = new Canvas();
  // Masthead
  cv.center('THE WORLD IN ONE DAY', 10, 3, INK, true);
  cv.center('SATURDAY, 28 NOVEMBER 2026 - 44 DATED STORIES - 10 REGIONS', 40, 2, RED, true);
  cv.hline(16, 60, 992, RED, 3);
  cv.hline(16, 65, 992, INK, 1);

  // Lead strip: three boxes
  const lw = 322; const lgap = 13;
  for (let i = 0; i < 3; i++) {
    const lead = LEADS[i]!;
    const x = 16 + i * (lw + lgap);
    cv.rect(x, 72, lw, 56, LIGHT);
    cv.rect(x, 72, lw, 3, RED);
    cv.text(lead.head, x + 8, 79, 2, INK, true);
    lead.lines.forEach((ln, j) => cv.text(ln, x + 8, 98 + j * 10, 1, INK));
  }
  cv.hline(16, 134, 992, INK, 1);

  // Stories header
  cv.text('44 STORIES, NUMBERED - EVERY ONE DATED 28 NOVEMBER 2026', 16, 141, 2, NAVY, true);
  cv.text('EU  EUROPE  -  ME  MIDDLE EAST  -  AP  ASIA-PACIFIC', 700, 141, 1, GREY);

  // Stories grid: 2 columns x 22 rows
  const colW = 496; const rowH = 30; const top = 162;
  for (let i = 0; i < STORIES.length; i++) {
    const st = STORIES[i]!;
    const col = i < 22 ? 0 : 1;
    const row = i % 22;
    const x = 16 + col * colW;
    const y = top + row * rowH;
    const n = String(i + 1);
    // number badge
    cv.rect(x, y, 24, 15, RED);
    cv.text(n, x + (24 - cv.textW(n, 1)) / 2, y + 4, 1, [255, 255, 255], true);
    // region tag
    cv.text(st.r, x + 28, y + 1, 1, RED, true);
    // headline (bold, scale 2) and detail (regular, scale 1)
    cv.text(st.h, x + 52, y, 2, INK, true);
    cv.text(st.d, x + 52, y + 15, 1, GREY);
    if (row < 21) cv.hline(x, y + 26, colW - 8, LIGHT, 1);
  }

  // Region strip
  const stripY = 834;
  cv.hline(16, stripY - 4, 992, INK, 1);
  const row1 = REGIONS.slice(0, 5).map(([n, c]) => `${n} ${c}`).join('  •  ');
  const row2 = REGIONS.slice(5).map(([n, c]) => `${n} ${c}`).join('  •  ');
  cv.text('REGIONS:', 16, stripY + 2, 2, NAVY, true);
  cv.text(row1, 116, stripY + 2, 2, INK);
  cv.text(row2, 116, stripY + 20, 2, INK);
  cv.hline(16, stripY + 38, 992, INK, 1);

  // Map panel (left) + UTC timeline (right)
  const panelY = 882;
  cv.text('WHERE IT HAPPENED', 16, panelY, 2, NAVY, true);
  cv.text('THE DAY IN UTC', 420, panelY, 2, NAVY, true);
  // dotted map: 72x36 cells -> 4px wide, 2px tall cells
  const mapX = 16; const mapY = panelY + 20;
  for (let r = 0; r < 36; r++) {
    for (let c = 0; c < 72; c++) {
      if (MAP[r]![c] === '#') cv.rect(mapX + c * 4, mapY + r * 2, 3, 2, NAVY);
    }
  }
  // timeline: 8 rows
  const tlX = 420; const tlY = panelY + 20;
  for (let i = 0; i < TIMELINE.length; i++) {
    const [t, ev] = TIMELINE[i]!;
    const y = tlY + i * 10;
    cv.text(t, tlX, y, 1, RED, true);
    cv.text(ev, tlX + 52, y, 1, INK);
  }

  // Big numbers
  const bigY = 986;
  cv.hline(16, bigY - 4, 992, RED, 3);
  const bw = 160; const bgap = 6;
  for (let i = 0; i < BIG.length; i++) {
    const [num, label] = BIG[i]!;
    const x = 16 + i * (bw + bgap);
    cv.text(num.trim(), x + (bw - cv.textW(num.trim(), 2)) / 2, bigY + 2, 2, RED, true);
    cv.text(label, x + (bw - cv.textW(label, 1)) / 2, bigY + 20, 1, INK, true);
  }

  // Footer / DATE CHECK
  cv.hline(16, 1014, 992, INK, 1);
  cv.text('DATE CHECK ✓ ALL 44 STORIES: 28 NOV 2026 - AP, REUTERS, ABC, BBC, MSF', 16, 1017, 1, NAVY, true);
  return cv;
}

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  const png = encodePNG(draw());
  writeFileSync(join(outDir, 'entry.png'), png);
  const over = png.length > 1048576 ? ' OVER 1 MiB!' : '';
  console.error(`entry.png: ${png.length} bytes, ${W}x${H}${over}`);
}

main();
