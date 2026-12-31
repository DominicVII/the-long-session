// The Forge — In-Game Phone App & Shared PWA UI
// Displays the Engine's live task board, plan/spec/test/diff viewer, Approve/Deny/Revert controls,
// autonomy selector, offline Engine chat thread, and 3D spatial world / cosmology view.
import { el, clear } from '../util.js';
import {
  ensureForge, senseAndRunCycle, approveTask, denyTask, revertTask,
  setAutonomy, chatWithEngine, forgeSummary, CHANGE_TYPES,
} from '../engine/forge.js';
import { spatialContext, PLANET_COSMOLOGY, collectAnomalies } from '../engine/cosmology.js';

const STATUS_COLOR = {
  shipped: '#7fd19a',
  review: '#e8cf96',
  queued: '#8ecae6',
  rolled_back: '#f28482',
  denied: '#9aa4b2',
};

const STATUS_LABEL = {
  shipped: 'Shipped',
  review: 'Awaiting Approval',
  queued: 'Queued',
  rolled_back: 'Rolled Back',
  denied: 'Denied',
};

function fmtVal(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

export function forgeView(G, host, opt = {}) {
  const state = opt.uiState || { tab: 'tasks', filter: 'all', selectedId: null };
  const onChange = opt.onChange || (() => {});

  function render() {
    clear(host);
    const F = ensureForge(G);
    if (!F) { host.append(el('p', { class: 'note' }, 'No active world loaded.')); return; }
    const sum = forgeSummary(G);
    const wrap = el('div', { class: 'forge-app', style: { display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', lineHeight: '1.4', color: '#eef2f7' } });

    // Header card
    const head = el('div', { style: { padding: '10px 12px', borderRadius: '10px', border: '1px solid rgba(232,207,150,.32)', background: 'linear-gradient(180deg, rgba(24,30,42,.95), rgba(14,18,26,.95))' } });
    const topRow = el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
      el('div', {},
        el('div', { style: { fontWeight: '700', fontSize: '15px', letterSpacing: '.08em', textTransform: 'uppercase', color: '#e8cf96' } }, '⚒ The Forge'),
        el('div', { style: { fontSize: '11px', opacity: 0.78 } }, 'One Nation Engine · Offline Sandbox · Day ' + (G?.career?.s?.day ?? 1))
      ),
      el('button', {
        type: 'button',
        class: 'btn small primary',
        style: { minHeight: '36px', padding: '6px 12px', borderRadius: '8px', border: '1px solid #e8cf96', background: 'rgba(232,207,150,.18)', color: '#f6e7c1', fontWeight: '600', cursor: 'pointer' },
        onclick: () => { const t = senseAndRunCycle(G); if (t) state.selectedId = t.id; onChange(); render(); },
      }, 'Run Engine Cycle')
    );

    // Autonomy selector
    const autoRow = el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', flexWrap: 'wrap' } },
      el('span', { style: { fontSize: '11px', opacity: 0.75, marginRight: '2px' } }, 'Autonomy:')
    );
    const modes = [['manual', 'Manual'], ['auto_small', 'Auto (Small)'], ['full', 'Full']];
    for (const [m, lbl] of modes) {
      const active = F.autonomy === m;
      autoRow.append(el('button', {
        type: 'button',
        style: { minHeight: '32px', padding: '4px 10px', borderRadius: '7px', fontSize: '11.5px', cursor: 'pointer', border: '1px solid ' + (active ? '#e8cf96' : 'rgba(255,255,255,.16)'), background: active ? 'rgba(232,207,150,.22)' : 'rgba(255,255,255,.04)', color: active ? '#fff4d6' : '#cbd5e1', fontWeight: active ? '600' : '400' },
        onclick: () => { setAutonomy(G, m); onChange(); render(); },
      }, lbl));
    }

    // Stats strip
    const stats = el('div', { style: { display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap', fontSize: '11px' } },
      el('span', { style: { padding: '2px 7px', borderRadius: '99px', background: 'rgba(127,209,154,.14)', color: '#7fd19a' } }, 'Shipped: ' + sum.counts.shipped),
      el('span', { style: { padding: '2px 7px', borderRadius: '99px', background: 'rgba(232,207,150,.14)', color: '#e8cf96' } }, 'Review: ' + sum.counts.review),
      el('span', { style: { padding: '2px 7px', borderRadius: '99px', background: 'rgba(242,132,130,.14)', color: '#f28482' } }, 'Rolled Back: ' + sum.counts.rolled_back),
      el('span', { style: { padding: '2px 7px', borderRadius: '99px', background: 'rgba(255,255,255,.08)', color: '#cbd5e1' } }, 'Mistakes: ' + sum.mistakes),
      el('span', { style: { padding: '2px 7px', borderRadius: '99px', background: 'rgba(255,255,255,.06)', color: '#94a3b8' } }, (sum.bytes / 1024).toFixed(1) + ' KB')
    );
    head.append(topRow, autoRow, stats);
    wrap.append(head);

    // Main tab switcher
    const tabs = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' } });
    for (const [id, lbl] of [['tasks', 'Task Board'], ['chat', 'Engine Chat'], ['world', '3D & Cosmos']]) {
      const on = state.tab === id;
      tabs.append(el('button', {
        type: 'button',
        style: { minHeight: '38px', borderRadius: '8px', cursor: 'pointer', fontSize: '12.5px', fontWeight: on ? '600' : '400', border: '1px solid ' + (on ? '#e8cf96' : 'rgba(255,255,255,.12)'), background: on ? 'rgba(232,207,150,.18)' : 'rgba(255,255,255,.04)', color: on ? '#fff4d6' : '#cbd5e1' },
        onclick: () => { state.tab = id; render(); },
      }, lbl));
    }
    wrap.append(tabs);

    if (state.tab === 'tasks') {
      // Filter chips
      const frow = el('div', { style: { display: 'flex', gap: '5px', flexWrap: 'wrap' } });
      for (const [fk, fl] of [['all', 'All'], ['review', 'Review'], ['shipped', 'Shipped'], ['rolled_back', 'Rolled Back']]) {
        const on = state.filter === fk;
        frow.append(el('button', {
          type: 'button',
          style: { minHeight: '30px', padding: '3px 9px', borderRadius: '99px', fontSize: '11px', cursor: 'pointer', border: '1px solid ' + (on ? '#e8cf96' : 'rgba(255,255,255,.14)'), background: on ? 'rgba(232,207,150,.18)' : 'transparent', color: on ? '#fff' : '#94a3b8' },
          onclick: () => { state.filter = fk; render(); },
        }, fl));
      }
      wrap.append(frow);

      const list = F.tasks.filter((t) => state.filter === 'all' || t.status === state.filter);
      if (!list.length) {
        wrap.append(el('div', { style: { padding: '14px', borderRadius: '8px', border: '1px dashed rgba(255,255,255,.16)', textAlign: 'center', opacity: 0.75 } }, 'No tasks in this view yet. Tap "Run Engine Cycle" or request a build in Engine Chat.'));
      } else {
        if (!state.selectedId || !list.some((t) => t.id === state.selectedId)) state.selectedId = list[0].id;
        const listBox = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '185px', overflowY: 'auto' } });
        for (const t of list) {
          const sel = t.id === state.selectedId;
          const col = STATUS_COLOR[t.status] || '#cbd5e1';
          listBox.append(el('button', {
            type: 'button',
            style: { textAlign: 'left', padding: '8px 10px', borderRadius: '8px', cursor: 'pointer', border: '1px solid ' + (sel ? col : 'rgba(255,255,255,.1)'), background: sel ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.03)', color: '#eef2f7', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' },
            onclick: () => { state.selectedId = t.id; render(); },
          },
            el('div', {},
              el('div', { style: { fontWeight: '600', fontSize: '12.5px' } }, t.id + ' · ' + (t.spec?.title || 'Untitled')),
              el('div', { style: { fontSize: '11px', opacity: 0.72 } }, (CHANGE_TYPES[t.spec?.type]?.label || t.spec?.type || 'spec') + ' · Day ' + t.createdDay)
            ),
            el('span', { style: { fontSize: '10.5px', fontWeight: '600', padding: '2px 7px', borderRadius: '99px', border: '1px solid ' + col, color: col, whiteSpace: 'nowrap' } }, STATUS_LABEL[t.status] || t.status)
          ));
        }
        wrap.append(listBox);

        // Detail card for selected task
        const cur = list.find((t) => t.id === state.selectedId) || list[0];
        if (cur) {
          const col = STATUS_COLOR[cur.status] || '#cbd5e1';
          const card = el('div', { 'data-forge-detail': cur.id, style: { padding: '11px 12px', borderRadius: '10px', border: '1px solid rgba(255,255,255,.15)', background: 'rgba(12,16,24,.92)', display: 'flex', flexDirection: 'column', gap: '8px' } });
          card.append(
            el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
              el('div', { style: { fontWeight: '700', fontSize: '14px', color: '#f6e7c1' } }, cur.id + ' — ' + (cur.spec?.title || 'Task')),
              el('span', { style: { fontSize: '11px', fontWeight: '700', color: col } }, STATUS_LABEL[cur.status] || cur.status)
            ),
            el('div', { style: { fontSize: '11px', opacity: 0.75 } }, 'Source: ' + cur.source + (cur.ipAssetId ? ' · IP: ' + cur.ipAssetId : ''))
          );

          // Plan section
          card.append(
            el('div', { style: { fontSize: '11px', textTransform: 'uppercase', letterSpacing: '.1em', color: '#e8cf96', fontWeight: '600' } }, 'Plan'),
            el('div', { style: { fontSize: '12px', opacity: 0.92 } }, cur.plan?.why || ''),
            cur.plan?.spatialNote ? el('div', { style: { fontSize: '11px', opacity: 0.72 } }, '3D context: ' + cur.plan.spatialNote) : null
          );

          // Spec / Code section
          card.append(
            el('div', { style: { fontSize: '11px', textTransform: 'uppercase', letterSpacing: '.1em', color: '#e8cf96', fontWeight: '600' } }, 'Authored Spec (Sandbox DSL)'),
            el('pre', { style: { margin: 0, padding: '8px', borderRadius: '7px', background: 'rgba(0,0,0,.45)', fontSize: '11px', overflowX: 'auto', maxHeight: '140px', color: '#a7f3d0', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' } }, JSON.stringify(cur.spec, null, 2))
          );

          // Sandbox test results & critic
          if (cur.test) {
            const m = cur.test.metrics || {};
            const tbox = el('div', { style: { padding: '7px 9px', borderRadius: '7px', background: cur.test.passed ? 'rgba(127,209,154,.1)' : 'rgba(242,132,130,.12)', border: '1px solid ' + (cur.test.passed ? 'rgba(127,209,154,.35)' : 'rgba(242,132,130,.4)') } },
              el('div', { style: { fontWeight: '600', fontSize: '11.5px', color: cur.test.passed ? '#7fd19a' : '#f28482' } },
                (cur.test.passed ? '✓ Sandbox Dry-Run PASSED' : '✕ Sandbox Dry-Run FAILED') + ' · ' + (m.execMs ?? 0) + 'ms · FPS cost ' + (m.fpsCost ?? 0) + 'ms · ' + (m.bytes ?? 0) + ' B · risk: ' + (cur.review?.risk || cur.test.riskLevel)
              )
            );
            for (const err of (cur.test.errors || [])) tbox.append(el('div', { style: { fontSize: '11px', color: '#fca5a5', marginTop: '3px' } }, '• ' + err));
            for (const note of (cur.review?.notes || [])) tbox.append(el('div', { style: { fontSize: '11px', opacity: 0.85, marginTop: '3px' } }, note));
            if (cur.rollbackReason) tbox.append(el('div', { style: { fontSize: '11px', color: '#fca5a5', marginTop: '3px', fontWeight: '600' } }, 'Rollback: ' + cur.rollbackReason));
            card.append(tbox);
          }

          // Diff section
          const diffs = cur.diff?.length ? cur.diff : (cur.test?.previewDiff || []);
          if (diffs.length) {
            const dbox = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '3px' } },
              el('div', { style: { fontSize: '11px', textTransform: 'uppercase', letterSpacing: '.1em', color: '#e8cf96', fontWeight: '600' } }, cur.status === 'shipped' ? 'Applied Diff' : 'Preview Diff')
            );
            for (const d of diffs) {
              dbox.append(el('div', { style: { fontSize: '11px', fontFamily: 'ui-monospace, monospace', padding: '3px 6px', borderRadius: '5px', background: 'rgba(255,255,255,.04)' } }, d.path + ': ' + fmtVal(d.before) + ' → ' + fmtVal(d.after)));
            }
            card.append(dbox);
          }

          // Action buttons
          const act = el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '2px' } });
          if (cur.status === 'review') {
            act.append(
              el('button', { type: 'button', style: { flex: '1', minHeight: '40px', borderRadius: '8px', border: '1px solid #7fd19a', background: 'rgba(127,209,154,.2)', color: '#d8f8e1', fontWeight: '600', cursor: 'pointer' }, onclick: () => { approveTask(G, cur.id); onChange(); render(); } }, 'Approve & Ship'),
              el('button', { type: 'button', style: { flex: '1', minHeight: '40px', borderRadius: '8px', border: '1px solid #f28482', background: 'rgba(242,132,130,.15)', color: '#ffd6d6', fontWeight: '600', cursor: 'pointer' }, onclick: () => { denyTask(G, cur.id); onChange(); render(); } }, 'Deny')
            );
          } else if (cur.status === 'shipped') {
            act.append(
              el('button', { type: 'button', style: { minHeight: '40px', padding: '6px 14px', borderRadius: '8px', border: '1px solid #f28482', background: 'rgba(242,132,130,.16)', color: '#ffd6d6', fontWeight: '600', cursor: 'pointer' }, onclick: () => { revertTask(G, cur.id); onChange(); render(); } }, 'Revert Change')
            );
          }
          if (act.childNodes.length) card.append(act);
          wrap.append(card);
        }
      }
    } else if (state.tab === 'chat') {
      const form = el('form', { style: { display: 'flex', gap: '6px' }, onsubmit: (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; inp.value = ''; chatWithEngine(G, v); onChange(); render(); } });
      const inp = el('input', { type: 'text', placeholder: 'Ask the Engine or request a build (e.g. Build a clinic)...', style: { flex: '1', minHeight: '42px', padding: '8px 10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.18)', background: 'rgba(0,0,0,.35)', color: '#fff', fontSize: '13px' } });
      const send = el('button', { type: 'submit', style: { minHeight: '42px', padding: '0 14px', borderRadius: '8px', border: '1px solid #e8cf96', background: 'rgba(232,207,150,.2)', color: '#fff4d6', fontWeight: '600', cursor: 'pointer' } }, 'Send');
      form.append(inp, send);
      wrap.append(form);
      const log = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '320px', overflowY: 'auto' } });
      if (!F.chat.length) log.append(el('div', { style: { opacity: 0.7, fontSize: '12px', padding: '10px' } }, 'Start a thread: type a question about the Republic or start with Build / Create / Launch / Tune to queue a sandboxed change.'));
      for (const m of F.chat) {
        const isEng = m.from === 'engine';
        log.append(el('div', { style: { padding: '8px 10px', borderRadius: '9px', alignSelf: isEng ? 'flex-start' : 'flex-end', maxWidth: '92%', border: '1px solid ' + (isEng ? 'rgba(232,207,150,.25)' : 'rgba(142,202,230,.3)'), background: isEng ? 'rgba(24,30,42,.9)' : 'rgba(30,52,72,.8)' } },
          el('div', { style: { fontSize: '10.5px', opacity: 0.7, marginBottom: '2px' } }, (isEng ? 'The Engine' : m.from) + ' · Day ' + m.d),
          el('div', { style: { fontSize: '12.5px' } }, m.text)
        ));
      }
      wrap.append(log);
    } else {
      // 3D Spatial Model & Cosmology tab
      const sp = spatialContext(G);
      const anoms = collectAnomalies(G);
      const box = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });
      box.append(
        el('div', { style: { padding: '10px', borderRadius: '9px', background: 'rgba(12,16,24,.9)', border: '1px solid rgba(255,255,255,.12)' } },
          el('div', { style: { fontSize: '11px', textTransform: 'uppercase', letterSpacing: '.1em', color: '#e8cf96', fontWeight: '600', marginBottom: '4px' } }, '3D Spatial World Model'),
          el('div', { style: { fontSize: '12px' } }, sp.summary),
          el('div', { style: { fontSize: '11px', opacity: 0.75, marginTop: '4px' } }, 'Coords: (' + sp.x + ', y=' + sp.y + ', ' + sp.z + ') · Ground: ' + sp.groundY + 'm · Floor ' + sp.floor + ' · Sun alt: ' + sp.sky.sunAltDeg + '° · Moon: ' + sp.sky.moonLabel)
        ),
        el('div', { style: { padding: '10px', borderRadius: '9px', background: 'rgba(12,16,24,.9)', border: '1px solid rgba(255,255,255,.12)' } },
          el('div', { style: { fontSize: '11px', textTransform: 'uppercase', letterSpacing: '.1em', color: '#e8cf96', fontWeight: '600', marginBottom: '4px' } }, 'Planet ' + PLANET_COSMOLOGY.planetName + ' · Continents & Seas'),
          el('div', { style: { fontSize: '11.5px', opacity: 0.88 } }, PLANET_COSMOLOGY.continents.map((c) => c.name).join(' · ')),
          el('div', { style: { fontSize: '11px', opacity: 0.72, marginTop: '4px' } }, 'Seas: ' + PLANET_COSMOLOGY.oceans.join(', '))
        ),
        el('div', { style: { padding: '10px', borderRadius: '9px', background: 'rgba(12,16,24,.9)', border: '1px solid rgba(255,255,255,.12)' } },
          el('div', { style: { fontSize: '11px', textTransform: 'uppercase', letterSpacing: '.1em', color: '#e8cf96', fontWeight: '600', marginBottom: '4px' } }, 'State Anomalies (Noticed by The Seam-Watchers)'),
          el('div', { style: { fontSize: '11.5px', opacity: 0.85 } }, anoms.length ? anoms.map((a) => '• ' + a.detail).join('\n') : 'No unusual state seams observed yet.')
        )
      );
      wrap.append(box);
    }

    host.append(wrap);
  }

  render();
  return { render };
}
