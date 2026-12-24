// The Pong League's clubs, one for every state of the Republic: each side's name, nickname, colours, crest and motto,
// drawn from its home city's story, and the home ground it plays in, with the architecture that city builds in.
// Nieuw Oranje keeps its Royal Orange and Sovereign Gold Kings at the Kings Bend Ground. Nothing here is saved: it is
// read from the state's name whenever it is needed, so the save stays exactly the size it was.

export const STYLES = {
  royal: { name: 'Royal stone', note: 'a pale stone drum with a colonnade, a monumental portico and gold-tipped floodlight masts' },
  gabled: { name: 'Dutch brick', note: 'red brick with white stone bands and stepped gables over every stand, like the houses of the old towns' },
  port: { name: 'Harbour sheds', note: 'corrugated iron sheds on a riveted steel frame, with harbour cranes standing over the corners' },
  brick: { name: 'Mill brick', note: 'dark brick walls with tall arched windows, and a square clock tower at the gate' },
  industrial: { name: 'Iron and brick', note: 'black iron trusses and brick piers, with a furnace stack at each corner' },
  timber: { name: 'Timber grandstand', note: 'boarded timber stands under deep pitched roofs, with a grain elevator beside the gate' },
  prairie: { name: 'Prairie timber', note: 'long timber stands with low barn roofs and a water tower behind the north stand' },
  river: { name: 'Riverfront timber', note: 'timber stands raised on pilings above the flood line, with a paddle-steamer wheel on the gate' },
  alpine: { name: 'Alpine chalet', note: 'a stone base under heavy timber balconies and steep chalet roofs, with pines round the ground' },
  coastal: { name: 'Coastal lodge', note: 'cedar shingle and glass under a wide flat roof, open to the sea wind' },
};

// st: state · nick · ground · style · cols [primary, second, trim] · crest · motto · lore
const T = [
  ['Nieuw Oranje', 'Kings', 'Kings Bend Ground', 'royal', ['#e8721c', '#14161c', '#d4af37'], 'crown', 'By right and by rally', 'The commercial capital: banks, docks, and the loudest press in the Republic. The Kings wear Royal Orange and Sovereign Gold, and play at the national ground.'],
  ['Nieuw Haarlem', 'Mariners', 'Molenwerf Ground', 'gabled', ['#2f6db3', '#f2ede0', '#c9a227'], 'mill', 'Turn with the wind', 'Mills and market towns upriver of Nieuw Oranje; the Mariners take their name from the barges that carried the flour down to the capital.'],
  ['Vlissingen', 'Dykemen', 'Zeedijk Ground', 'port', ['#c8302a', '#1d2330', '#f2ede0'], 'dyke', 'Hold the water', 'Shipyards, and a coastline that floods. The Dykemen are named for the men who kept the sea out, and their ground stands behind the sea wall.'],
  ['Zeeland', 'Tide', 'Polderpark', 'gabled', ['#1f8a70', '#f2ede0', '#d4af37'], 'wave', 'The tide turns', 'Reclaimed marsh, dairy, and long memories. The Tide play on land that was sea, in the sea-green of the polders.'],
  ['Meriden', 'Clippers', 'Armory Field', 'brick', ['#6a4fb3', '#e8e2d2', '#d4af37'], 'musket', 'Sure and steady', 'Insurance and small arms. The Clippers wear the violet of the old armory banners, and their ground is brick like the works.'],
  ['Havenport', 'Harbourmen', 'Deepwater Park', 'port', ['#1b3a5c', '#d4a72c', '#f2ede0'], 'anchor', 'Everything passes through', 'The deepwater port. Everything passes through it, and the Harbourmen play in harbour navy and dock gold under the cranes.'],
  ['Marion', 'Millers', 'Foundry Ground', 'industrial', ['#8a5a2b', '#3a3f44', '#e0d6c0'], 'wheel', 'Grind on', 'Steel in the north, tobacco in the south. The Millers play beside the old rolling mills, in iron-brown and smoke.'],
  ['Coalport', 'Colliers', 'Pithead Park', 'industrial', ['#2b2e33', '#c8302a', '#d9d3c5'], 'pick', 'Out of the dark', 'Seams running out, and nobody will say so. The Colliers carry crossed picks on coal black, with pit red.'],
  ['Grantham', 'Granite', 'College Green Ground', 'brick', ['#5f6b76', '#7a1f2b', '#e9e4d8'], 'granite', 'Stand like stone', 'University towns and orchards. The Granite wear college grey and maroon, and play on a green below the campus.'],
  ['Calder', 'Plainsmen', 'Junction Ground', 'prairie', ['#b5651d', '#2a4a6a', '#f0e2c0'], 'rail', 'On time, every time', 'Grain, rail junctions, and a persistent grievance. The Plainsmen are the colour of cut wheat, and their ground stands by the junction.'],
  ['Fallowfield', 'Furrows', 'Harvest Field', 'prairie', ['#5d8a2e', '#c9a227', '#f4efdf'], 'wheat', 'Sow, reap, repeat', 'Corn and hogs as far as the eye goes. The Furrows wear field green and harvest gold.'],
  ['Blackwater', 'Gators', 'Bayou Grounds', 'river', ['#2e7d6b', '#1a1f1c', '#d8c27a'], 'gator', 'Wait, then strike', 'Delta country. Floods every spring, funded every fourth. The Gators play on a ground raised on pilings above the flood line.'],
  ['Ordway', 'Riders', 'Stockyard Park', 'prairie', ['#b03a6a', '#3b2a22', '#efe3c8'], 'horse', 'Ride it out', 'Cattle and a legislature that meets for forty days. The Riders wear range rose and saddle brown.'],
  ['Sandhill', 'Drifters', 'Derrick Ground', 'prairie', ['#c27a4a', '#4a3a2a', '#f2e6cc'], 'derrick', 'Dry, and still standing', 'Dry, conservative, and quietly rich in gas. The Drifters wear sand and dust, and a derrick stands over their ground.'],
  ['Tullamore', 'Ironsides', 'Union Hall Ground', 'industrial', ['#4a5a7a', '#8c2f2f', '#d6d9de'], 'anvil', 'Shoulder to shoulder', 'Union halls and closed foundries. The Ironsides carry an anvil on slate blue, with union red.'],
  ['Kestrel', 'Kestrels', 'Silver Ridge Ground', 'alpine', ['#7a2a2a', '#d9d3c5', '#3a3f44'], 'kestrel', 'High and watchful', 'Mountains, silver, and very few people. The Kestrels play in a stone-and-timber bowl under the ridge, in silver-town red.'],
  ['Pinevale', 'Pines', 'Sawmill Park', 'alpine', ['#2a5a3a', '#8a5a2b', '#efe6cf'], 'pine', 'Grow straight', 'Timber, and a fight about timber. The Pines play beside the sawmill, in forest green and sawn-board brown.'],
  ['Westrun', 'Gulls', 'Headland Ground', 'coastal', ['#3a8ab0', '#f4f1e6', '#1d3344'], 'gull', 'Face the weather', 'The coast that thinks it is a country. The Gulls play in a cedar-and-glass ground open to the sea, in sea blue and foam white.'],
  ['Dunmore', 'Bayous', 'Harbour Quay Ground', 'river', ['#6a7a2a', '#23303a', '#e6dcc0'], 'net', 'Mend the nets', 'Fishing fleets and a shrinking catch. The Bayous wear net green, and their ground stands on the quay.'],
  ['Riverbend', 'Bends', 'Crossing Ground', 'river', ['#a05a8a', '#2f4f6f', '#f0e6d2'], 'bend', 'Meet at the bend', 'The swing state everyone flies into and nobody visits. The Bends wear river plum and slate, where the river turns.'],
];
const FALLBACK_STYLES = ['gabled', 'brick', 'port', 'industrial', 'timber', 'prairie', 'alpine', 'coastal', 'river'];
const BY = new Map(T.map((r, i) => [r[0], { i, st: r[0], nick: r[1], ground: r[2], style: r[3], cols: r[4], crest: r[5], motto: r[6], lore: r[7] }]));

function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// the identity of a state's side (a state not in the table still gets a steady one of its own)
export function teamIdentity(stOrTeam) {
  const st = typeof stOrTeam === 'string' ? stOrTeam : (stOrTeam?.st || stOrTeam?.name || '');
  if (BY.has(st)) return BY.get(st);
  const h = hash(st), style = FALLBACK_STYLES[h % FALLBACK_STYLES.length];
  return { i: 100 + (h % 50), st, nick: (typeof stOrTeam === 'object' && stOrTeam?.name?.replace(st + ' ', '')) || 'Athletic', ground: st + ' Ground', style, cols: ['#4a6a8a', '#f0ead8', '#d4af37'], crest: 'granite', motto: 'Play it out', lore: st + ' and its League side.' };
}
export const allIdentities = () => [...BY.values()];
export const teamName = (id) => id.st + ' ' + id.nick;

// draw a club crest centred at (cx, cy), about 2*r tall
export function drawCrest(x, cx, cy, r, id, o = {}) {
  const [p, s, tr] = id.cols;
  x.save(); x.translate(cx, cy); x.scale(r / 50, r / 50);
  x.beginPath(); x.moveTo(-40, -46); x.lineTo(40, -46); x.lineTo(40, 8); x.quadraticCurveTo(36, 40, 0, 52); x.quadraticCurveTo(-36, 40, -40, 8); x.closePath();
  x.fillStyle = o.field || p; x.fill(); x.lineWidth = 6; x.strokeStyle = tr; x.stroke();
  x.fillStyle = s; x.strokeStyle = s; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round';
  const k = id.crest;
  if (k === 'crown') { x.fillStyle = tr; x.beginPath(); x.moveTo(-24, 14); x.lineTo(-27, -18); x.lineTo(-12, -4); x.lineTo(0, -26); x.lineTo(12, -4); x.lineTo(27, -18); x.lineTo(24, 14); x.closePath(); x.fill(); x.fillRect(-24, 17, 48, 7); }
  else if (k === 'mill') { x.beginPath(); x.moveTo(-14, 30); x.lineTo(-9, -14); x.lineTo(9, -14); x.lineTo(14, 30); x.closePath(); x.fill(); for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * Math.PI / 2 + 0.4); x.fillRect(2, -4, 30, 8); x.restore(); } }
  else if (k === 'dyke' || k === 'wave') { for (let j = 0; j < 3; j++) { x.beginPath(); for (let i = 0; i <= 16; i++) { const px = -30 + i * 3.75, py = -14 + j * 14 + Math.sin(i / 16 * Math.PI * 4) * 4; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); } }
  else if (k === 'musket') { for (const sg of [-1, 1]) { x.save(); x.rotate(sg * 0.7); x.fillRect(-32, -4, 50, 7); x.fillRect(10, -4, 18, 14); x.restore(); } }
  else if (k === 'anchor') { x.beginPath(); x.arc(0, -24, 7, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.moveTo(0, -17); x.lineTo(0, 28); x.moveTo(-16, -8); x.lineTo(16, -8); x.stroke(); x.beginPath(); x.arc(0, 6, 24, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); }
  else if (k === 'wheel') { x.beginPath(); x.arc(0, 0, 26, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.arc(0, 0, 7, 0, Math.PI * 2); x.fill(); for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * Math.PI / 4); x.fillRect(-2.5, -26, 5, 26); x.restore(); } }
  else if (k === 'pick') { for (const sg of [-1, 1]) { x.save(); x.scale(sg, 1); x.rotate(0.6); x.fillRect(-3, -30, 6, 60); x.beginPath(); x.moveTo(-26, -26); x.quadraticCurveTo(0, -38, 26, -26); x.lineTo(24, -19); x.quadraticCurveTo(0, -29, -24, -19); x.closePath(); x.fill(); x.restore(); } }
  else if (k === 'granite') { x.beginPath(); x.moveTo(-26, 26); x.lineTo(-18, -8); x.lineTo(-4, -26); x.lineTo(16, -18); x.lineTo(27, 6); x.lineTo(22, 26); x.closePath(); x.fill(); x.strokeStyle = p; x.lineWidth = 3; x.beginPath(); x.moveTo(-18, -8); x.lineTo(2, 4); x.lineTo(16, -18); x.stroke(); }
  else if (k === 'rail') { x.fillRect(-28, 14, 56, 6); x.fillRect(-28, 26, 56, 6); for (let i = -2; i <= 2; i++) x.fillRect(i * 12 - 3, 8, 6, 26); x.fillRect(-3, -32, 6, 36); x.fillRect(-22, -26, 44, 6); }
  else if (k === 'wheat') { x.fillRect(-2.5, -32, 5, 62); for (let j = 0; j < 5; j++) for (const sg of [-1, 1]) { x.beginPath(); x.ellipse(sg * 9, -24 + j * 10, 9, 4, sg * -0.7, 0, Math.PI * 2); x.fill(); } }
  else if (k === 'gator') { x.beginPath(); x.moveTo(-32, 8); x.lineTo(-10, -2); x.lineTo(14, -4); x.lineTo(32, 2); x.lineTo(30, 10); x.lineTo(-30, 14); x.closePath(); x.fill(); for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-14 + i * 9, -2); x.lineTo(-10 + i * 9, -12); x.lineTo(-6 + i * 9, -2); x.closePath(); x.fill(); } }
  else if (k === 'horse') { x.beginPath(); x.arc(0, 2, 26, Math.PI * 0.8, Math.PI * 2.2); x.lineWidth = 9; x.stroke(); }
  else if (k === 'derrick') { x.beginPath(); x.moveTo(-22, 30); x.lineTo(-6, -32); x.lineTo(6, -32); x.lineTo(22, 30); x.stroke(); for (let j = 0; j < 4; j++) { const y = -22 + j * 13, w = 8 + j * 3.6; x.beginPath(); x.moveTo(-w, y); x.lineTo(w, y + 13); x.moveTo(w, y); x.lineTo(-w, y + 13); x.stroke(); } }
  else if (k === 'anvil') { x.beginPath(); x.moveTo(-30, -16); x.lineTo(30, -16); x.lineTo(22, -4); x.lineTo(8, 0); x.lineTo(12, 16); x.lineTo(24, 22); x.lineTo(-24, 22); x.lineTo(-12, 16); x.lineTo(-8, 0); x.lineTo(-18, -4); x.closePath(); x.fill(); }
  else if (k === 'kestrel') { x.beginPath(); x.moveTo(-34, 4); x.quadraticCurveTo(-16, -20, 0, -6); x.quadraticCurveTo(16, -20, 34, 4); x.quadraticCurveTo(14, -4, 4, 10); x.lineTo(0, 28); x.lineTo(-4, 10); x.quadraticCurveTo(-14, -4, -34, 4); x.closePath(); x.fill(); }
  else if (k === 'pine') { for (let j = 0; j < 3; j++) { const y = -28 + j * 15, w = 12 + j * 8; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + 20); x.lineTo(-w, y + 20); x.closePath(); x.fill(); } x.fillRect(-3, 26, 6, 8); }
  else if (k === 'gull') { x.lineWidth = 6; x.beginPath(); x.moveTo(-32, 6); x.quadraticCurveTo(-16, -18, 0, 0); x.quadraticCurveTo(16, -18, 32, 6); x.stroke(); x.beginPath(); x.moveTo(-32, 24); x.quadraticCurveTo(0, 12, 32, 24); x.stroke(); }
  else if (k === 'net') { x.lineWidth = 3; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(i * 9 - 12, -30); x.lineTo(i * 9 + 12, 30); x.stroke(); x.beginPath(); x.moveTo(i * 9 + 12, -30); x.lineTo(i * 9 - 12, 30); x.stroke(); } }
  else if (k === 'bend') { x.lineWidth = 10; x.beginPath(); x.moveTo(-26, -32); x.quadraticCurveTo(-26, 10, 0, 10); x.quadraticCurveTo(26, 10, 26, 32); x.stroke(); }
  x.restore();
}

const URLS = new Map();
export function crestURL(st, size = 96) {
  const id = teamIdentity(st), key = id.st + '|' + size; if (URLS.has(key)) return URLS.get(key);
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  drawCrest(x, size / 2, size / 2, size * 0.46, id);
  const u = c.toDataURL('image/png'); URLS.set(key, u); return u;
}
