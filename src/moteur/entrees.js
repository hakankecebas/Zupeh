// Clavier, souris, manette et tactile ramenés aux mêmes commandes : un axe, la vue, et six boutons.
const TOUCHES = { Space: 'saut', ShiftLeft: 'a', ShiftRight: 'a', KeyE: 'b', KeyF: 'c', KeyR: 'd', KeyX: 'bas', ControlLeft: 'bas' };
const BOUTONS = ['saut', 'a', 'b', 'c', 'd', 'bas'];

export class Entrees {
  constructor(zone) {
    this.zone = zone; this.axe = { x: 0, y: 0 }; this.vue = { x: 0, y: 0 }; this.actif = false; this.tactile = matchMedia('(pointer:coarse)').matches;
    for (const b of BOUTONS) this[b] = { bas: false };
    this.rappel = () => {}; this.touches = new Set(); this.stick = null; this.regard = null; this.sensibilite = 1;
    addEventListener('keydown', e => { if (!this.actif || e.repeat) return; this.touches.add(e.code); if (TOUCHES[e.code]) { this.bouton(TOUCHES[e.code], true); e.preventDefault(); } });
    addEventListener('keyup', e => { this.touches.delete(e.code); if (TOUCHES[e.code]) this.bouton(TOUCHES[e.code], false); });
    addEventListener('blur', () => this.relacher());
    zone.addEventListener('contextmenu', e => e.preventDefault());
    zone.addEventListener('mousedown', e => { if (!this.actif || this.tactile) return; if (document.pointerLockElement !== zone) { try { zone.requestPointerLock()?.catch?.(() => {}); } catch { /* non disponible */ } return; } this.bouton(e.button === 2 ? 'b' : 'a', true); });
    addEventListener('mouseup', e => { if (!this.tactile) this.bouton(e.button === 2 ? 'b' : 'a', false); });
    addEventListener('mousemove', e => { if (this.actif && document.pointerLockElement === zone) { this.vue.x += e.movementX * .0023 * this.sensibilite; this.vue.y += e.movementY * .0023 * this.sensibilite; } });
    zone.addEventListener('touchstart', e => this.debut(e), { passive: false }); zone.addEventListener('touchmove', e => this.glisse(e), { passive: false });
    for (const n of ['touchend', 'touchcancel']) zone.addEventListener(n, e => this.fin(e));
  }
  bouton(n, bas) { if (this[n].bas === bas || (bas && !this.actif)) return; this[n].bas = bas; this.rappel(n, bas); }
  relacher() { this.touches.clear(); for (const b of BOUTONS) this.bouton(b, false); this.stick = this.regard = null; this.axe.x = this.axe.y = 0; this.surStick?.(null); }
  debut(e) {
    if (!this.actif) return; e.preventDefault(); this.tactile = true;
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * .45 && !this.stick) { this.stick = { id: t.identifier, x: t.clientX, y: t.clientY }; this.surStick?.({ x: t.clientX, y: t.clientY, dx: 0, dy: 0 }); }
      else if (!this.regard) this.regard = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  }
  glisse(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const s = this.stick, r = this.regard;
      if (s?.id === t.identifier) { let dx = t.clientX - s.x, dy = t.clientY - s.y; const R = 48, l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } this.jx = dx / R; this.jy = -dy / R; this.surStick?.({ x: s.x, y: s.y, dx, dy }); }
      else if (r?.id === t.identifier) { this.vue.x += (t.clientX - r.x) * .0062 * this.sensibilite; this.vue.y += (t.clientY - r.y) * .0055 * this.sensibilite; r.x = t.clientX; r.y = t.clientY; this.dernierRegard = performance.now(); }
    }
  }
  fin(e) { for (const t of e.changedTouches) { if (this.stick?.id === t.identifier) { this.stick = null; this.jx = this.jy = 0; this.surStick?.(null); } if (this.regard?.id === t.identifier) this.regard = null; } }

  lire(dt) {
    const T = this.touches, a = this.axe; if (!this.actif) { a.x = a.y = 0; return; }
    a.x = (T.has('KeyD') || T.has('ArrowRight') ? 1 : 0) - (T.has('KeyA') || T.has('ArrowLeft') ? 1 : 0); a.y = (T.has('KeyW') || T.has('ArrowUp') ? 1 : 0) - (T.has('KeyS') || T.has('ArrowDown') ? 1 : 0);
    if (a.x && a.y) { a.x *= .707; a.y *= .707; }
    if (this.stick) { a.x = this.jx ?? 0; a.y = this.jy ?? 0; }
    const m = navigator.getGamepads?.()?.find?.(g => g?.connected);
    if (m) {
      const z = v => Math.abs(v) < .16 ? 0 : v; if (z(m.axes[0]) || z(m.axes[1])) { a.x = m.axes[0]; a.y = -m.axes[1]; }
      this.vue.x += z(m.axes[2]) * dt * 3; this.vue.y += z(m.axes[3]) * dt * 2.2;
      this.manette ??= {}; for (const [i, n] of [[0, 'saut'], [7, 'a'], [6, 'b'], [2, 'c'], [3, 'd'], [1, 'bas']]) { const b = !!m.buttons[i]?.pressed; if (b !== !!this.manette[n]) { this.manette[n] = b; this.bouton(n, b); } }
    }
  }
}
