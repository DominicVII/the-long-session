#!/usr/bin/env node
/* 20261125n NEPTUNE: institutional documents and the Engine's "mind it made", on a COPY of a career.
   Every restyled document opens, draws, scrolls, shows no internal field names, every tagged number equals the career value
   behind it (window.onumDoc.check), controls are reachable (elementFromPoint after scrolling into view), and opening them
   does not grow the save more than 10%.
   20261125n4 NEPTUNE: adds the Union Exchange market report (kind "market"): every digit on it sits inside a number that
   onumDoc.check recomputes from ONUM.market, it is listed in the index and linked from the Exchange panel.
   20261204n5 NEPTUNE: adds the live redraw of an open market report (a forced exchange tick while it is open redraws it, and
   every number matches again; the chosen listing, range, scroll and focus are kept; closed, nothing is redrawn) and flat candles drawn as flat ticks.
   drawn as a line of session closes (flat when the guilder is flat; no seeded highs, lows or volume on the guilder).
   Usage: node qa/nov25-docs.mjs <worktree> --save <copy.json> [--size 1280x720] */
import fs from "node:fs";
import path from "node:path";
import { startServer, launch, newPage, seedIdb, continueCareer, delay } from "./nov17-lib.mjs";
const ROOT = path.resolve(process.argv[2] || ".");
const si = process.argv.indexOf("--save"), SAVE = si > 0 ? process.argv[si + 1] : process.env.ONUM_SAVE;
const zi = process.argv.indexOf("--size"), [VW, VH] = (zi > 0 ? process.argv[zi + 1] : "1280x720").split("x").map(Number);
let bad = 0; const ok = (name, pass, info) => { if (!pass) bad++; console.log((pass ? "PASS " : "FAIL ") + name + (info !== undefined ? "  " + JSON.stringify(info).slice(0, 400) : "")); };
const server = await startServer(ROOT), origin = "http://127.0.0.1:" + server.address().port;
const browser = await launch();
try {
  const errs = []; const pg = await newPage(browser, errs); await pg.setViewport({ width: VW, height: VH });
  await seedIdb(pg, origin, fs.readFileSync(SAVE, "utf8")); await continueCareer(pg, origin, ""); await delay(4000);
  const size = () => pg.evaluate(() => {
    const seen = new WeakSet();
    const ser = (v) => {
      if (v === null || typeof v !== "object") return JSON.stringify(v);
      if (v.isObject3D || v.isBufferGeometry || v.isMaterial || v.isTexture || v.nodeType) return '"[Obj]"';
      if (seen.has(v)) return '"[C]"';
      seen.add(v);
      if (Array.isArray(v)) return "[" + v.map((x) => ser(x) ?? "null").join(",") + "]";
      const out = [];
      for (const k of Object.keys(v)) { const r = ser(v[k]); if (r !== undefined) out.push(JSON.stringify(k) + ":" + r); }
      return "{" + out.join(",") + "}";
    };
    return ser(NEPTUNE.debug().G).length;
  });
  const s0 = await size();
  const close = () => pg.evaluate(() => { const c = document.getElementById("gcClose"); if (c) c.click(); });
  const kinds = ["paper", "intel", "econ", "polls", "election", "district", "made", "market"];
  for (const k of kinds) {
    const arg = k === "paper" ? await pg.evaluate(() => { const L = window.onumAcademy ? window.onumAcademy.list() : []; return L.length ? L[L.length - 1].no : null; }) : null;
    if (k === "paper" && arg == null) { ok("paper: no Academy paper in this career (skipped)", true); continue; }
    await pg.evaluate((k, a) => window.onumDoc.open(k, a), k, arg); await delay(1200);
    const r = await pg.evaluate(async (k) => {
      if (k === "market") window.onumDoc.open("market"); /* the exchange ticks every 20 s: draw and check in one go */
      const c = document.getElementById("card"), v = document.getElementById("veil");
      const tags = (c.innerText.match(/\((?:calendar|weather|(?:you|country|world|treasury|money|eng|states|dist|adv)\.[A-Za-z.]+)\)/g) || []);
      const chk = window.onumDoc.check(c); const d = c.querySelector(".od-doc,.od-plain"); const dr = (c.querySelector(".od-doc") || c).getBoundingClientRect();
      const clip = [...c.querySelectorAll("svg.od-chart,.od-tw,.od-tiles")].filter(e => { const q = e.getBoundingClientRect(); return q.width > 2 && (q.right > dr.right + 1 || q.left < dr.left - 1); }).length + [...c.querySelectorAll(".od-tw")].filter(e => e.scrollWidth > e.clientWidth + 2).length;
      const sc = [c, v].find(e => e && e.scrollHeight > e.clientHeight + 4); let scrolls = true; if (sc) { const t = sc.scrollTop; sc.scrollTop = t + 150; scrolls = sc.scrollTop > t; sc.scrollTop = t; }
      const miss = []; for (const e of [...c.querySelectorAll("button,select,input:not([type=hidden])")].filter(e => e.getClientRects().length && !(e.closest("details:not([open])") && !e.closest("summary")))) {
        e.scrollIntoView({ block: "center" }); await new Promise(r => requestAnimationFrame(r)); const q = e.getBoundingClientRect(); const t = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, q.left + Math.min(20, q.width / 2))), Math.min(innerHeight - 1, Math.max(0, q.top + q.height / 2)));
        if (!(t && (t === e || e.contains(t)))) miss.push((e.textContent || e.id).trim().slice(0, 24)); }
      return { drawn: !!d, tags, chk: { n: chk.n, ok: chk.ok, bad: chk.bad.slice(0, 3) }, clip, scrolls, miss };
    }, k);
    ok(k + ": drawn, no field names on screen", r.drawn && !r.tags.length, r.tags);
    ok(k + ": every tagged number equals the career (" + r.chk.ok + "/" + r.chk.n + ")", r.chk.ok === r.chk.n, r.chk.bad);
    ok(k + ": charts and tables fit at " + VW + "x" + VH, r.clip === 0, r.clip);
    ok(k + ": scrolls, and every control is reachable", r.scrolls && !r.miss.length, r.miss);
    await close(); await delay(500);
  }
  const made = await pg.evaluate(async () => { window.onumDoc.open("made"); await new Promise(r => setTimeout(r, 900)); const t = document.getElementById("card").innerText; return { plain: /In plain words/.test(t), old: /Lines folded in:|Times asked:|What could not be had \(/.test(t), cards: document.querySelectorAll("#card .od-fact").length }; });
  ok("Engine: the mind it made reads in plain words (no 'Lines folded in' / 'What could not be had (…)')", made.plain && !made.old, made);
  const ask = await pg.evaluate(() => { const e = window.ONUM && ONUM.engine ? ONUM.engine.ask("cloud") : null; return e && !(e.confidence > 0); });
  ok("Engine: a single shared word is refused, not answered (r4 accessor)", ask);
  const mk = await pg.evaluate(() => {
    window.onumDoc.open("market"); const doc = document.querySelector("#card .od-doc--market"); if (!doc) return { drawn: false };
    const chk = window.onumDoc.check(doc); const loose = []; const w = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())) { if (!/\d/.test(t.nodeValue)) continue; const p = t.parentElement; if (p.closest("svg") || p.closest(".od-n[data-src]")) continue; loose.push(t.nodeValue.trim().slice(0, 40)); }
    const srcs = [...doc.querySelectorAll(".od-n[data-src]")].map(e => e.getAttribute("data-src")); const notMkt = srcs.filter(x => !/^=mkt:/.test(x));
    const hs = [...doc.querySelectorAll(".od-h")].map(e => e.textContent); const c = document.getElementById("gcClose"); if (c) c.click();
    window.onumDoc.index(); const inIndex = !!document.querySelector('#card [data-oddoc="market"]'); const c2 = document.getElementById("gcClose"); if (c2) c2.click();
    return { drawn: true, n: chk.n, ok: chk.ok, bad: chk.bad.slice(0, 3), loose: loose.slice(0, 5), notMkt: notMkt.slice(0, 5), hs, inIndex, candles: doc.querySelectorAll("svg.od-chart rect").length };
  });
  ok("market: every number equals ONUM.market (" + mk.ok + "/" + mk.n + ")", mk.drawn && mk.n > 0 && mk.ok === mk.n && !mk.notMkt.length, { bad: mk.bad, notMkt: mk.notMkt });
  ok("market: no digit on the page outside a checked number", mk.drawn && !mk.loose.length, mk.loose);
  ok("market: candles with volume, listings, performance, analyst note, accounts, holdings; listed in the index", mk.drawn && mk.candles > 0 && ["Price and volume", "Listings", "Historical performance", "Company accounts", "Holdings and storefronts"].every(h => mk.hs.includes(h)) && mk.inIndex, { hs: mk.hs, inIndex: mk.inIndex });
  /* 20261204n5: flat candles (o = h = l = c) are drawn as horizontal ticks; candles with a range are unchanged */
  const fl = await pg.evaluate(() => {
    const out = {};
    for (const tk of ["UGL", "DOCK"]) {
      window.onumDoc.open("market", tk); const doc = document.querySelector("#card .od-doc--market"); if (!doc) { out[tk] = { drawn: false }; continue; }
      const S = ONUM.market.snapshot(false); const C = (tk === "UGL" ? S.guilder.candles : (S.stocks.find(s => s.ticker === tk) || {}).candles) || [];
      const svg = doc.querySelector("svg.od-chart");
      const flatData = C.filter(c => c.o === c.h && c.h === c.l && c.l === c.c).length;
      const flatDrawn = svg ? svg.querySelectorAll("line.od-cflat").length : -1;
      const horiz = svg ? [...svg.querySelectorAll("line.od-cflat")].every(l => l.getAttribute("y1") === l.getAttribute("y2")) : false;
      const bodies = svg ? [...svg.querySelectorAll("rect")].length : 0;
      out[tk] = { drawn: true, sessions: C.length, flatData, flatDrawn, horiz, bodies, chk: (() => { const c = window.onumDoc.check(doc); return { n: c.n, ok: c.ok }; })() };
    }
    return out;
  });
  for (const tk of ["UGL", "DOCK"]) { const f = fl[tk];
    ok("market " + tk + ": sessions with o = h = l = c drawn as flat ticks (" + f.flatDrawn + " drawn, " + f.flatData + " on the book)", f.drawn && f.flatDrawn === f.flatData && f.horiz, f); }
  const lv = await pg.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    /* pick DOCK and a range by real button clicks, scroll down a little */
    const pick = sel => { const b = document.querySelector(sel); if (b) { b.click(); return true; } return false; };
    const a1 = pick('#card .od-doc--market [aria-label="Listing"] [data-odmk^="DOCK"]'); await wait(150);
    const rb = [...document.querySelectorAll('#card .od-doc--market [aria-label="Range"] [data-odmk]')].find(b => !b.classList.contains("is-on")); if (rb) rb.click(); await wait(150);
    const doc0 = document.querySelector("#card .od-doc--market"); const arg0 = doc0 && doc0.getAttribute("data-od-mkarg");
    const sc = [document.getElementById("card"), document.getElementById("veil")].find(e => e && e.scrollHeight > e.clientHeight + 4);
    if (sc) sc.scrollTop = 120; const top0 = sc ? sc.scrollTop : 0;
    const fb = doc0 && doc0.querySelector('[data-odmk="' + arg0 + '"]'); if (fb) fb.focus({ preventScroll: true });
    const before = { live: doc0 && doc0.getAttribute("data-od-live"), chk: window.onumDoc.check(doc0) };
    await wait(3200); /* two idle checks: nothing moved, so nothing should redraw */
    const idle = document.querySelector("#card .od-doc--market").getAttribute("data-od-live");
    const b = ONUM.market.snapshot(false).stocks.map(s => s.px).join(",");
    ONUM.market.tick("qa-live"); await wait(400);
    const a = ONUM.market.snapshot(false).stocks.map(s => s.px).join(",");
    const doc1 = document.querySelector("#card .od-doc--market");
    const after = { live: doc1.getAttribute("data-od-live"), why: doc1.getAttribute("data-od-live-why"), arg: doc1.getAttribute("data-od-mkarg"), chk: window.onumDoc.check(doc1), top: sc ? sc.scrollTop : 0,
      focus: document.activeElement && document.activeElement.getAttribute ? document.activeElement.getAttribute("data-odmk") : null, on: [...doc1.querySelectorAll(".od-segb.is-on")].map(e => e.textContent) };
    return { a1, arg0, moved: a !== b, before, idle, after, top0 };
  });
  ok("market live: open report redraws after an exchange tick while open (tick moved prices: " + lv.moved + ")", lv.moved && lv.after.live && lv.after.live !== lv.before.live, { before: lv.before.live, after: lv.after.live, why: lv.after.why });
  ok("market live: after the redraw every number matches ONUM.market (" + lv.after.chk.ok + "/" + lv.after.chk.n + ")", lv.after.chk.n > 0 && lv.after.chk.ok === lv.after.chk.n, lv.after.chk.bad);
  ok("market live: idle checks do not redraw", lv.idle === lv.before.live, { before: lv.before.live, idle: lv.idle });
  ok("market live: chosen listing and range kept (" + lv.arg0 + ")", lv.arg0 && lv.after.arg === lv.arg0 && /DOCK/.test(lv.after.on.join(" ")), { arg0: lv.arg0, after: lv.after.arg, on: lv.after.on });
  ok("market live: scroll position and focus kept", lv.after.top === lv.top0 && (lv.after.focus == null || lv.after.focus === lv.arg0), { top0: lv.top0, top: lv.after.top, focus: lv.after.focus });
  const cl = await pg.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const c = document.getElementById("gcClose"); if (c) c.click(); await wait(300);
    const hidden = document.getElementById("veil").hidden;
    const d0 = document.querySelector("#card .od-doc--market"), live0 = d0 && d0.getAttribute("data-od-live"), html0 = d0 && d0.outerHTML;
    ONUM.market.tick("qa-closed"); await wait(3400);
    const d1 = document.querySelector("#card .od-doc--market");
    return { hidden, veilHiddenAfter: document.getElementById("veil").hidden, live0, live1: d1 && d1.getAttribute("data-od-live"), unchanged: !!(d0 && d1 && d0 === d1 && html0 === d1.outerHTML) };
  });
  ok("market live: closed report stays closed and is not redrawn after a tick", cl.hidden && cl.veilHiddenAfter && cl.unchanged, cl);
  const s1 = await size(); ok("opening every document grows the career under 10%", s1 > 0 && (s1 - s0) / s0 < 0.1, { s0, s1 });
  ok("no page errors", !errs.length, errs.slice(0, 3));
} catch (e) { ok("run", false, String(e && e.stack || e).slice(0, 300)); }
await browser.close(); server.close(); console.log(bad ? "\nFAILED " + bad : "\nall passed"); process.exit(bad ? 1 : 0);
