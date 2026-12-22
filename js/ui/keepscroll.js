// A panel that redraws itself after a click keeps its place. Many panels rebuild their contents from scratch when
// something changes (a lever moved, an item bought, a reply sent); without this they would jump back to the top.
// A rebuild of the same page (its heading unchanged) is put back where it was; a new page starts at the top.
const sig = (e) => (e.querySelector?.('h1,h2,h3,h4,.kick') || null)?.textContent?.slice(0, 80) || '';
function scrollerOf(e) {
  for (let n = e; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    if (n.scrollTop > 2) { const o = getComputedStyle(n).overflowY; if (o === 'auto' || o === 'scroll') return n; }
  }
  return null;
}
function guard(e) {
  const sc = scrollerOf(e); if (!sc) return;
  const top = sc.scrollTop, s0 = sig(sc);
  const put = () => { if (!sc.isConnected || sig(sc) !== s0) return; if (sc.scrollTop < top - 2) sc.scrollTop = top; };
  queueMicrotask(put); requestAnimationFrame(put); setTimeout(put, 80); setTimeout(put, 300);   // content that arrives late (an import) too
}
export function keepScroll() {
  if (Element.prototype._keepScroll) return; Element.prototype._keepScroll = true;
  const rc = Element.prototype.replaceChildren;
  Element.prototype.replaceChildren = function (...a) { try { if (this.firstChild) guard(this); } catch (e) { } return rc.apply(this, a); };
  const d = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  if (d?.set) Object.defineProperty(Element.prototype, 'innerHTML', { ...d, set(v) { try { if (v === '' && this.firstElementChild) guard(this); } catch (e) { } d.set.call(this, v); } });
}
// for a container that throws away its scrolling child and makes a new one (the phone): remember by page
export function holdScroll(key, oldBody, newBody, store) {
  // (two redraws in a row: the first body may not have been put back yet, so it carries the place it wants)
  if (oldBody && store.key === key) store.top = Math.max(oldBody._top ?? oldBody.scrollTop, oldBody._want || 0); else store.top = 0;
  store.key = key; const top = store.top; if (!top) return;
  newBody._want = top; newBody.scrollTop = top;
  const put = () => { if (newBody.isConnected && newBody.scrollTop < top - 2) newBody.scrollTop = top; };
  newBody.addEventListener('wheel', () => { newBody._want = 0; }, { once: true, passive: true }); newBody.addEventListener('touchstart', () => { newBody._want = 0; }, { once: true, passive: true });
  setTimeout(() => { newBody._want = 0; }, 400);
  requestAnimationFrame(put); setTimeout(put, 80); setTimeout(put, 300);
}
