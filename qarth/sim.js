/* Qarth city simulation. No drawing here: this file runs in a browser or in Node (see test.js). */
(function (root) {
'use strict';
const N = 80, SAND = 0, GREEN = 1, ROCK = 2, SEA = 3, RED = 4, CLAY = 5, SALT = 6;
const RUBBLE = 1, SHADOW = 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const at = (x, y) => y * N + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const MOONS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];

/* ---------- goods ---------- p: price in honors a load */
const G = {
  food: { n: 'Food', p: 13, imp: 1, exp: 1 }, timber: { n: 'Timber', p: 30, imp: 1 }, stone: { n: 'Stone', p: 18, imp: 1, exp: 1 },
  ash: { n: 'Volcanic ash', p: 48, imp: 1 }, clay: { n: 'Clay', p: 9, imp: 1, exp: 1 }, salt: { n: 'Salt', p: 24, imp: 1, exp: 1 },
  oil: { n: 'Oil and dates', p: 36, imp: 1, exp: 1 }, rawsilk: { n: 'Raw silk', p: 110, imp: 1 }, silk: { n: 'Dyed silk', p: 235, exp: 1, lux: 1 },
  rawspice: { n: 'Raw spice', p: 80, imp: 1 }, spice: { n: 'Blended spice', p: 175, exp: 1, lux: 1 }, porcelain: { n: 'Porcelain', p: 125, exp: 1, lux: 1 },
  glass: { n: 'Myrish glass', p: 150, exp: 1, lux: 1 },
};
const GK = Object.keys(G);
const SVC = { market: 'Market', temple: 'Temple', health: 'Healing', watch: 'Watch', fire: 'Fire cover', learn: 'Learning', fun: 'Amusement' };
const SK = Object.keys(SVC);

/* ---------- buildings ---------- $: honors, m: materials, up: honors a moon, w: water used, W: water given,
   svc+r: service and its reach, val+vr: land value and its reach, pol: smoke and stink, in/out: loads a moon */
const D = {
  road: { n: 'Street', c: 'Streets and water', $: 30, tile: 1, d: 'Everything needs a street within two tiles. Water runs in conduits under it.' },
  road2: { n: 'Concrete avenue', c: 'Streets and water', $: 60, m: { ash: .5 }, tile: 1, d: 'Imperial concrete. Raises the value of the land beside it.' },
  canal: { n: 'Canal', c: 'Streets and water', $: 90, tile: 1, d: 'Must join the old Qaathi canal. Makes land fertile for three tiles on each side.' },
  well: { n: 'Well', c: 'Streets and water', s: 1, $: 700, up: 12, W: 130, jobs: 2, d: 'A small, steady supply. Must touch a street.' },
  cistern: { n: 'Cistern', c: 'Streets and water', s: 2, $: 6000, m: { stone: 60 }, up: 70, W: 750, jobs: 10, d: 'A deep tank under a vaulted roof. Must touch a street.' },
  works: { n: 'Aqueduct house', c: 'Streets and water', s: 2, $: 19000, m: { stone: 180, ash: 60 }, up: 190, W: 2600, jobs: 30, near: 'canal', d: 'Lifts canal water into the conduits. Must stand beside a canal.' },
  zr: { n: 'Housing plots', c: 'Zones', s: 1, $: 40, zone: 1, d: 'Hovels first. Water, markets, temples and land value turn them into towers.' },
  zc: { n: 'Bazaar plots', c: 'Zones', s: 1, $: 60, zone: 1, d: 'Stalls, then counting-houses. Pays the workshop tax and draws trade.' },
  zi: { n: 'Workshop plots', c: 'Zones', s: 1, $: 50, zone: 1, pol: 3, d: 'Private crafts. Many jobs, some smoke.' },
  farm: { n: 'Grain farm', c: 'Food', s: 2, $: 900, up: 30, jobs: 45, w: 4, out: { food: 52 }, place: 'fert', d: 'Needs green or irrigated land.' },
  grove: { n: 'Date and olive grove', c: 'Food', s: 2, $: 1500, up: 35, jobs: 35, w: 4, out: { oil: 16 }, val: 3, vr: 3, place: 'fert', d: 'Needs green or irrigated land.' },
  fish: { n: 'Fishing wharf', c: 'Food', s: 2, $: 2600, m: { timber: 20 }, up: 60, jobs: 50, out: { food: 62 }, pol: 3, place: 'shore', d: 'Must touch the sea.' },
  granary: { n: 'Granary', c: 'Food', s: 2, $: 4200, m: { timber: 25, stone: 20 }, up: 60, jobs: 15, foodcap: 2600, d: 'Holds 2,600 more loads of food.' },
  quay: { n: 'Trading quay', c: 'Harbor and trade', s: 2, $: 9500, m: { timber: 40, stone: 60 }, up: 160, jobs: 90, dock: 650, pol: 2, place: 'shore', d: 'Ships 650 loads a moon and shelters passing traffic. Must touch the sea.' },
  ware: { n: 'Warehouse', c: 'Harbor and trade', s: 2, $: 4800, m: { timber: 30, stone: 15 }, up: 65, jobs: 30, cap: 700, pol: 1, d: 'Holds 700 more loads of every good.' },
  toll: { n: 'Toll house', c: 'Harbor and trade', s: 1, $: 5200, m: { stone: 30 }, up: 120, jobs: 25, toll: 1, place: 'shore', d: 'Each one, up to three, catches more of the ships passing the Jade Gates. Must touch the sea.' },
  light: { n: 'Lighthouse', c: 'Harbor and trade', s: 2, $: 26000, m: { stone: 220, ash: 50 }, up: 240, jobs: 15, val: 10, vr: 6, one: 1, place: 'shore', light: 1, d: 'Brings in 15% more passing ships. Must touch the sea.' },
  yard: { n: 'Shipyard', c: 'Harbor and trade', s: 3, $: 24000, m: { timber: 160, stone: 60 }, up: 380, jobs: 170, in: { timber: 34 }, ship: .5, pol: 6, place: 'shore', d: 'Launches one patrol galley every two moons, up to six galleys a yard.' },
  guild: { n: 'Guild hall', c: 'Harbor and trade', s: 2, $: 17000, m: { stone: 90, timber: 50 }, up: 210, jobs: 40, val: 8, vr: 6, guild: 1, d: 'Up to three. Each lifts the goodwill of the three trading guilds.' },
  quarry: { n: 'Quarry', c: 'Works', s: 2, $: 3800, m: { timber: 15 }, up: 90, jobs: 80, out: { stone: 40 }, pol: 8, place: 'rock', d: 'Must stand on rock.' },
  claypit: { n: 'Clay pit', c: 'Works', s: 2, $: 2200, up: 45, jobs: 40, out: { clay: 34 }, pol: 5, place: 'clay', d: 'Must stand on clay.' },
  saltpan: { n: 'Salt pans', c: 'Works', s: 2, $: 1800, up: 40, jobs: 35, out: { salt: 22 }, place: 'salt', d: 'Must stand on the salt flats.' },
  kiln: { n: 'Porcelain kiln', c: 'Works', s: 2, $: 11000, m: { stone: 50 }, up: 210, jobs: 70, w: 8, in: { clay: 26 }, out: { porcelain: 17 }, pol: 7, d: 'Turns clay into porcelain for export.' },
  silkw: { n: 'Silk dyeworks', c: 'Works', s: 2, $: 16000, m: { timber: 60, stone: 30 }, up: 260, jobs: 95, w: 12, in: { rawsilk: 14 }, out: { silk: 14 }, pol: 6, d: 'Dyes raw silk from Yi Ti. Set raw silk to import.' },
  spicew: { n: "Spicers' house", c: 'Works', s: 2, $: 13000, m: { timber: 50, stone: 20 }, up: 220, jobs: 65, in: { rawspice: 16 }, out: { spice: 16 }, pol: 1, d: 'Grinds and blends raw spice. Set raw spice to import.' },
  glassw: { n: 'Myrish glassworks', c: 'Works', s: 2, $: 22000, m: { stone: 90, ash: 20 }, up: 330, jobs: 75, w: 5, in: { timber: 12 }, out: { glass: 15 }, pol: 8, d: 'Run by craftsmen the Emperor carried out of Myr. Burns timber.' },
  bazaar: { n: 'Covered market', c: 'City life', s: 2, $: 3600, m: { timber: 25 }, up: 85, jobs: 30, svc: 'market', r: 9, val: 3, vr: 4, d: 'Food and goods for the homes around it.' },
  temple: { n: 'Temple', c: 'City life', s: 2, $: 6500, m: { stone: 60 }, up: 90, jobs: 14, svc: 'temple', r: 10, val: 6, vr: 6, d: 'Open to any god the city keeps.' },
  bath: { n: 'Bathhouse', c: 'City life', s: 2, $: 7200, m: { stone: 50 }, up: 130, jobs: 22, w: 25, svc: 'health', r: 8, k: .7, val: 5, vr: 5, d: 'Keeps fever down. Drinks a lot of water.' },
  healer: { n: "Healers' house", c: 'City life', s: 1, $: 4200, m: { timber: 15 }, up: 150, jobs: 20, w: 4, svc: 'health', r: 9, k: .8, d: 'Legion medical practice, taught to Qartheen healers.' },
  school: { n: 'School', c: 'City life', s: 2, $: 8000, m: { timber: 40, stone: 30 }, up: 170, jobs: 25, svc: 'learn', r: 10, val: 4, vr: 5, d: 'Letters and sums, open to freed children.' },
  theatre: { n: 'Theatre', c: 'City life', s: 2, $: 11000, m: { stone: 90 }, up: 160, jobs: 35, svc: 'fun', r: 10, val: 7, vr: 6, d: 'Mummers, singers and water-dancers.' },
  arena: { n: 'Arena', c: 'City life', s: 3, $: 42000, m: { stone: 320, ash: 90 }, up: 420, jobs: 110, svc: 'fun', r: 22, val: 3, vr: 5, pol: 3, bets: 2600, d: 'Freemen only, by imperial law. Licensed betting pays the treasury.' },
  watch: { n: 'Watch house', c: 'Order', s: 1, $: 2600, m: { stone: 15 }, up: 160, jobs: 35, svc: 'watch', r: 9, d: 'City Watch under legion officers.' },
  fire: { n: 'Fire station', c: 'Order', s: 1, $: 2400, m: { timber: 12 }, up: 120, jobs: 25, w: 4, svc: 'fire', r: 10, d: 'Buckets, hooks and a water wagon.' },
  barracks: { n: 'Barracks', c: 'Order', s: 2, $: 15000, m: { stone: 110, timber: 50 }, up: 260, jobs: 60, beds: 1000, svc: 'watch', r: 7, k: .6, pol: 2, d: 'Quarters for 1,000 of the garrison.' },
  wall: { n: 'Wall', c: 'Order', $: 260, m: { stone: 4 }, tile: 1, d: 'Lay a street across it to open a gate.' },
  garden: { n: 'Garden', c: 'Beauty', s: 1, $: 220, up: 5, w: 2, val: 5, vr: 3, d: 'Shade, water and flowering trees.' },
  fountain: { n: 'Fountain court', c: 'Beauty', s: 1, $: 1400, m: { stone: 12 }, up: 18, w: 6, val: 10, vr: 4, d: 'Raises land value sharply for four tiles.' },
  statue: { n: 'Statue of the fallen', c: 'Beauty', s: 1, $: 3500, m: { stone: 25 }, up: 5, val: 13, vr: 5, d: 'For the 1,740 who died taking the city.' },
  hall: { n: 'Hall of a Thousand Thrones', c: 'Beauty', s: 3, $: 90000, m: { stone: 500, timber: 120, ash: 80 }, up: 420, jobs: 60, val: 18, vr: 9, one: 1, d: 'Seat of government. The dragon banner flies from it.' },
  memorial: { n: "Dragon's Gate", c: 'Beauty', s: 3, $: 120000, m: { stone: 700, ash: 260 }, up: 320, jobs: 20, val: 24, vr: 12, one: 1, d: 'A triumphal arch in imperial concrete. Lifts the whole city.' },
};
for (const k in D) if (D[k].jobs) D[k].jobs *= 3;
const CATS = ['Zones', 'Streets and water', 'Food', 'Harbor and trade', 'Works', 'City life', 'Order', 'Beauty'];
const CAPR = [0, 95, 210, 380, 520], WEALTH = [0, .8, 1.2, 2, 3.6], JOBC = [0, 60, 140, 260], JOBI = [0, 80, 180, 340];
const HOME = ['Empty plot', 'Hovels', 'Courtyard houses', 'Merchant houses', 'Towers'];

const LAWS = {
  dole: { n: 'Bread dole', d: 'The poor eat free. Order rises; the city eats 12% more.' },
  curfew: { n: 'Night curfew', d: 'Order rises and crime falls. Bazaars earn 12% less.' },
  gates: { n: 'Open gates', d: 'Newcomers fill homes faster. Order slips.' },
  guilds: { n: 'Guild self-rule', d: 'Guild goodwill rises. Trade taxes bring in 15% less.' },
  betting: { n: 'Licensed betting', d: 'A fifth of every house take goes to the treasury. Order slips a little.' },
  quarantine: { n: 'Harbor quarantine', d: 'Fever rarely lands. Passing trade falls 8%.' },
  shade: { n: 'Ban shade of the evening', d: 'Order rises. The Pureborn resent it.' },
  land: { n: 'Veteran land grants', d: 'Costs 1,500 honors a moon. The garrison and the Emperor approve.' },
};
const TERMS = {
  free: { n: 'Freed at once', d: 'Freedfolk are delighted. State wages cost 25% more.' },
  std: { n: 'Standard terms, 5 years', d: "The law of Slaver's Bay: bound to the state, protected, paid out at the end." },
  hard: { n: 'Hostile city, 8 years', d: 'State wages cost 20% less. Freedfolk and order suffer.' },
};
const FAC = { thirteen: 'The Thirteen', tour: 'Tourmaline Brotherhood', spicers: 'Ancient Guild of Spicers', pure: 'Surviving Pureborn', free: 'Freedfolk', emp: 'The Emperor' };

/* ---------- making a map ---------- */
function terrain(S) {
  const shore = d => { const a = Math.abs(d); return 110 + (a < 30 ? (a / 30) ** 2 * 16 : 16 - Math.min(10, (a - 30) * .6)); };
  let cx = 0, cy = 75; const line = [];
  while (cx < 34) { line.push([cx, cy]); if ((line.length % 9) < 4 || cy <= 46) cx++; else cy--; }
  S.line = line;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = x - y, s = x + y, i = at(x, y), r = hash(x >> 1, y >> 1, 3) * 3 + hash(x, y, 4);
    let t = SAND;
    if (s < 33 + r) t = RED;
    if (Math.hypot(x - 71, y - 13) < 7 + r * .5 || Math.hypot(x - 8, y - 38) < 4 + r * .4) t = ROCK;
    if (Math.hypot(x - 58, y - 5) < 4 + r * .4) t = CLAY;
    if (d > 42 && s > shore(d) - 11 && t === SAND) t = SALT;
    if (d < -16 && x < 24) { let m = 99; for (const [a, b] of line) m = Math.min(m, Math.abs(a - x) + Math.abs(b - y)); if (m < 6 + r * .6) t = GREEN; }
    if (s > shore(d) + r * .35) t = SEA;
    S.ter[i] = t;
  }
  for (const [x, y] of line) if (S.ter[at(x, y)] !== SEA) { S.road[at(x, y)] = 3; }
}
function blank(mode) {
  const S = { v: 1, mode, day: 0, cash: 0, loan: 0, ter: new Uint8Array(N * N), flag: new Uint8Array(N * N), road: new Uint8Array(N * N), wall: new Uint8Array(N * N),
    own: new Int32Array(N * N).fill(-1), b: [], free: [], stock: {}, price: {}, pol: {}, tax: { head: 5, craft: 7, general: 5, luxury: 15, toll: 4, farm: 20 },
    fund: 100, wage: 100, garrison: 1400, laws: {}, terms: 'std', fac: { thirteen: 52, tour: 58, spicers: 50, pure: 30, free: 50, emp: 60 },
    order: 52, health: 55, conf: 35, galleys: 6, hunger: 0, log: [], hist: [], done: {}, quest: null, seen: {}, pend: null, broke: 0, over: 0, name: 'Qarth', eventAt: 45, flow: {}, sum: null, deaths: 0 };
  for (const g of GK) { S.stock[g] = 0; S.price[g] = G[g].p; S.pol[g] = { m: 0, l: 200 }; }
  S.flow = flow0(); return S;
}
const flow0 = () => ({ inc: {}, out: {}, made: {}, used: {}, bought: {}, sold: {} });
function put(S, t, x, y, lv = 0, pop = 0) {
  const s = D[t].s || 1, o = { t, x, y, s, lv, pop, v: Math.floor(hash(x, y, 9) * 997), burn: 0, prog: 0, wat: 0, eff: 0, acc: 0 };
  const k = S.free.length ? S.free.pop() : S.b.length; S.b[k] = o;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { S.own[at(x + i, y + j)] = k; S.flag[at(x + i, y + j)] = 0; }
  S.dirty = 1; return o;
}
function clearAt(S, x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = at(x + i, y + j); S.road[q] = S.road[q] === 3 ? 3 : 0; S.flag[q] = 0; const k = S.own[q]; if (k >= 0) drop(S, k); } }
function drop(S, k, rubble) { const o = S.b[k]; if (!o) return; for (let j = 0; j < o.s; j++) for (let i = 0; i < o.s; i++) { const q = at(o.x + i, o.y + j); S.own[q] = -1; if (rubble) S.flag[q] |= RUBBLE; } S.b[k] = null; S.free.push(k); S.dirty = 1; }

function newGame(mode) {
  const S = blank(mode); terrain(S);
  if (mode !== 'rebuild') {
    S.cash = mode === 'sandbox' ? 5e6 : 320000; S.day = 30 * (305 * 12 + 9); S.start = S.day; S.garrison = 600; S.conf = 25;
    Object.assign(S.stock, { food: 1600, timber: 500, stone: 700, ash: 200 });
    for (let y = 44; y < 56; y++) if (S.ter[at(56, y)] !== SEA) S.road[at(56, y)] = 1;
    for (let x = 40; x < 56; x++) S.road[at(x, 44)] = 1;
    settle(S, 'quay', 57, 50); S.galleys = 2; S.order = 60; S.health = 60;
    S.pol.food = { m: 1, l: 1200 };
    say(S, mode === 'sandbox' ? 'Open ground and a full vault. Build what you like.' : 'Bare ground, one street and one quay. Everything after this is yours.');
    recompute(S); S.sum = tally(S); if (root.Q && root.Q.story && !S.court) root.Q.story.start(S); return S;
  }
  const C = 40, dist = (x, y) => Math.hypot(x - C, y - C), R = [9, 17, 25];
  const land = (x, y) => inside(x, y) && S.ter[at(x, y)] !== SEA;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const q = at(x, y), r = dist(x, y); if (!land(x, y)) continue;
    for (let k = 0; k < 3; k++) if (Math.abs(r - R[k]) < .62 && !(k === 2 && x + y > 106)) S.wall[q] = 3 - k;
    if (r < 25.4 && (x % 4 === 0 || y % 4 === 0) && !S.wall[q] && S.road[q] !== 3) S.road[q] = 1;
  }
  // gates are offset, ring by ring: no straight way through
  const gate = (x, y, dx, dy, n = 4) => { for (let k = -n; k <= n; k++) { const q = at(x + dx * k, y + dy * k); if (land(x + dx * k, y + dy * k) && S.road[q] !== 3) S.road[q] = 1; } };
  gate(49, 40, 1, 0); gate(31, 40, 1, 0); gate(40, 57, 0, 1); gate(56, 44, 1, 0); gate(40, 23, 0, 1); gate(15, 36, 1, 0, 6); gate(44, 15, 0, 1, 6); gate(64, 32, 1, 0, 6);
  // country roads
  for (let x = 3; x < 15; x++) S.road[at(x, 36)] = 1;
  for (let y = 36; y < 73; y++) if (S.road[at(10, y)] !== 3) S.road[at(10, y)] = 1; else S.road[at(10, y)] = 4;
  for (let x = 3; x < 20; x++) for (const y of [58, 63]) if (land(x, y)) S.road[at(x, y)] = S.road[at(x, y)] >= 3 ? 4 : 1;
  for (let x = 64; x < 71; x++) S.road[at(x, 32)] = 1;
  for (let y = 14; y < 33; y++) S.road[at(70, y)] = 1;
  // special buildings
  const sp = [['hall', 41, 37], ['temple', 37, 41], ['garden', 41, 41], ['garden', 42, 41], ['garden', 43, 41], ['garden', 41, 42], ['fountain', 42, 42], ['garden', 43, 42], ['garden', 42, 43], ['garden', 37, 37], ['garden', 38, 37], ['fountain', 38, 38], ['garden', 37, 39], ['garden', 39, 38],
    ['cistern', 45, 37], ['cistern', 33, 45], ['cistern', 45, 25], ['cistern', 53, 45], ['cistern', 25, 33], ['cistern', 57, 33], ['cistern', 37, 29], ['well', 41, 53], ['well', 21, 41], ['well', 33, 21], ['well', 49, 21], ['well', 61, 41], ['well', 29, 53],
    ['bazaar', 45, 45], ['bazaar', 33, 33], ['bazaar', 49, 33], ['bazaar', 29, 41], ['bazaar', 41, 25], ['temple', 49, 49], ['temple', 29, 29], ['temple', 53, 37], ['temple', 21, 37], ['theatre', 33, 37],
    ['granary', 53, 29], ['granary', 25, 45], ['ware', 53, 53], ['ware', 57, 49], ['ware', 49, 57], ['watch', 45, 41], ['watch', 33, 41], ['watch', 41, 49], ['watch', 41, 29], ['watch', 53, 41], ['watch', 25, 37], ['fire', 47, 47], ['fire', 31, 35], ['barracks', 25, 25], ['barracks', 57, 25], ['healer', 45, 33], ['bath', 37, 45], ['guild', 45, 49],
    ['silkw', 57, 37], ['spicew', 57, 41]];
  for (const [t, x, y] of sp) settle(S, t, x, y);
  for (const [x, y] of [[4, 56], [6, 56], [8, 56], [11, 56], [13, 56], [4, 59], [6, 59], [8, 59], [11, 59], [13, 59], [15, 59], [11, 61], [13, 61], [4, 61], [6, 61], [8, 61], [15, 56], [4, 64], [6, 64], [8, 64], [11, 64], [13, 64]]) if (canPlace(S, 'farm', x, y, 1).ok) put(S, 'farm', x, y);
  for (const [x, y] of [[11, 66], [8, 66], [6, 66]]) if (canPlace(S, 'grove', x, y, 1).ok) put(S, 'grove', x, y);
  for (const [x, y] of [[68, 14], [68, 16]]) settle(S, 'quarry', x, y);
  // the shore: a quay or wharf wherever a street meets the water
  let q = 0, seenShore = [];
  for (let k = -20; k <= 20 && q < 6; k += 1) for (let s = 104; s < 122; s++) {
    const x = (s + k) >> 1, y = s - x; if (seenShore.some(p => Math.hypot(p[0] - x, p[1] - y) < 5)) continue;
    const t = q % 3 === 1 ? 'fish' : 'quay'; if (canPlace(S, t, x, y, 1).ok && nearRoad(S, x, y, 2, 2) && Math.hypot(x - 40, y - 40) < 26) { put(S, t, x, y); seenShore.push([x, y]); q++; }
  }
  for (let s = 104, ok = 0; s < 122 && !ok; s++) for (let k = -16; k < 16 && !ok; k++) { const x = (s + k) >> 1, y = s - x; if (canPlace(S, 'toll', x, y, 1).ok) { put(S, 'toll', x, y); ok = 1; } }
  // fill the blocks
  for (let y = 12; y < 68; y++) for (let x = 12; x < 68; x++) {
    const i = at(x, y), r = dist(x, y); if (r > 24.3 || !land(x, y) || S.road[i] || S.wall[i] || S.own[i] >= 0) continue;
    const h = hash(x, y, 21), blk = hash(x >> 2, y >> 2, 5), harbor = r > 17.5 && x + y > 92;
    if (harbor) { const sh = (x - y) > -13 + hash(x >> 1, y >> 1, 8) * 9; if (sh) { S.flag[i] = SHADOW | (h < .6 ? RUBBLE : 0); continue; } if (h < .55) { S.flag[i] = RUBBLE; continue; } }
    else if (h < (r < 9 ? .04 : r < 17 ? .09 : .2)) { S.flag[i] = RUBBLE; continue; }
    let t = blk < .2 ? 'zc' : (blk > .8 && r > 9 || blk > .64 && r > 17) ? 'zi' : 'zr';
    
    const lv = t === 'zr' ? (r < 9 ? (h > .5 ? 4 : 3) : r < 17 ? (h > .55 ? 3 : 2) : h > .75 ? 2 : 1) : (r < 17 ? (h > .7 ? 2 : 1) : 1);
    put(S, t, x, y, lv, t === 'zr' ? Math.round(CAPR[lv] * (.5 + h * .3)) : 0);
  }
  S.day = 30 * (305 * 12 + 9); S.start = S.day; S.cash = 550000; S.conf = 34;
  Object.assign(S.stock, { food: 1000, timber: 380, stone: 640, ash: 90, salt: 60, oil: 80, rawsilk: 70, silk: 40, rawspice: 90, spice: 60 });
  S.pol.food = { m: 1, l: 800 }; S.pol.timber = { m: 1, l: 200 }; S.pol.rawsilk = { m: 1, l: 60 }; S.pol.rawspice = { m: 1, l: 60 }; S.pol.silk = { m: 2, l: 10 }; S.pol.spice = { m: 2, l: 10 };
  say(S, 'The dragon banner flies over the Hall of a Thousand Thrones. The walls stand. The harbor does not.');
  say(S, 'Paid to Prince Xanda Qo, as promised: 50,000 honors. The vault holds 550,000.');
  recompute(S); S.sum = tally(S); if (root.Q && root.Q.story && !S.court) root.Q.story.start(S); return S;
}
function settle(S, t, x, y) {
  const s = D[t].s || 1; let best = null;
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { let ok = 1; const X = x + i, Y = y + j, m = Math.abs(i) + Math.abs(j); if (best && m >= best[0]) continue;
    for (let b = 0; b < s && ok; b++) for (let a = 0; a < s && ok; a++) { if (!inside(X + a, Y + b)) { ok = 0; break; } const q = at(X + a, Y + b); if (S.ter[q] === SEA || S.wall[q] || S.road[q] || S.own[q] >= 0 || D[t].place === 'rock' && S.ter[q] !== ROCK) ok = 0; }
    if (ok && nearRoad(S, X, Y, s, 1)) best = [m, X, Y]; }
  if (best) put(S, t, best[1], best[2]);
}
const say = (S, t, k = '') => { S.log.unshift({ d: S.day, t, k }); if (S.log.length > 60) S.log.pop(); };

/* ---------- building rules ---------- */
function nearSea(S, x, y, s) { for (let j = -1; j <= s; j++) for (let i = -1; i <= s; i++) { if ((i === -1 || i === s) && (j === -1 || j === s)) continue; if (inside(x + i, y + j) && S.ter[at(x + i, y + j)] === SEA) return true; } return false; }
function nearRoad(S, x, y, s, r) { for (let j = -r; j < s + r; j++) for (let i = -r; i < s + r; i++) if (inside(x + i, y + j)) { const k = S.road[at(x + i, y + j)]; if (k && k !== 3) return true; } return false; }
function canPlace(S, t, x, y, freeCost) {
  const o = D[t], s = o.s || 1, no = why => ({ ok: false, why });
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    if (!inside(x + i, y + j)) return no('Off the map'); const q = at(x + i, y + j), R = S.road[q];
    if (S.ter[q] === SEA) return no('Open water');
    if (S.own[q] >= 0) { const e = S.b[S.own[q]]; if (!(e && D[e.t].zone && !o.tile && !(o.zone && e.t === t) && (e.lv === 0 || o.zone && e.lv === 0))) return no('Something stands here'); }
    if (S.flag[q] & SHADOW) return no('Shadow-burned ground: cleanse it first');
    if (S.flag[q] & RUBBLE) return no('Rubble: clear it first');
    if (o.tile) {
      if (t === 'road' && (R === 1 || R === 2 || R === 4)) return no('Already a street'); if (t === 'road2' && R === 2) return no('Already paved');
      if (t === 'canal') { if (R) return no(R === 3 ? 'Already a canal' : 'A street is here'); if (S.wall[q]) return no('A wall is here'); let k = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inside(x + a, y + b) && S.road[at(x + a, y + b)] >= 3) k = 1; if (!k && !freeCost) return no('Must join a canal'); }
      if (t === 'wall' && (R || S.wall[q])) return no('Occupied');
    } else {
      if (R) return no(R >= 3 ? 'A canal runs here' : 'A street runs here'); if (S.wall[q]) return no('A wall stands here');
      if (o.place === 'rock' && S.ter[q] !== ROCK) return no('Needs rock'); if (o.place === 'clay' && S.ter[q] !== CLAY) return no('Needs clay ground');
      if (o.place === 'salt' && S.ter[q] !== SALT) return no('Needs salt flats'); if (o.place === 'fert' && !fertile(S, x + i, y + j)) return no('Needs fertile or irrigated land');
    }
  }
  if (o.place === 'shore' && !nearSea(S, x, y, s)) return no('Must touch the sea');
  if (o.W && !nearRoad(S, x, y, s, 1)) return no('Must touch a street');
  if (o.near === 'canal') { let k = 0; for (let j = -1; j <= s; j++) for (let i = -1; i <= s; i++) if (inside(x + i, y + j) && S.road[at(x + i, y + j)] >= 3) k = 1; if (!k) return no('Must stand beside a canal'); }
  if (o.one && S.b.some(e => e && e.t === t)) return no('Only one can stand');
  return { ok: true };
}
function fertile(S, x, y) { if (S.ter[at(x, y)] === GREEN) return true; if (S.ter[at(x, y)] === RED) return false; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (inside(x + i, y + j) && S.road[at(x + i, y + j)] >= 3) return true; return false; }
function cost(S, t, n = 1) {
  const o = D[t]; let c = o.$ * n; const short = {}; let blocked = null; const docks = S.sum ? S.sum.dock : 0;
  for (const g in o.m || {}) { const need = o.m[g] * n, lack = Math.max(0, need - S.stock[g]); if (lack > 0) { short[g] = lack; c += lack * S.price[g] * 1.4; if (!docks) blocked = 'No ' + G[g].n.toLowerCase() + ' in store and no working quay to buy it through'; } }
  return { c: Math.round(c * (1 + (S.mod ? S.mod.cost : 0) / 100)), short, blocked };
}
function pay(S, t, n) { const o = D[t], k = cost(S, t, n); S.cash -= k.c; for (const g in o.m || {}) S.stock[g] = Math.max(0, S.stock[g] - o.m[g] * n); add(S.flow.out, 'Building', k.c); return k.c; }
const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
/* cells: [[x,y],...]; returns {n,c,why} and keeps an undo step */
function build(S, t, cells) {
  const ok = cells.filter(([x, y]) => canPlace(S, t, x, y).ok || (t === 'canal' && canPlace(S, t, x, y, 1).ok && cells.length > 1));
  if (!ok.length) return { n: 0, why: cells.length ? canPlace(S, t, cells[0][0], cells[0][1]).why : '' };
  let use = ok; const k = cost(S, t, ok.length); if (k.blocked) return { n: 0, why: k.blocked };
  if (S.mode !== 'sandbox' && k.c > S.cash) { const m = Math.floor(ok.length * Math.max(0, S.cash) / k.c); if (!m) return { n: 0, why: 'The vault cannot cover ' + k.c.toLocaleString('en-US') + ' honors' }; use = ok.slice(0, m); }
  const before = snap(S), done = []; 
  for (const [x, y] of use) { if (!canPlace(S, t, x, y).ok) continue; const q = at(x, y), o = D[t];
    if (o.tile) { if (S.own[q] >= 0) drop(S, S.own[q]); if (t === 'wall') S.wall[q] = 1; else if (t === 'canal') S.road[q] = 3; else S.road[q] = S.road[q] >= 3 ? 4 : t === 'road2' ? 2 : 1; }
    else { for (let j = 0; j < (o.s || 1); j++) for (let i = 0; i < (o.s || 1); i++) { const e = S.own[at(x + i, y + j)]; if (e >= 0) drop(S, e); } put(S, t, x, y); }
    done.push([x, y]); }
  if (!done.length) return { n: 0, why: 'Must join a canal' };
  const c = pay(S, t, done.length); S.undo = before; S.dirty = 1; recompute(S); return { n: done.length, c };
}
const snap = S => ({ cash: S.cash, stock: { ...S.stock }, flag: S.flag.slice(), road: S.road.slice(), wall: S.wall.slice(), own: S.own.slice(), b: S.b.map(o => o && { ...o }), free: S.free.slice(), out: S.flow.out.Building || 0, day: S.day });
function undo(S) { const u = S.undo; if (!u) return false; if (S.day - u.day > 20) { S.undo = null; return false; } S.cash += (S.flow.out.Building || 0) - u.out; for (const g of GK) if (u.stock[g] > S.stock[g]) S.stock[g] = u.stock[g]; S.flow.out.Building = u.out; S.flag = u.flag; S.road = u.road; S.wall = u.wall; S.own = u.own; S.b = u.b; S.free = u.free; S.undo = null; S.dirty = 1; recompute(S); return true; }
function clearCost(S, cells) { let c = 0, n = 0; const done = {}; for (const [x, y] of cells) { if (!inside(x, y)) continue; const q = at(x, y); if (S.flag[q] & SHADOW) { c += 1100; n++; } else if (S.flag[q]) { c += 140; n++; } else if (S.own[q] >= 0) { if (!done[S.own[q]]) { done[S.own[q]] = 1; c += 60; n++; } } else if (S.road[q] && !S.line.some(p => p[0] === x && p[1] === y && S.road[q] === 3) || S.wall[q]) { c += 15; n++; } } return { c, n }; }
function raze(S, cells, only) {
  if (only) cells = cells.filter(([x, y]) => inside(x, y) && S.flag[at(x, y)]);
  const k = clearCost(S, cells); if (!k.n) return { n: 0, why: only ? 'Nothing here to clear' : 'Nothing here to pull down' }; if (S.mode !== 'sandbox' && k.c > S.cash) return { n: 0, why: 'Clearing this costs ' + k.c.toLocaleString('en-US') + ' honors' };
  const u = snap(S); let sh = 0, sto = 0;
  for (const [x, y] of cells) { if (!inside(x, y)) continue; const q = at(x, y); if (S.flag[q]) { if (S.flag[q] & SHADOW) sh++; if (S.flag[q] & RUBBLE) sto += .8; S.flag[q] = 0; } else if (S.own[q] >= 0) drop(S, S.own[q]); else if (S.road[q] === 4) S.road[q] = 3; else if (S.road[q] && !(S.road[q] === 3 && S.line.some(p => p[0] === x && p[1] === y))) S.road[q] = 0; else if (S.wall[q]) S.wall[q] = 0; }
  S.cash -= k.c; add(S.flow.out, 'Building', k.c); S.stock.stone += sto; S.undo = u; S.dirty = 1; recompute(S);
  if (sh && !S.flag.some(f => f & SHADOW) && !S.seen.clean) { S.seen.clean = 1; S.conf = Math.min(100, S.conf + 10); say(S, 'Vaelros walks the harbor at dawn and finds nothing left to burn. The last of the shadow is gone.', 'good'); }
  return { n: k.n, c: k.c, stone: sto };
}

/* ---------- networks, services, land value ---------- */
function recompute(S) {
  S.dirty = 0; const M = N * N; const cov = S.cov = {}; for (const k of SK) cov[k] = new Float32Array(M);
  const val = S.val = new Float32Array(M), pol = S.smoke = new Float32Array(M);
  const comp = new Int32Array(M).fill(-1), dst = new Int32Array(M).fill(1e6); let nc = 0; const isR = q => S.road[q] && S.road[q] !== 3;
  for (let q = 0; q < M; q++) if (isR(q) && comp[q] < 0) { const st = [q]; comp[q] = nc; while (st.length) { const a = st.pop(), x = a % N, y = a / N | 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (!inside(x + i, y + j)) continue; const e = at(x + i, y + j); if (isR(e) && comp[e] < 0) { comp[e] = nc; st.push(e); } } } nc++; }
  const cap = new Float64Array(nc); let front = [];
  const near = (o, r, f) => { for (let j = -r; j < o.s + r; j++) for (let i = -r; i < o.s + r; i++) if (inside(o.x + i, o.y + j)) { const e = at(o.x + i, o.y + j); if (isR(e)) f(e); } };
  const sf = S.staff === undefined ? 1 : S.staff;
  for (const o of S.b) if (o) { o.acc = 0; near(o, D[o.t].zone ? 2 : 2, () => { o.acc = 1; }); const w = D[o.t].W; if (w) { let c = -1; near(o, 1, e => { c = comp[e]; if (dst[e] > 0) { dst[e] = 0; front.push(e); } }); if (c >= 0) cap[c] += w * (.5 + .5 * sf); } }
  for (let h = 0; h < front.length; h++) { const a = front[h], x = a % N, y = a / N | 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (!inside(x + i, y + j)) continue; const e = at(x + i, y + j); if (isR(e) && dst[e] > dst[a] + 1) { dst[e] = dst[a] + 1; front.push(e); } } }
  const need = []; let wd = 0, ws = 0;
  for (const o of S.b) if (o) { const d = D[o.t]; const w = o.t === 'zr' ? CAPR[Math.max(1, o.lv)] / 60 : d.zone ? 1 + o.lv : d.w || 0; o.wat = w ? 0 : 1; if (!w) continue; let bd = 1e6, bc = -1; near(o, 2, e => { if (dst[e] < bd) { bd = dst[e]; bc = comp[e]; } }); if (d.place === 'fert') { o.wat = 1; continue; } wd += w; if (bc >= 0) need.push([bd, w, bc, o]); }
  let supply = 0; for (const c of cap) supply += c; need.sort((a, b) => a[0] - b[0]);
  for (const [, w, c, o] of need) { if (cap[c] >= w) { cap[c] -= w; o.wat = 1; ws += w; } else { o.wat = cap[c] / w; ws += cap[c]; cap[c] = 0; } }
  S.water = { need: wd, got: ws, cap: supply };
  const fnd = S.fund / 100;
  const spread = (arr, o, r, v, mode) => { const cx = o.x + o.s / 2 - .5, cy = o.y + o.s / 2 - .5, R = Math.ceil(r + 1); for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(N - 1, cy + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(N - 1, cx + R); i++) { const d = Math.hypot(i - cx, j - cy); if (d > r + .5) continue; const q = at(i, j), a = v * (mode ? (d < r * .6 ? 1 : 1 - (d - r * .6) / (r * .4 + .5) * .75) : 1 - d / (r + 1)); arr[q] = mode ? Math.min(1, arr[q] + a) : arr[q] + a; } };
  for (const o of S.b) if (o) { const d = D[o.t]; if (!d.zone && !o.acc && !d.val) continue; const on = (o.acc || !d.jobs ? 1 : 0) * Math.min(1, .3 + .7 * o.wat);
    if (d.svc) spread(cov[d.svc], o, d.r, (d.k || 1) * on * fnd * (.4 + .6 * sf), 1);
    if (d.val) spread(val, o, d.vr, d.val * (d.jobs || d.w ? Math.max(.3, on) : 1)); if (d.pol && (!d.zone || o.lv)) spread(pol, o, d.zone ? 3 : 5, d.zone ? d.pol * o.lv * .6 : d.pol); if (o.t === 'zc' && o.lv) spread(val, o, 3, o.lv * .8); }
  const f = {}; for (let q = 0; q < M; q++) { const x = q % N, y = q / N | 0; if (S.flag[q] & SHADOW) spread(pol, f.x = { x, y, s: 1 }, 3, 1.6); else if (S.flag[q]) spread(pol, { x, y, s: 1 }, 2, .7); if (S.road[q] === 2) spread(val, { x, y, s: 1 }, 2, 1.1); if (S.road[q] >= 3) spread(val, { x, y, s: 1 }, 2, .8); }
  for (let q = 0; q < M; q++) { val[q] = clamp(12 + val[q] + cov.temple[q] * 6 + cov.market[q] * 5 + cov.learn[q] * 9 + cov.fun[q] * 7 + cov.health[q] * 5 + cov.watch[q] * 5 - pol[q] * 1.7, 0, 100); }
  S.netAt = { comp, dst };
}
function tally(S) {
  const z = { pop: 0, room: 0, jobs: 0, jc: 0, ji: 0, state: 0, dock: 0, cap: 500, foodcap: 1500, up: 0, beds: 400, toll: 0, light: 0, yards: 0, guild: 0, bets: 0, wealth: 0, hv: [0, 0, 0, 0, 0], shadow: 0, rubble: 0, walls: 0, roads: 0, cov: {}, n: {}, dry: 0 };
  for (const k of SK) z.cov[k] = 0;
  for (const o of S.b) if (o) { const d = D[o.t]; z.n[o.t] = (z.n[o.t] || 0) + 1; if (o.t === 'zr') { z.pop += o.pop; z.room += CAPR[o.lv]; z.wealth += o.pop * WEALTH[o.lv]; z.hv[o.lv]++; const q = at(o.x, o.y); for (const k of SK) z.cov[k] += S.cov[k][q] * o.pop; if (o.wat < .6 && o.lv) z.dry++; continue; }
    if (o.t === 'zc') { z.jc += JOBC[o.lv]; continue; } if (o.t === 'zi') { z.ji += JOBI[o.lv]; continue; }
    z.up += d.up || 0; if (!o.acc) continue; z.state += d.jobs || 0; const e = S.staff === undefined ? 1 : S.staff; z.dock += (d.dock || 0) * (.3 + .7 * e); z.cap += d.cap || 0; z.foodcap += d.foodcap || 0; z.beds += d.beds || 0; z.toll += d.toll || 0; z.light += d.light || 0; z.guild += d.guild || 0; z.bets += d.bets || 0; if (d.ship) z.yards++; }
  for (const k of SK) z.cov[k] = z.pop ? z.cov[k] / z.pop : 0;
  for (let q = 0; q < N * N; q++) { if (S.flag[q] & SHADOW) z.shadow++; else if (S.flag[q]) z.rubble++; if (S.wall[q]) z.walls++; if (S.road[q]) z.roads++; }
  z.jobs = z.jc + z.ji + z.state; z.work = z.pop * .42; z.staff = z.jobs ? Math.min(1, z.work / z.jobs) : 1; z.idle = z.work ? Math.max(0, 1 - z.jobs / z.work) : 0; return z;
}

/* ---------- one day ---------- */
const NOMOD = { order: 0, health: 0, conf: 0, tax: 0, toll: 0, food: 0, cost: 0, growth: 0, haggle: 0, guild: 0, soldier: 0, eat: 0 };
function tick(S, rnd = Math.random) {
  if (S.over) return; S.day++; const z = S.sum = tally(S); S.staff = z.staff; if (S.dirty || S.day % 6 === 0) recompute(S);
  const X = S.mod || NOMOD, F = S.flow, T = 1 / 30, inc = (k, v) => { S.cash += v * T; add(F.inc, k, v * T); }, out = (k, v) => { S.cash -= v * T; add(F.out, k, v * T); };
  // work
  const wages = S.wage / 100, fnd = S.fund / 100, drive = z.staff * (.75 + .25 * wages) * clamp(.6 + S.order / 150, .6, 1.15);
  for (const o of S.b) if (o) { const d = D[o.t]; if (!d.out && !d.ship) continue; let e = o.acc ? drive * Math.min(1, .2 + .8 * o.wat) : 0; if (S.sea && (d.ship || d.dock)) e = 0;
    for (const g in d.in || {}) e = Math.min(e, S.stock[g] / (d.in[g] * T)); o.eff = e;
    for (const g in d.in || {}) { S.stock[g] -= d.in[g] * T * e; add(F.used, g, d.in[g] * T * e); }
    for (const g in d.out || {}) { const cap = g === 'food' ? z.foodcap : z.cap, v = d.out[g] * T * e * (d.place === 'fert' ? Math.max(.2, 1 + X.food / 100) : 1), a = Math.max(0, Math.min(v, cap - S.stock[g])); S.stock[g] += a; add(F.made, g, a); }
    if (d.ship && S.galleys < z.yards * 6 + 6) S.galleys += d.ship * T * e; }
  // eating: a tenth of a load feeds ten people for a moon
  const eat = z.pop / 1000 * 10.5 * (S.laws.dole ? 1.12 : 1) * (1 + X.eat / 100) * T, had = Math.min(eat, S.stock.food); S.stock.food -= had; add(F.used, 'food', had); S.hunger += ((eat ? 1 - had / eat : 0) - S.hunger) * .12; if (S.hunger < .002) S.hunger = 0;
  const lux = z.wealth / 1000 * T; for (const [g, k] of [['salt', .35], ['oil', .5]]) { const u = Math.min(S.stock[g], lux * k); S.stock[g] -= u; add(F.used, g, u); inc('City sales', u / T * G[g].p * .9); }
  // docks
  const blocked = S.sea > S.day, gall = Math.min(1, S.galleys / 14); let room = blocked ? 0 : z.dock * T;
  for (const pass of [1, 2]) for (const g of GK) { const p = S.pol[g]; if (p.m !== pass || room <= 0) continue; const isF = g === 'food', cap = isF ? z.foodcap : z.cap;
    if (pass === 1 && G[g].imp && S.stock[g] < Math.min(p.l, cap)) { const v = Math.min(room, Math.min(p.l, cap) - S.stock[g], z.dock * T * .5); if (S.cash < -20000 && S.mode !== 'sandbox' && !isF) continue; room -= v; S.stock[g] += v; add(F.bought, g, v); const c = v * S.price[g] * (1.06 - X.haggle / 100); S.cash -= c; add(F.out, 'Imports', c); S.price[g] += v * G[g].p * .00004; }
    if (pass === 2 && G[g].exp && S.stock[g] > p.l) { const v = Math.min(room, S.stock[g] - p.l, z.dock * T * .5); room -= v; S.stock[g] -= v; add(F.sold, g, v); const c = v * S.price[g] * (.94 + X.haggle / 100); S.cash += c; add(F.inc, 'Exports', c); S.price[g] -= v * G[g].p * (.0009); } }
  S.dockuse = z.dock ? 1 - room / (z.dock * T) : 0;
  // passing trade
  const gf = (S.fac.thirteen + S.fac.tour + S.fac.spicers) / 300, reach = z.toll ? .55 + .15 * Math.min(3, z.toll) : .2;
  const ships = blocked ? 0 : 860000 * (S.conf / 100) * Math.exp(-.105 * (S.tax.toll - 2)) * (.7 + .3 * gall) * (z.light ? 1.15 : 1) * (S.laws.quarantine ? .92 : 1) * Math.min(1, .25 + z.dock / 2600); S.traffic = ships;
  const tx = 1 + X.tax / 100, gl = (S.laws.guilds ? .85 : 1) * tx, buzz = (S.laws.curfew ? .88 : 1) * z.staff;
  inc('Jade Gates tolls', ships * S.tax.toll / 100 * reach * (1 + X.toll / 100));
  const trade = (z.pop * 1.1 + z.jc * 7) * (.3 + S.conf / 100) * (.5 + gf) * Math.min(1, .3 + z.dock / 1800) * buzz * Math.exp(-.03 * (S.tax.general - 5)); inc('General trade tax', trade * S.tax.general / 100 * gl);
  const fine = (z.wealth * .42 + ships * .06) * (.4 + gf) * buzz * Math.exp(-.022 * (S.tax.luxury - 15)); inc('Luxury trade tax', fine * S.tax.luxury / 100 * gl); S.trade = trade; S.fine = fine;
  inc('Workshop tax', (z.jc * 9 * buzz + z.ji * 7.5) * z.staff * S.tax.craft / 100 * tx); inc('Head tax', z.wealth / 100 * S.tax.head * (1 - S.hunger) * tx);
  if (z.bets) inc('Arena betting', z.bets * Math.min(1, z.pop / 90000)); if (S.laws.betting) inc('Betting licenses', z.pop * .022);
  // spending
  const tw = S.terms === 'free' ? 1.25 : S.terms === 'hard' ? .8 : 1; out('Upkeep and wages', z.up * 2 * fnd * (.45 + .55 * wages * tw)); out('Garrison', S.garrison * 9 * (1 + X.soldier / 100) * (S.garrison > z.beds ? 1.12 : 1)); out('Galleys', S.galleys * 190); out('Walls and streets', z.walls * 4 + z.roads * 2);
  if (S.loan > 0) out('Iron Bank interest', S.loan * .012); if (S.laws.land) out('Land grants', 1500);
  // people
  const c = z.cov, poll = 0; const short = clamp(S.garrison / (400 + z.pop * .009), 0, 1.3);
  const oT = clamp(28 + X.order + c.watch * 16 + c.temple * 8 + c.fun * 9 + c.market * 6 + short * 14 + (S.fac.free - 50) * .16 + (S.fac.pure - 50) * .05 - z.idle * 55 - S.hunger * 70 - (S.tax.head - 5) * 1.6 + (wages - 1) * 22 + (S.laws.dole ? 5 : 0) + (S.laws.curfew ? 5 : 0) - (S.laws.gates ? 4 : 0) - (S.laws.betting ? 2 : 0) + (S.laws.shade ? 3 : 0) - (S.terms === 'hard' ? 6 : 0) - Math.min(8, z.shadow * .06), 0, 100);
  S.order += (oT - S.order) * .03; const wr = S.water.need ? S.water.got / S.water.need : 1;
  S.health += (clamp(22 + X.health + c.health * 40 + wr * 26 + (S.laws.quarantine ? 5 : 0) - S.hunger * 50 - Math.min(10, z.shadow * .07), 0, 100) - S.health) * .03;
  const cT = clamp(22 + X.conf + gf * 34 + S.order * .16 + gall * 14 + Math.min(12, z.dock / 260) - Math.min(16, z.shadow * .12) - Math.max(0, S.tax.toll - 5) * 1.5 - (blocked ? 30 : 0), 5, 100); S.conf += (cT - S.conf) * .014;
  const pull = clamp(.32 + X.growth / 100 + S.order / 170 + S.health / 420 + (S.laws.gates ? .08 : 0) - S.hunger * .9 - z.idle * .5 - Math.max(0, S.tax.head - 6) * .02 + (S.mode === 'rebuild' ? 0 : .12), 0, 1); S.pull = pull;
  const cl = (v) => clamp(v, -1, 1); const seed = S.mode === 'rebuild' ? 200 : 900;
  S.dem = { r: cl((z.jobs * 1.08 + seed - z.work) / (z.work * .22 + 500) + (pull - .6) * 1.4), c: cl((z.pop * .14 + 100 - z.jc) / (z.pop * .035 + 120) - (S.tax.craft - 7) * .05), i: cl((z.pop * .2 + 140 - z.ji) / (z.pop * .05 + 120) - (S.tax.craft - 7) * .06) };
  grow(S, z, rnd, pull); if (rnd() < .5) fires(S, z, rnd);
  if (S.day % 30 === 0) moon(S, rnd); if (root.Q.story) root.Q.story.day(S, rnd);
}
function wants(S, o) { // what this home still lacks for the next step up
  const q = at(o.x, o.y), v = S.val[q], c = S.cov, L = []; const n = o.lv + 1; if (n > 4) return L; if (!o.acc) L.push('a street within two tiles');
  if (n >= 2) { if (o.wat < .7) L.push('water'); if (c.market[q] < .3) L.push('a covered market'); if (v < 20) L.push('better land (' + Math.round(v) + ' of 20)'); }
  if (n >= 3) { if (c.temple[q] < .3) L.push('a temple'); if (c.watch[q] < .25) L.push('a watch house'); if (v < 33) L.push('better land (' + Math.round(v) + ' of 33)'); }
  if (n >= 4) { if (c.health[q] < .35) L.push('healing or baths'); if (c.fun[q] < .25 && c.learn[q] < .25) L.push('a school or theatre'); if (v < 50) L.push('better land (' + Math.round(v) + ' of 50)'); }
  return L.filter((a, i) => !(a.startsWith('better') && L.slice(i + 1).some(b => b.startsWith('better')))); }
function grow(S, z, rnd, pull) {
  const d = S.dem;
  for (const o of S.b) { if (!o || !D[o.t].zone) continue; const q = at(o.x, o.y), v = S.val[q];
    if (o.t === 'zr') { const cap = CAPR[o.lv] * (o.wat < .5 && o.lv > 1 ? .6 : 1) * clamp(pull + (d.r > 0 ? .08 : -.04), 0, 1); o.pop += (cap - o.pop) * (cap > o.pop ? .035 : .05); if (o.pop < .5) o.pop = 0; o.pop = Math.max(0, o.pop);
      const L = o.lv < 4 ? wants(S, o) : ['x']; if (!L.length && d.r > -.05 && (o.lv === 0 || o.pop > CAPR[o.lv] * .62) && rnd() < (o.lv ? .012 : .07) * (1 + Math.max(0, d.r))) o.lv++;
      else if (o.lv > 1 && rnd() < .006) { const u = o.lv; o.lv--; const m = wants(S, o); if (m.length < 2 && !(m[0] || '').startsWith('water')) o.lv = u; } }
    else { const k = o.t === 'zc' ? d.c : d.i, lim = o.t === 'zc' ? [0, 0, 20, 34] : [0, 0, 0, 0]; const good = o.acc && (o.lv < 1 || o.wat > .6) && v >= lim[Math.min(3, o.lv + 1)] && z.staff > .8; if (o.lv < 3 && good && k > .08 && rnd() < (o.lv ? .012 : .06) * k * 1.6) { o.lv++; } else if (o.lv > 0 && (k < -.35 || z.staff < .7) && rnd() < .006) o.lv--; } }
}
function fires(S, z, rnd) {
  let any = 0;
  for (let k = 0; k < S.b.length; k++) { const o = S.b[k]; if (!o) continue; const q = at(o.x, o.y), fc = S.cov.fire[q];
    if (o.burn > 0) { any++; o.burn += .09 - fc * .19; if (o.burn <= 0) { o.burn = 0; say(S, 'The fire at the ' + nameOf(o).toLowerCase() + ' is out.'); } else if (o.burn > 1) { const n = nameOf(o).toLowerCase(); drop(S, k, 1); say(S, 'Fire took the ' + n + '. Only rubble is left.', 'bad'); } else if (rnd() < .06 * (1 - fc)) { const x = o.x + Math.floor(rnd() * 3) - 1, y = o.y + Math.floor(rnd() * 3) - 1; if (inside(x, y)) { const e = S.b[S.own[at(x, y)]]; if (e && !e.burn && (!D[e.t].zone || e.lv)) e.burn = .15; } } }
    else if ((!D[o.t].zone || o.lv) && !['garden', 'fountain', 'statue', 'farm', 'well', 'cistern', 'hall', 'memorial', 'works'].includes(o.t) && rnd() < 1.1e-5 * (1 + (o.t === 'zi' ? 1.5 : 0)) * (1.25 - fc)) { o.burn = .2; S.alarm = { x: o.x, y: o.y, t: 'fire' }; say(S, 'Fire at the ' + nameOf(o).toLowerCase() + '!', 'bad'); } }
  S.burning = any;
}
const nameOf = o => o.t === 'zr' ? HOME[o.lv] : o.t === 'zc' ? ['Empty bazaar plot', 'Market stalls', 'Shops', 'Counting-houses'][o.lv] : o.t === 'zi' ? ['Empty workshop plot', 'Craft yards', 'Workshops', 'Great workshops'][o.lv] : D[o.t].n;

/* ---------- each moon ---------- */
function moon(S, rnd) {
  const z = S.sum, F = S.flow, tot = o => Object.values(o).reduce((a, b) => a + b, 0);
  const gross = tot(F.inc) - (F.inc.Exports || 0) - (F.inc['One-off'] || 0); const share = Math.round(Math.max(0, gross) * .18); S.cash -= share; add(F.out, "Emperor's share", share);
  const I = tot(F.inc), O = tot(F.out); S.hist.push({ d: S.day, net: I - (F.inc['One-off'] || 0) - O + (F.out.Building || 0) + (F.out['One-off'] || 0), inc: I, out: O, cash: S.cash, pop: z.pop, order: S.order, conf: S.conf }); if (S.hist.length > 120) S.hist.shift(); S.last = F; S.flow = flow0();
  for (const g of GK) { const b = G[g].p; S.price[g] = clamp(S.price[g] + (b - S.price[g]) * .22 + b * (rnd() - .5) * .09, b * .45, b * 2.2); }
  const f = S.fac, to = (k, v) => { f[k] = clamp(f[k] + clamp(v - f[k], -3, 3) * .5, 0, 100); }; const gu = (S.mod || NOMOD).guild + Math.min(3, z.guild) * 6 + (S.laws.guilds ? 14 : 0) - (S.tax.general - 5) * 2 - Math.max(0, S.tax.toll - 4) * 2;
  to('thirteen', 48 + gu + z.dock / 400 - (S.tax.craft - 7) * 1.5); to('tour', 50 + gu + Math.min(10, S.galleys * .6)); to('spicers', 48 + gu - (S.tax.luxury - 15) * 1.2 + (z.n.spicew || 0) * 4);
  to('pure', 34 + z.cov.fun * 12 + Math.min(16, z.hv[4] * .25) - (S.tax.head - 5) * 2 - (S.laws.shade ? 12 : 0) + (S.terms === 'hard' ? 5 : 0) - (S.terms === 'free' ? 8 : 0));
  to('free', 46 + z.cov.learn * 14 + z.cov.health * 6 + (S.terms === 'free' ? 20 : S.terms === 'hard' ? -22 : 0) + (S.laws.dole ? 8 : 0) + (S.wage - 100) * .5 - S.hunger * 60 - z.idle * 30);
  to('emp', 52 + Math.min(16, share / 1000) + (S.laws.land ? 8 : 0) + (S.order - 50) * .2 - (S.loan > 100000 ? 6 : 0) - Math.max(0, S.tax.toll - 6) * 1.5 - (S.cash < 0 ? 12 : 0));
  if (S.order < 32 && rnd() < .5) { const h = S.b.filter(o => o && (o.t === 'zc' || o.t === 'zr') && o.lv > 1); for (let k = 0; k < 4 && h.length; k++) h[Math.floor(rnd() * h.length)].burn = .25; say(S, 'Riot. The crowd burned what it could reach.', 'bad'); S.order += 5; }
  if (S.health < 38 && rnd() < .4) { let d = 0; for (const o of S.b) if (o && o.t === 'zr') { const k = o.pop * .05; o.pop -= k; d += k; } S.deaths += d; say(S, 'Fever in the lower city. ' + Math.round(d).toLocaleString('en-US') + ' dead.', 'bad'); S.health += 6; }
  if (S.hunger > .15) say(S, 'The bread lines are long and the granaries are short.', 'bad');
  if (S.cash < 0 && S.mode !== 'sandbox') { S.broke++; say(S, 'The vault is empty and wages are owed.', 'bad'); if (S.broke >= 4) { S.over = 1; say(S, 'The Emperor has recalled you. Another man will govern Qarth.', 'bad'); } } else S.broke = 0;
  if (S.quest) { const q = S.quest; if (S.day >= q.by) { say(S, 'The Emperor waited for ' + q.n + ' loads of ' + G[q.g].n.toLowerCase() + '. They did not come.', 'bad'); f.emp = Math.max(0, f.emp - 8); S.quest = null; } }
  for (const g of GOALS) if (!S.done[g.id] && g.f(S, z) >= 1) { S.done[g.id] = S.day; S.cash += g.r; add(S.flow.inc, 'One-off', g.r); f.emp = Math.min(100, f.emp + 5); say(S, 'Charter met: ' + g.n + '. The Emperor sends ' + g.r.toLocaleString('en-US') + ' honors.', 'good'); S.news = g; }
  if (root.Q.story) root.Q.story.moon(S, rnd);
}
const GOALS = [
  { id: 'fourth', n: 'The fourth cup', d: 'Find whoever drank from it, and end it', r: 48000, only: 'rebuild', f: S => S.st && S.st.fl.fourthdead ? 1 : S.st && S.st.fl.hunt ? Math.min(.9, S.st.clue / 7) : 0 },
  { id: 'food', n: 'Fill the granaries', d: 'Hold four moons of food', r: 12000, f: (S, z) => z.pop > 15000 ? S.stock.food / (z.pop / 1000 * 42) : 0 },
  { id: 'shadow', n: 'Cleanse the harbor', d: 'Clear every shadow-burned tile', r: 24000, only: 'rebuild', f: (S, z) => S.mode !== 'rebuild' ? 0 : z.shadow ? Math.max(0, 1 - z.shadow / 150) * .99 : 1 },
  { id: 'dock', n: 'Reopen the port', d: 'Ship 4,000 loads a moon', r: 18000, f: (S, z) => z.dock / 4000 },
  { id: 'rubble', n: 'Clear the wreckage', d: 'No rubble left in the city', r: 9000, only: 'rebuild', f: (S, z) => S.mode !== 'rebuild' ? 0 : z.rubble ? Math.max(0, 1 - z.rubble / 260) * .99 : 1 },
  { id: 'order', n: 'Quiet streets', d: 'Bring order to 70', r: 15000, f: S => S.order / 70 },
  { id: 'income', n: 'Pay your own way', d: 'Clear 30,000 honors in a moon, before grants and building', r: 15000, f: S => { const h = S.hist[S.hist.length - 1]; return h ? h.net / 30000 : 0; } },
  { id: 'pop1', n: 'A city again', d: 'House 150,000 people', r: 24000, f: (S, z) => z.pop / 150000 },
  { id: 'fleet', n: 'Hold the Jade Gates', d: 'Keep 14 patrol galleys', r: 21000, f: S => S.galleys / 14 },
  { id: 'lux', n: 'Silk, spice, glass and porcelain', d: 'Run all four luxury trades', r: 24000, f: S => ['silk', 'spice', 'glass', 'porcelain'].filter(k => S.last && S.last.made[k] > 1).length / 4 },
  { id: 'towers', n: 'The city of towers', d: 'Raise 150 blocks of towers', r: 36000, f: (S, z) => z.hv[4] / 150 },
  { id: 'gate', n: "Raise the Dragon's Gate", d: 'Build the triumphal arch', r: 18000, f: (S, z) => z.n.memorial ? 1 : 0 },
  { id: 'pop2', n: 'The Greatest City That Ever Was or Will Be', d: 'House 300,000 people', r: 90000, f: (S, z) => z.pop / 300000 },
];
const RANKS = [[0, 'Encampment'], [5000, 'Harbor town'], [25000, 'Broken city'], [80000, 'Wounded city'], [115000, 'Trading city'], [150000, 'Great port'], [210000, 'Queen of the Jade Sea'], [300000, 'The Greatest City That Ever Was or Will Be']];
const rank = S => { let r = RANKS[0][1]; for (const [n, t] of RANKS) if (S.sum.pop >= n) r = t; return r; };

const gold = (S, v) => { S.cash += v; add(v > 0 ? S.flow.inc : S.flow.out, 'One-off', Math.abs(v)); };
const fac = (S, k, v) => { S.fac[k] = clamp(S.fac[k] + v, 0, 100); };
function deliver(S) { const q = S.quest; if (!q || S.stock[q.g] < q.n) return false; S.stock[q.g] -= q.n; gold(S, q.r); fac(S, 'emp', 10); say(S, 'Delivered to the quartermasters: ' + q.n + ' loads of ' + G[q.g].n.toLowerCase() + ' for ' + q.r.toLocaleString('en-US') + ' honors.', 'good'); S.quest = null; return true; }

/* ---------- saving ---------- */
function rle(a) { let o = '', p = a[0], n = 0; for (const v of a) { if (v === p) n++; else { o += p + (n > 1 ? 'x' + n : '') + ','; p = v; n = 1; } } return o + p + (n > 1 ? 'x' + n : ''); }
function unrle(s, a) { let i = 0; for (const p of s.split(',')) { const [v, n] = p.split('x'); for (let k = 0; k < (+n || 1) && i < a.length; k++) a[i++] = +v; } return a; }
const KEEP = ['v', 'mode', 'day', 'start', 'cash', 'loan', 'stock', 'price', 'pol', 'tax', 'fund', 'wage', 'garrison', 'laws', 'terms', 'fac', 'order', 'health', 'conf', 'galleys', 'hunger', 'log', 'hist', 'done', 'quest', 'seen', 'pend', 'broke', 'over', 'name', 'eventAt', 'flow', 'last', 'deaths', 'sea', 'drought', 'staff', 'qg', 'qn', 'qfor', 'court', 'seat', 'me', 'st', 'queue', 'mods', 'past'];
function save(S) { const o = {}; for (const k of KEEP) o[k] = S[k]; for (const k of ['flag', 'road', 'wall']) o[k] = rle(S[k]); o.b = S.b.filter(Boolean).map(e => [e.t, e.x, e.y, e.lv, Math.round(e.pop), Math.round(e.burn * 100) / 100]); return JSON.stringify(o); }
function load(txt) {
  const o = JSON.parse(txt); if (!o || o.v !== 1 || !Array.isArray(o.b)) throw new Error('Not a Qarth save'); const S = blank(o.mode === 'new' || o.mode === 'sandbox' ? o.mode : 'rebuild'); terrain(S);
  const like = (d, v) => { if (typeof d === 'number') return Number.isFinite(+v) ? +v : d; if (d && typeof d === 'object' && !Array.isArray(d) && v && typeof v === 'object') { const r = { ...d }; for (const k in d) if (k in v) r[k] = like(d[k], v[k]); return r; } return v === undefined || v === null && typeof d === 'string' ? d : v; };
  for (const k of KEEP) if (k in o) S[k] = ['stock', 'price', 'pol', 'tax', 'fac', 'cash', 'loan', 'day', 'order', 'health', 'conf', 'galleys', 'garrison', 'fund', 'wage'].includes(k) ? like(S[k], o[k]) : o[k];
  if (!TERMS[S.terms]) S.terms = 'std'; if (!Array.isArray(S.log)) S.log = []; if (!Array.isArray(S.hist)) S.hist = []; if (S.quest && !G[S.quest.g]) S.quest = null; if (!S.flow || !S.flow.inc) S.flow = flow0();
  for (const k of ['flag', 'road', 'wall']) unrle(String(o[k]), S[k]);
  for (const [t, x, y, lv, pop, burn] of o.b) { if (!Object.prototype.hasOwnProperty.call(D, t) || D[t].tile) continue; const s = D[t].s || 1; if (!(x >= 0 && y >= 0 && x + s <= N && y + s <= N) || x % 1 || y % 1) continue; const e = put(S, t, x, y, clamp(lv | 0, 0, t === 'zr' ? 4 : 3), clamp(+pop || 0, 0, 600)); e.burn = +burn || 0; }
  recompute(S); S.sum = tally(S); if (root.Q && root.Q.story && !S.court) root.Q.story.start(S); return S;
}
root.Q = { N, SAND, GREEN, ROCK, SEA, RED, CLAY, SALT, RUBBLE, SHADOW, G, GK, SVC, SK, D, CATS, CAPR, JOBC, JOBI, HOME, LAWS, TERMS, FAC, GOALS, MOONS, at, inside, hash, clamp, newGame, canPlace, cost, build, undo, raze, clearCost, recompute, tally, tick, wants, nameOf, deliver, dropAt: (S, x, y) => { const k = S.own[at(x, y)]; if (k >= 0) drop(S, k); }, save, load, rank, fertile, say };
})(typeof window === 'undefined' ? globalThis : window);
