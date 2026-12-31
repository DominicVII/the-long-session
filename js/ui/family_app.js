// Phone App: Family & Dynasty (Crusader Kings-style zoomable/pannable tree, crests,
// portraits, romance & marriage controls, children upbringing, succession, claims/feuds,
// matchmaking, chronicle, and interactive Wedding Ceremony scene)

import { el, clear, clamp } from '../util.js';
import {
  ensureGenealogy, familyOf, relationshipOf, ancestors, heritableTraits,
  dynastyOf, allDynasties, successionLine, personOf, playerId, yearOfDay,
  genStore, resolveFeud,
} from '../game/genealogy.js';
import {
  famStore, setChildUpbringing, adoptPlayerChild, proposeMatch,
  UPBRINGINGS, SCHOOL_TRACKS, familyAtHome,
} from '../game/family.js';
import {
  isCurrentlyMarried, currentSpouseId, compatibilityOf, romanceState,
  romanceAct, eligibleProspects, DATE_VENUES, WEDDING_VENUES,
} from '../game/romance.js';

const hexColor = (n, fb = '#d8ae8c') => {
  if (typeof n === 'string') return n;
  if (typeof n === 'number' && Number.isFinite(n)) return '#' + (n & 0xffffff).toString(16).padStart(6, '0');
  return fb;
};

// ------------------------------------------------------------------ PROCEDURAL SVG HERALDIC CREST
export function renderCrestSvg(crest, size = 56) {
  const c = crest || { shape: 'heater', division: 'perPale', primary: '#7a1220', secondary: '#e2c06b', charge: 'star', chargeColor: '#f8f5ec' };
  const clipId = 'cr_' + Math.random().toString(36).slice(2, 8);
  const paths = {
    heater: 'M10,6 L54,6 L54,32 C54,48 32,60 32,60 C32,60 10,48 10,32 Z',
    kite: 'M12,8 L52,8 L48,38 L32,61 L16,38 Z',
    round: 'M32,6 A26,26 0 1,0 32,58 A26,26 0 1,0 32,6 Z',
    diamond: 'M32,4 L56,32 L32,60 L8,32 Z',
  };
  const sh = paths[c.shape] || paths.heater;
  let div = '<rect x="0" y="0" width="64" height="64" fill="' + c.primary + '"/>';
  if (c.division === 'perPale') div += '<rect x="32" y="0" width="32" height="64" fill="' + c.secondary + '" opacity="0.32"/>';
  else if (c.division === 'perFess') div += '<rect x="0" y="32" width="64" height="32" fill="' + c.secondary + '" opacity="0.32"/>';
  else if (c.division === 'quarterly') div += '<rect x="32" y="0" width="32" height="32" fill="' + c.secondary + '" opacity="0.3"/><rect x="0" y="32" width="32" height="32" fill="' + c.secondary + '" opacity="0.3"/>';
  else if (c.division === 'chevron') div += '<polygon points="6,48 32,22 58,48 58,56 32,30 6,56" fill="' + c.secondary + '" opacity="0.45"/>';
  else if (c.division === 'saltire') div += '<line x1="8" y1="8" x2="56" y2="56" stroke="' + c.secondary + '" stroke-width="8" opacity="0.4"/><line x1="56" y1="8" x2="8" y2="56" stroke="' + c.secondary + '" stroke-width="8" opacity="0.4"/>';

  const chMap = {
    star: '<polygon points="32,16 35.5,26 46,26 37.5,32.5 40.8,43 32,36.8 23.2,43 26.5,32.5 18,26 28.5,26" fill="' + c.chargeColor + '"/>',
    crown: '<path d="M18,40 L20,24 L27,31 L32,20 L37,31 L44,24 L46,40 Z" fill="' + c.chargeColor + '"/>',
    anchor: '<path d="M32,16 L32,44 M24,23 L40,23 M20,35 C20,44 44,44 44,35" stroke="' + c.chargeColor + '" stroke-width="3.2" fill="none" stroke-linecap="round"/><circle cx="32" cy="15" r="3" fill="none" stroke="' + c.chargeColor + '" stroke-width="2.2"/>',
    tower: '<path d="M23,44 L23,22 L27,22 L27,26 L30,26 L30,22 L34,22 L34,26 L37,26 L37,22 L41,22 L41,44 Z" fill="' + c.chargeColor + '"/>',
    sword: '<path d="M32,14 L35,36 L29,36 Z M23,36 L41,36 L41,39 L23,39 Z M30,39 L34,39 L34,47 L30,47 Z" fill="' + c.chargeColor + '"/>',
    scales: '<path d="M32,17 L32,45 M20,24 L44,24 M20,24 L16,34 L24,34 Z M44,24 L40,34 L48,34 Z M25,45 L39,45" stroke="' + c.chargeColor + '" stroke-width="2.4" fill="none"/>',
    sun: '<circle cx="32" cy="31" r="8" fill="' + c.chargeColor + '"/><g stroke="' + c.chargeColor + '" stroke-width="2"><line x1="32" y1="16" x2="32" y2="20"/><line x1="32" y1="42" x2="32" y2="46"/><line x1="17" y1="31" x2="21" y2="31"/><line x1="43" y1="31" x2="47" y2="31"/></g>',
    wheat: '<path d="M32,46 L32,17 M32,38 L24,32 M32,38 L40,32 M32,30 L24,24 M32,30 L40,24 M32,22 L26,18 M32,22 L38,18" stroke="' + c.chargeColor + '" stroke-width="2.6" stroke-linecap="round"/>',
    lion: '<circle cx="32" cy="25" r="7" fill="' + c.chargeColor + '"/><path d="M24,44 C24,34 40,34 40,44 Z" fill="' + c.chargeColor + '"/>',
    eagle: '<path d="M32,18 L36,26 L48,24 L40,33 L44,43 L32,37 L20,43 L24,33 L16,24 L28,26 Z" fill="' + c.chargeColor + '"/>',
  };
  const ch = chMap[c.charge] || chMap.star;
  const wrap = document.createElement('span');
  wrap.style.display = 'inline-block';
  wrap.style.lineHeight = '0';
  wrap.innerHTML = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">'
    + '<defs><clipPath id="' + clipId + '"><path d="' + sh + '"/></clipPath></defs>'
    + '<g clip-path="url(#' + clipId + ')">' + div + ch + '</g>'
    + '<path d="' + sh + '" fill="none" stroke="#e2c06b" stroke-width="2.4"/></svg>';
  return wrap;
}

// ------------------------------------------------------------------ PROCEDURAL SVG PORTRAIT
export function renderPortraitSvg(traits, fem, alive, age = 30, size = 40) {
  const lk = traits?.looks || {};
  const skin = hexColor(lk.skin, '#d8ae8c');
  const hair = age >= 62 ? '#b8b8be' : hexColor(lk.hair, '#3b2a1e');
  const eye = hexColor(lk.eye, '#2f4f6f');
  const fw = clamp(Math.round(13 * (lk.faceW || 1)), 11, 16);
  const bg = alive ? '#1c2432' : '#262320';
  const border = alive ? '#d4af37' : '#7a756c';
  const coat = fem ? '#5a2638' : '#233247';
  const hairPath = fem
    ? '<path d="M10,25 C10,10 38,10 38,25 L39,34 L34,34 L34,24 C34,17 14,17 14,24 L14,34 L9,34 Z" fill="' + hair + '"/>'
    : '<path d="M12,22 C12,11 36,11 36,22 C33,17 15,17 12,22 Z" fill="' + hair + '"/>';
  const wrap = document.createElement('span');
  wrap.style.display = 'inline-block';
  wrap.style.lineHeight = '0';
  wrap.innerHTML = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">'
    + '<rect x="1" y="1" width="46" height="46" rx="8" fill="' + bg + '" stroke="' + border + '" stroke-width="2"/>'
    + (alive ? '' : '<g opacity="0.72">')
    + '<path d="M9,47 C10,36 38,36 39,47 Z" fill="' + coat + '"/>'
    + '<ellipse cx="24" cy="24" rx="' + fw + '" ry="14" fill="' + skin + '"/>'
    + hairPath
    + '<circle cx="19.5" cy="24" r="1.7" fill="' + eye + '"/><circle cx="28.5" cy="24" r="1.7" fill="' + eye + '"/>'
    + '<path d="M21,31 Q24,33 27,31" stroke="#6e473b" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
    + (alive ? '' : '</g><line x1="36" y1="6" x2="42" y2="12" stroke="#999" stroke-width="1.6"/><line x1="42" y1="6" x2="36" y2="12" stroke="#999" stroke-width="1.6"/>')
    + '</svg>';
  return wrap;
}

// ------------------------------------------------------------------ INTERACTIVE WEDDING CEREMONY SCENE
export function showWeddingCeremony(G, data) {
  if (typeof document === 'undefined') return;
  const old = document.getElementById('onu-wedding-modal');
  if (old) old.remove();

  const overlay = el('div', {
    id: 'onu-wedding-modal',
    style: {
      position: 'fixed', inset: '0', zIndex: '99999',
      background: 'radial-gradient(circle at 50% 35%, rgba(62,24,34,0.92), rgba(10,12,18,0.96))',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px',
      fontFamily: 'var(--serif, Georgia, serif)', color: '#f5ebd6',
    },
  });

  const card = el('div', {
    style: {
      maxWidth: '620px', width: '100%', padding: '26px 28px', borderRadius: '14px',
      border: '2px solid rgba(212,175,55,0.65)',
      background: 'linear-gradient(180deg, rgba(28,22,26,0.98), rgba(15,18,26,0.98))',
      boxShadow: '0 24px 70px rgba(0,0,0,0.75)', textAlign: 'center',
    },
  });

  const crestsRow = el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px', marginBottom: '12px' } });
  crestsRow.append(
    renderCrestSvg(data.myDynasty?.crest, 58),
    el('div', { style: { fontSize: '26px', color: '#e2c06b', letterSpacing: '.15em' } }, '❦'),
    renderCrestSvg(data.spDynasty?.crest, 58),
  );

  const portraitsRow = el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '24px', margin: '14px 0' } });
  const pYou = personOf(G, playerId(G));
  const pSp = personOf(G, data.spouseId);
  portraitsRow.append(
    el('div', null, renderPortraitSvg(heritableTraits(G, playerId(G)), pYou?.fem, true, 34, 62), el('div', { style: { fontSize: '13px', marginTop: '4px', color: '#f3e3b0' } }, data.youName)),
    el('div', { style: { fontSize: '22px', color: '#e2c06b' } }, '♡'),
    el('div', null, renderPortraitSvg(heritableTraits(G, data.spouseId), pSp?.fem, true, 32, 62), el('div', { style: { fontSize: '13px', marginTop: '4px', color: '#f3e3b0' } }, data.spouseName)),
  );

  const guestNames = (data.guests || []).map((g) => g.name).join(', ') || 'close friends and townspeople of Esopus';

  card.append(
    crestsRow,
    el('div', { style: { fontSize: '11px', letterSpacing: '.24em', textTransform: 'uppercase', color: '#d4af37' } }, 'Wedding Ceremony · ' + (data.venue?.name || 'College Chapel')),
    el('h2', { style: { margin: '6px 0 4px', fontSize: '24px', color: '#fff4d6', fontWeight: '700' } }, data.youName + ' & ' + data.spouseName),
    el('div', { style: { fontSize: '13px', opacity: 0.8, marginBottom: '8px' } }, 'Year ' + data.year + ' · Day ' + data.day + ' · ' + (data.venue?.desc || '')),
    portraitsRow,
    el('div', { style: { fontStyle: 'italic', fontSize: '15px', lineHeight: '1.55', margin: '12px auto', maxWidth: '500px', color: '#efe5cf' } },
      '"Before family, neighbours, and the laws of the Republic, you pledge your hand, your house, and your years together. May your home stand in peace and honor."'),
    el('div', { style: { fontSize: '12.5px', opacity: 0.85, margin: '10px 0', padding: '8px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)' } },
      el('b', { style: { color: '#e2c06b' } }, 'Guests in Attendance: '), guestNames),
    data.myDynasty && data.spDynasty && data.myDynasty.id !== data.spDynasty.id
      ? el('div', { style: { fontSize: '12.5px', color: '#a8e6cf', marginBottom: '12px' } },
        'House Alliance forged between ' + data.myDynasty.name + ' and ' + data.spDynasty.name + ' (+25 Prestige, +15 Renown)')
      : null,
    el('button', {
      class: 'btn',
      style: {
        marginTop: '8px', padding: '9px 22px', fontSize: '14px', fontWeight: '700',
        background: 'linear-gradient(180deg, #d4af37, #a67c1e)', color: '#141418',
        border: 'none', borderRadius: '8px', cursor: 'pointer',
      },
      onclick: () => overlay.remove(),
    }, 'Celebrate & Continue'),
  );

  overlay.append(card);
  document.body.append(overlay);
  return overlay;
}

// ------------------------------------------------------------------ PHONE APP VIEW

const uiState = {
  tab: 'tree',       // 'tree' | 'family' | 'house' | 'chronicle'
  dynId: null,       // selected dynasty in tree view
  selectedId: null,  // inspected person in tree view
  zoom: 0.92,
  panX: 0,
  panY: 0,
  chronFilter: 'all',
  statusMsg: '',
};

export function familyAppView(G, container, refresh) {
  ensureGenealogy(G);
  const fam = famStore(G);
  const pid = playerId(G);
  const youFam = familyOf(G, pid);
  const youDyn = dynastyOf(G, pid);
  if (!uiState.dynId) uiState.dynId = youDyn?.id || null;
  if (!uiState.selectedId) uiState.selectedId = pid;

  clear(container);
  const rerender = () => familyAppView(G, container, refresh);

  // Header with House Crest & Tabs
  const head = el('div', {
    style: {
      display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px',
      borderRadius: '10px', background: 'linear-gradient(180deg, rgba(122,18,32,0.28), rgba(16,20,28,0.45))',
      border: '1px solid rgba(212,175,55,0.35)', marginBottom: '10px',
    },
  },
    renderCrestSvg(youDyn?.crest, 42),
    el('div', { style: { flex: '1', minWidth: '0' } },
      el('div', { style: { fontFamily: 'var(--serif)', fontWeight: '700', fontSize: '15px', color: '#f3e3b0' } }, youDyn?.name || 'Your Dynasty'),
      el('div', { style: { fontSize: '11.5px', fontStyle: 'italic', color: '#d4af37' } }, '"' + (youDyn?.motto || '') + '"'),
      el('div', { style: { fontSize: '11px', opacity: 0.8 } }, 'Prestige ' + (youDyn?.prestige ?? 0) + ' · Renown ' + (youDyn?.renown ?? 0) + ' · ' + (youDyn?.livingCount ?? 0) + ' living'),
    ),
  );
  container.append(head);

  const tabs = el('div', { style: { display: 'flex', gap: '4px', marginBottom: '10px', flexWrap: 'wrap' } });
  for (const [k, label] of [['tree', 'Dynasty Tree'], ['family', 'Family & Romance'], ['house', 'House & Claims'], ['chronicle', 'Chronicle']]) {
    const active = uiState.tab === k;
    tabs.append(el('button', {
      class: 'btn small',
      'data-fam-tab': k,
      style: {
        flex: '1', minWidth: '72px', fontSize: '11.5px', padding: '6px 6px',
        background: active ? 'rgba(212,175,55,0.24)' : 'rgba(255,255,255,0.06)',
        border: active ? '1px solid #d4af37' : '1px solid rgba(255,255,255,0.12)',
        color: active ? '#fff3cf' : '#d5dce8', cursor: 'pointer', borderRadius: '6px',
      },
      onclick: () => { uiState.tab = k; uiState.statusMsg = ''; rerender(); },
    }, label));
  }
  container.append(tabs);

  if (uiState.statusMsg) {
    container.append(el('div', {
      style: {
        padding: '7px 10px', marginBottom: '8px', borderRadius: '7px', fontSize: '12px',
        background: 'rgba(212,175,55,0.14)', border: '1px solid rgba(212,175,55,0.4)', color: '#f8ecc9',
      },
    }, uiState.statusMsg));
  }

  if (uiState.tab === 'tree') renderTreeTab(G, container, rerender);
  else if (uiState.tab === 'family') renderFamilyTab(G, container, rerender);
  else if (uiState.tab === 'house') renderHouseTab(G, container, rerender);
  else renderChronicleTab(G, container, rerender);
}

// ------------------------------------------------------------------ TAB 1: ZOOMABLE, PANNABLE DYNASTY TREE
function renderTreeTab(G, container, rerender) {
  const gen = ensureGenealogy(G);
  const dyns = allDynasties(G);
  const dyn = dynastyOf(G, uiState.dynId) || dynastyOf(G, playerId(G));
  if (!dyn) { container.append(el('div', null, 'No dynasty data.')); return; }

  // Controls bar: Dynasty selector + Zoom buttons
  const ctrl = el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap' } });
  const sel = el('select', {
    style: {
      flex: '1', minWidth: '140px', padding: '5px 7px', borderRadius: '6px',
      background: '#171c26', color: '#f0ead8', border: '1px solid rgba(212,175,55,0.35)', fontSize: '12px',
    },
    onchange: (e) => { uiState.dynId = e.target.value; uiState.panX = 0; uiState.panY = 0; rerender(); },
  });
  for (const d of dyns.slice(0, 60)) {
    const opt = el('option', { value: d.id }, d.name + ' (' + d.livingCount + ' living)');
    if (d.id === dyn.id) opt.selected = true;
    sel.append(opt);
  }
  const zBtn = (txt, fn) => el('button', {
    class: 'btn small',
    style: { padding: '4px 8px', fontSize: '12px', minWidth: '28px' },
    onclick: fn,
  }, txt);
  ctrl.append(
    sel,
    zBtn('−', () => { uiState.zoom = clamp(uiState.zoom - 0.14, 0.45, 1.8); rerender(); }),
    el('span', { style: { fontSize: '11px', opacity: 0.8, minWidth: '34px', textAlign: 'center' } }, Math.round(uiState.zoom * 100) + '%'),
    zBtn('+', () => { uiState.zoom = clamp(uiState.zoom + 0.14, 0.45, 1.8); rerender(); }),
    zBtn('Reset', () => { uiState.zoom = 0.92; uiState.panX = 0; uiState.panY = 0; rerender(); }),
  );
  container.append(ctrl);

  // Build generational rows for this dynasty
  const members = dyn.members.map((id) => gen.ppl.get(id)).filter(Boolean);
  // Also include spouses married into/out of the dynasty
  const extraSpouses = [];
  for (const m of members) {
    if (m.spouse && !dyn.members.includes(m.spouse)) {
      const sp = gen.ppl.get(m.spouse);
      if (sp) extraSpouses.push(sp);
    }
  }
  const allNodes = [...members, ...extraSpouses];
  const byGen = new Map();
  for (const p of allNodes) {
    const g = p.generation ?? 3;
    if (!byGen.has(g)) byGen.set(g, []);
    if (!byGen.get(g).some((x) => x.id === p.id)) byGen.get(g).push(p);
  }
  const genKeys = [...byGen.keys()].sort((a, b) => a - b);

  // Layout coordinates
  const NODE_W = 148, NODE_H = 74, GAP_X = 20, GAP_Y = 38;
  const pos = new Map();
  let maxRowW = 420;
  genKeys.forEach((gk, rowIdx) => {
    const list = byGen.get(gk).slice(0, 10);
    // Keep spouses adjacent
    const ordered = [];
    const placed = new Set();
    for (const p of list) {
      if (placed.has(p.id)) continue;
      placed.add(p.id);
      ordered.push(p);
      if (p.spouse && !placed.has(p.spouse)) {
        const sp = list.find((x) => x.id === p.spouse);
        if (sp) { placed.add(sp.id); ordered.push(sp); }
      }
    }
    const rowW = ordered.length * NODE_W + Math.max(0, ordered.length - 1) * GAP_X;
    if (rowW > maxRowW) maxRowW = rowW;
    ordered.forEach((p, colIdx) => {
      pos.set(p.id, { x: colIdx * (NODE_W + GAP_X), y: rowIdx * (NODE_H + GAP_Y), p, rowW });
    });
  });
  // Center each row horizontally
  for (const v of pos.values()) {
    v.x += Math.round((maxRowW - v.rowW) / 2) + 20;
    v.y += 20;
  }
  const canvasW = maxRowW + 40;
  const canvasH = genKeys.length * (NODE_H + GAP_Y) + 30;

  // Viewport (supports wheel zoom & drag pan)
  const vp = el('div', {
    id: 'onu-dynasty-tree-vp',
    style: {
      position: 'relative', height: '330px', overflow: 'hidden', borderRadius: '10px',
      border: '1px solid rgba(212,175,55,0.35)',
      background: 'radial-gradient(circle at 50% 25%, #19202e, #0e121a)',
      cursor: 'grab', userSelect: 'none', touchAction: 'none',
    },
  });

  const stage = el('div', {
    style: {
      position: 'absolute', left: '0', top: '0',
      width: canvasW + 'px', height: canvasH + 'px',
      transformOrigin: '0 0',
      transform: 'translate(' + uiState.panX + 'px,' + uiState.panY + 'px) scale(' + uiState.zoom + ')',
    },
  });

  // SVG connector lines (parent->child & spouse->spouse)
  let linesSvg = '';
  const drawnSpouse = new Set();
  for (const [id, v] of pos.entries()) {
    const p = v.p;
    if (p.spouse && pos.has(p.spouse)) {
      const key = [id, p.spouse].sort().join('|');
      if (!drawnSpouse.has(key)) {
        drawnSpouse.add(key);
        const s = pos.get(p.spouse);
        linesSvg += '<line x1="' + (v.x + NODE_W / 2) + '" y1="' + (v.y + NODE_H / 2) + '" x2="' + (s.x + NODE_W / 2) + '" y2="' + (s.y + NODE_H / 2) + '" stroke="#e2c06b" stroke-width="2" stroke-dasharray="4 3"/>';
      }
    }
    for (const parId of [p.father, p.mother]) {
      if (!parId || !pos.has(parId)) continue;
      const pv = pos.get(parId);
      const x1 = pv.x + NODE_W / 2, y1 = pv.y + NODE_H;
      const x2 = v.x + NODE_W / 2, y2 = v.y;
      const midY = (y1 + y2) / 2;
      linesSvg += '<path d="M' + x1 + ',' + y1 + ' L' + x1 + ',' + midY + ' L' + x2 + ',' + midY + ' L' + x2 + ',' + y2 + '" stroke="rgba(212,175,55,0.48)" stroke-width="1.6" fill="none"/>';
    }
  }
  const svgLayer = document.createElement('div');
  svgLayer.style.position = 'absolute';
  svgLayer.style.inset = '0';
  svgLayer.style.pointerEvents = 'none';
  svgLayer.innerHTML = '<svg width="' + canvasW + '" height="' + canvasH + '" xmlns="http://www.w3.org/2000/svg">' + linesSvg + '</svg>';
  stage.append(svgLayer);

  // Person nodes
  const curYear = yearOfDay(G);
  for (const [id, v] of pos.entries()) {
    const p = v.p;
    const alive = p.died == null;
    const isSel = uiState.selectedId === id;
    const isYou = id === playerId(G);
    const dates = alive ? ('b. ' + p.born + ' (age ' + (curYear - p.born) + ')') : (p.born + ' – ' + p.died);
    const node = el('div', {
      'data-tree-person': id,
      style: {
        position: 'absolute', left: v.x + 'px', top: v.y + 'px',
        width: NODE_W + 'px', height: NODE_H + 'px',
        display: 'flex', alignItems: 'center', gap: '7px', padding: '6px 7px',
        borderRadius: '8px', boxSizing: 'border-box', cursor: 'pointer',
        background: isYou ? 'rgba(122,18,32,0.72)' : alive ? 'rgba(26,34,48,0.92)' : 'rgba(30,28,26,0.88)',
        border: isSel ? '2px solid #f6d570' : isYou ? '1.5px solid #e2c06b' : '1px solid rgba(255,255,255,0.16)',
        boxShadow: isSel ? '0 0 12px rgba(246,213,112,0.35)' : '0 2px 6px rgba(0,0,0,0.4)',
      },
      onclick: (e) => { e.stopPropagation(); uiState.selectedId = id; rerender(); },
    },
      renderPortraitSvg(heritableTraits(G, id), p.fem, alive, (p.died ?? curYear) - p.born, 38),
      el('div', { style: { flex: '1', minWidth: '0', overflow: 'hidden' } },
        el('div', { style: { fontSize: '11.5px', fontWeight: '700', color: isYou ? '#ffe9a8' : '#f2ede0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, p.name),
        el('div', { style: { fontSize: '10px', color: '#c7c2b6' } }, dates),
        el('div', { style: { fontSize: '9.5px', color: alive ? '#9ec5e8' : '#c98b8b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
          alive ? (p.occupation || 'citizen') : ('† ' + (p.causeOfDeath || 'deceased'))),
      ),
    );
    stage.append(node);
  }

  // Pan & wheel zoom listeners
  let dragging = false, sx = 0, sy = 0, px0 = 0, py0 = 0;
  vp.onmousedown = (e) => { dragging = true; sx = e.clientX; sy = e.clientY; px0 = uiState.panX; py0 = uiState.panY; vp.style.cursor = 'grabbing'; };
  window.addEventListener('mousemove', (e) => {
    if (!dragging || !vp.isConnected) return;
    uiState.panX = px0 + (e.clientX - sx);
    uiState.panY = py0 + (e.clientY - sy);
    stage.style.transform = 'translate(' + uiState.panX + 'px,' + uiState.panY + 'px) scale(' + uiState.zoom + ')';
  });
  window.addEventListener('mouseup', () => { dragging = false; if (vp.isConnected) vp.style.cursor = 'grab'; });
  vp.onwheel = (e) => {
    e.preventDefault();
    uiState.zoom = clamp(uiState.zoom + (e.deltaY < 0 ? 0.1 : -0.1), 0.45, 1.8);
    stage.style.transform = 'translate(' + uiState.panX + 'px,' + uiState.panY + 'px) scale(' + uiState.zoom + ')';
  };

  vp.append(stage);
  container.append(vp);

  // Selected person inspector card
  const selFam = familyOf(G, uiState.selectedId);
  const selTraits = heritableTraits(G, uiState.selectedId);
  if (selFam) {
    const rel = relationshipOf(G, playerId(G), selFam.id);
    const topTalent = selTraits ? Object.entries(selTraits.talents).sort((a, b) => b[1] - a[1])[0] : null;
    container.append(el('div', {
      style: {
        marginTop: '8px', padding: '9px 11px', borderRadius: '8px',
        background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', fontSize: '12px',
      },
    },
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
        el('b', { style: { color: '#f3e3b0', fontSize: '13.5px' } }, selFam.name),
        el('span', { style: { fontSize: '11px', color: '#d4af37' } }, rel.label + (rel.rival ? ' · Rival House' : rel.allied ? ' · Allied House' : '')),
      ),
      el('div', { style: { opacity: 0.85, marginTop: '3px' } },
        (selFam.alive ? ('Born ' + selFam.born + ' (age ' + selFam.age + ')') : ('Lived ' + selFam.born + '–' + selFam.died + ' · Cause: ' + (selFam.causeOfDeath || 'natural causes')))
        + ' · ' + (selFam.occupation || 'citizen') + ' · Estate ƒ' + (selFam.wealth ?? 0)),
      selTraits ? el('div', { style: { opacity: 0.8, marginTop: '3px', fontSize: '11.5px' } },
        'Inherited traits: Warmth ' + selTraits.personality.warmth + ', Ambition ' + selTraits.personality.ambition
        + (topTalent ? (', Top Talent: ' + topTalent[0] + ' (' + topTalent[1] + ')') : '')
        + (selTraits.congenital.length ? (' · Congenital: ' + selTraits.congenital.join(', ')) : '')) : null,
    ));
  }
}

// ------------------------------------------------------------------ TAB 2: MY FAMILY & ROMANCE
function renderFamilyTab(G, container, rerender) {
  const fam = famStore(G);
  const pid = playerId(G);
  const youFam = familyOf(G, pid);
  const spId = currentSpouseId(G);
  const married = isCurrentlyMarried(G);
  const engagedId = fam.engagedId;

  const act = async (targetRec, k) => {
    const reply = await romanceAct(G, targetRec, targetRec, k);
    uiState.statusMsg = reply;
    rerender();
  };

  // Current partner / marital status card
  const partnerId = spId || engagedId;
  if (partnerId) {
    const pRec = personOf(G, partnerId);
    const pFam = familyOf(G, partnerId);
    const st = romanceState(G, partnerId);
    const comp = compatibilityOf(G, partnerId);
    const card = el('div', {
      style: {
        padding: '10px 12px', borderRadius: '9px', marginBottom: '10px',
        background: 'rgba(122,18,32,0.18)', border: '1px solid rgba(212,175,55,0.45)',
      },
    },
      el('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } },
        renderPortraitSvg(heritableTraits(G, partnerId), pRec?.fem, true, pFam?.age || 30, 48),
        el('div', { style: { flex: '1' } },
          el('div', { style: { fontWeight: '700', fontSize: '14px', color: '#ffe9a8' } }, pRec?.name || 'Partner'),
          el('div', { style: { fontSize: '11.5px', color: '#d4af37' } },
            (married ? 'Married' : 'Engaged') + ' · Compatibility ' + comp + '% · Affinity ' + Math.round(st.affinity) + '%'),
          el('div', { style: { fontSize: '11px', opacity: 0.8 } },
            married ? (fam.cohabiting ? 'Living together at ' + fam.homeName : 'Living separately') : 'Ready to choose a wedding venue'),
        ),
      ),
    );
    const btns = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' } });
    if (married) {
      if (!fam.cohabiting) btns.append(el('button', { class: 'btn small', onclick: () => act(pRec, 'rom:movein') }, 'Move In Together'));
      if (!fam.pregnancy) btns.append(el('button', { class: 'btn small', onclick: () => act(pRec, 'rom:kids') }, 'Discuss Having Kids'));
      else btns.append(el('span', { style: { fontSize: '11.5px', color: '#a8e6cf', padding: '4px 6px' } }, 'Expecting baby (Due Day ' + fam.pregnancy.dueDay + ')'));
      btns.append(
        el('button', { class: 'btn small', onclick: () => act(pRec, 'rom:adopt') }, 'Adopt Child (ƒ40)'),
        el('button', { class: 'btn small', onclick: () => act(pRec, 'rom:evening') }, 'Evening Together'),
        el('button', { class: 'btn small', style: { opacity: 0.78 }, onclick: () => act(pRec, 'rom:divorce') }, 'Divorce'),
      );
    } else if (engagedId) {
      for (const v of WEDDING_VENUES.slice(0, 3)) {
        btns.append(el('button', { class: 'btn small', onclick: () => act(pRec, 'rom:wed:' + v.id) }, 'Wed at ' + v.name + ' (ƒ' + v.cost + ')'));
      }
    }
    card.append(btns);
    container.append(card);
  } else {
    container.append(el('div', {
      style: { padding: '8px 10px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', marginBottom: '10px', fontSize: '12px' },
    }, 'Marital Status: ', el('b', { style: { color: '#f3e3b0' } }, 'Unmarried'),
      youFam?.exSpouses?.length ? (' · Former spouse: ' + youFam.exSpouses.map((x) => x.name).join(', ') + ' (does not block courtship)') : '',
      '. Talk to any eligible adult in person or start courting below.'));
  }

  // Children & Upbringing section
  const kids = (youFam?.children || []).filter((c) => c.alive);
  container.append(el('div', { style: { fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: '#d4af37', margin: '8px 0 5px' } }, 'Children (' + kids.length + ')'));
  if (!kids.length) {
    container.append(el('div', { style: { fontSize: '12px', opacity: 0.72, marginBottom: '10px' } }, 'No children yet. Marry and start a family or adopt.'));
  } else {
    for (const k of kids) {
      const kRec = personOf(G, k.id);
      const kt = heritableTraits(G, k.id);
      const row = el('div', {
        style: { padding: '8px 10px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', marginBottom: '6px', border: '1px solid rgba(255,255,255,0.08)' },
      },
        el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
          renderPortraitSvg(kt, k.fem, true, k.age, 36),
          el('div', { style: { flex: '1' } },
            el('div', { style: { fontWeight: '700', fontSize: '13px', color: '#f5ebd6' } }, k.name + ' (Age ' + k.age + ')'),
            el('div', { style: { fontSize: '11px', opacity: 0.8 } }, (kRec?.schoolTrack || 'Common School') + ' · ' + (UPBRINGINGS[kRec?.upbringing]?.label || 'Balanced Home')),
          ),
        ),
      );
      const upRow = el('div', { style: { display: 'flex', gap: '6px', marginTop: '6px', alignItems: 'center' } });
      const uSel = el('select', {
        style: { flex: '1', padding: '4px 6px', borderRadius: '5px', background: '#171c26', color: '#f0ead8', border: '1px solid rgba(255,255,255,0.16)', fontSize: '11px' },
        onchange: (e) => { setChildUpbringing(G, k.id, e.target.value, kRec?.schoolTrack); uiState.statusMsg = k.name + "'s upbringing updated."; rerender(); },
      });
      for (const [uk, ucfg] of Object.entries(UPBRINGINGS)) {
        const o = el('option', { value: uk }, 'Upbringing: ' + ucfg.label);
        if ((kRec?.upbringing || 'balanced') === uk) o.selected = true;
        uSel.append(o);
      }
      const sSel = el('select', {
        style: { flex: '1', padding: '4px 6px', borderRadius: '5px', background: '#171c26', color: '#f0ead8', border: '1px solid rgba(255,255,255,0.16)', fontSize: '11px' },
        onchange: (e) => { setChildUpbringing(G, k.id, kRec?.upbringing || 'balanced', e.target.value); uiState.statusMsg = k.name + "'s school track set to " + e.target.value + '.'; rerender(); },
      });
      for (const tr of SCHOOL_TRACKS) {
        const o = el('option', { value: tr }, tr);
        if ((kRec?.schoolTrack || 'Common School') === tr) o.selected = true;
        sSel.append(o);
      }
      upRow.append(uSel, sSel);
      row.append(upRow);
      container.append(row);
    }
  }

  // Eligible prospects (if unmarried)
  if (!married && !engagedId) {
    const prospects = eligibleProspects(G, 10);
    container.append(el('div', { style: { fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: '#d4af37', margin: '10px 0 5px' } }, 'Eligible Citizens to Court'));
    for (const pr of prospects) {
      const pRec = personOf(G, pr.id);
      const row = el('div', {
        style: {
          display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 9px', borderRadius: '8px',
          background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', marginBottom: '5px',
        },
      },
        renderPortraitSvg(heritableTraits(G, pr.id), pr.fem, true, pr.age, 34),
        el('div', { style: { flex: '1', minWidth: '0' } },
          el('div', { style: { fontSize: '12.5px', fontWeight: '700', color: '#f3ebd8' } }, pr.name + ' (' + pr.age + ')'),
          el('div', { style: { fontSize: '11px', opacity: 0.78 } }, pr.dynastyName + ' · Compat ' + pr.compatibility + '% · ' + pr.stage),
        ),
        el('button', { class: 'btn small', onclick: () => act(pRec, pr.stage === 'courting' ? 'rom:date:diner' : pr.affinity >= 10 ? 'rom:askout' : 'rom:compliment') },
          pr.stage === 'courting' ? 'Date' : pr.affinity >= 10 ? 'Ask Out' : 'Compliment'),
        pr.stage === 'courting' ? el('button', { class: 'btn small', onclick: () => act(pRec, 'rom:propose') }, 'Propose') : null,
      );
      container.append(row);
    }
  }
}

// ------------------------------------------------------------------ TAB 3: HOUSE, SUCCESSION, CLAIMS, FEUDS & MATCHMAKING
function renderHouseTab(G, container, rerender) {
  const pid = playerId(G);
  const dyn = dynastyOf(G, pid);
  if (!dyn) return;

  // Succession Line
  const heirs = successionLine(G, pid);
  container.append(el('div', { style: { fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: '#d4af37', margin: '4px 0 6px' } }, 'Line of Succession (Property, Businesses & Titles)'));
  if (!heirs.length) {
    container.append(el('div', { style: { fontSize: '12px', opacity: 0.7 } }, 'No living heirs recorded yet.'));
  } else {
    heirs.slice(0, 6).forEach((h, i) => {
      container.append(el('div', { style: { fontSize: '12.5px', padding: '4px 8px', borderBottom: '1px solid rgba(255,255,255,0.06)' } },
        el('b', { style: { color: '#e2c06b' } }, (i + 1) + '. '), h.name, ' — ', el('span', { style: { opacity: 0.78 } }, h.relation)));
    });
  }

  // Claims
  container.append(el('div', { style: { fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: '#d4af37', margin: '12px 0 5px' } }, 'Dynasty Claims (' + dyn.claims.length + ')'));
  if (!dyn.claims.length) container.append(el('div', { style: { fontSize: '12px', opacity: 0.7 } }, 'No active claims.'));
  for (const c of dyn.claims) {
    container.append(el('div', { style: { fontSize: '12px', padding: '5px 8px', borderRadius: '6px', background: 'rgba(255,255,255,0.04)', marginBottom: '4px' } },
      el('b', null, c.target), ' (' + c.kind + ') · Strength ' + c.strength + '%'));
  }

  // Alliances & Feuds
  const activeFeuds = dyn.feuds.filter((f) => !f.resolved);
  container.append(el('div', { style: { fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: '#d4af37', margin: '12px 0 5px' } }, 'Alliances (' + dyn.alliances.length + ') & Feuds (' + activeFeuds.length + ')'));
  for (const al of dyn.alliances) {
    const otherId = al.dynA === dyn.id ? al.dynB : al.dynA;
    const other = dynastyOf(G, otherId);
    container.append(el('div', { style: { fontSize: '12px', padding: '5px 8px', borderRadius: '6px', background: 'rgba(40,110,75,0.2)', marginBottom: '4px', color: '#c4f0d8' } },
      'Allied with ', el('b', null, other?.name || otherId), ' — ', al.via));
  }
  for (const f of activeFeuds) {
    const otherId = f.dynA === dyn.id ? f.dynB : f.dynA;
    const other = dynastyOf(G, otherId);
    container.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', padding: '5px 8px', borderRadius: '6px', background: 'rgba(130,30,40,0.24)', marginBottom: '4px', color: '#f5c2c7' } },
      el('span', null, 'Feud with ', el('b', null, other?.name || otherId), ' (', f.cause, ')'),
      el('button', { class: 'btn small', onclick: () => { resolveFeud(G, f.id); uiState.statusMsg = 'Reconciled feud with ' + (other?.name || otherId) + '.'; rerender(); } }, 'Reconcile'),
    ));
  }

  // Matchmaking for unmarried kin
  const unmarriedKin = dyn.livingMembers
    .map((m) => personOf(G, m.id))
    .filter((p) => p && p.id !== pid && !p.spouse && (yearOfDay(G) - p.born) >= 18);
  if (unmarriedKin.length) {
    container.append(el('div', { style: { fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: '#d4af37', margin: '12px 0 5px' } }, 'Matchmaking (Arrange House Alliances)'));
    const kin = unmarriedKin[0];
    const otherDyns = allDynasties(G).filter((d) => d.id !== dyn.id).slice(0, 6);
    for (const od of otherDyns) {
      const odFull = dynastyOf(G, od.id);
      const match = (odFull?.livingMembers || []).map((m) => personOf(G, m.id)).find((p) => p && !p.spouse && p.fem !== kin.fem && (yearOfDay(G) - p.born) >= 18);
      if (!match) continue;
      container.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', padding: '5px 8px', background: 'rgba(255,255,255,0.04)', borderRadius: '6px', marginBottom: '4px' } },
        el('span', null, kin.name + ' ↔ ' + match.name + ' (' + od.name + ')'),
        el('button', { class: 'btn small', onclick: () => { const r = proposeMatch(G, kin.id, match.id); uiState.statusMsg = r.text || r.why; rerender(); } }, 'Propose Match'),
      ));
      break;
    }
  }
}

// ------------------------------------------------------------------ TAB 4: EMERGENT CHRONICLE
function renderChronicleTab(G, container, rerender) {
  const store = genStore(G);
  const all = [...(store?.d?.chronicle || [])].reverse();
  const filters = ['all', 'birth', 'marriage', 'death', 'deed', 'feud', 'alliance'];
  const fbar = el('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '8px' } });
  for (const fk of filters) {
    fbar.append(el('button', {
      class: 'btn small',
      style: { fontSize: '10.5px', padding: '3px 7px', opacity: uiState.chronFilter === fk ? 1 : 0.65 },
      onclick: () => { uiState.chronFilter = fk; rerender(); },
    }, fk[0].toUpperCase() + fk.slice(1)));
  }
  container.append(fbar);

  const list = uiState.chronFilter === 'all' ? all : all.filter((e) => e.kind === uiState.chronFilter);
  if (!list.length) {
    container.append(el('div', { style: { fontSize: '12px', opacity: 0.7 } }, 'No chronicle entries yet for this filter.'));
    return;
  }
  for (const e of list.slice(0, 50)) {
    container.append(el('div', { class: 'item', style: { padding: '6px 4px', borderBottom: '1px solid rgba(255,255,255,0.07)' } },
      el('div', { style: { fontSize: '10.5px', color: '#d4af37' } }, 'Year ' + e.year + ' · Day ' + e.day + ' · ' + e.kind.toUpperCase()),
      el('div', { style: { fontFamily: 'var(--serif)', fontSize: '13px', marginTop: '2px' } }, e.text),
    ));
  }
}
