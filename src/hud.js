// Thin wrapper over the DOM HUD + overlays.
export class Hud {
  constructor() {
    this.el = id => document.getElementById(id);
    this.hud = this.el('hud');
    this.start = this.el('start');
    this.end = this.el('end');
  }
  show() { this.hud.classList.remove('hidden'); }
  hideStart() { this.start.classList.add('hidden'); }
  showStart() { this.start.classList.remove('hidden'); }
  hideEnd() { this.end.classList.add('hidden'); }

  update(s) {
    this.el('spdVal').textContent = Math.round(s.vLine * 3.6); // m/s -> km/h
    this.el('scoreVal').textContent = Math.round(s.score);
    const power = Math.round(s.drive * 100);
    this.el('powerBar').style.width = power + '%';
    this.el('powerPct').textContent = power + '%';
    const bal = Math.round(s.balance * 100);
    this.el('balBar').style.width = bal + '%';
    this.el('balPct').textContent = bal + '%';
    this.el('balBar').style.filter = bal < 30 ? 'saturate(2) hue-rotate(-40deg)' : 'none';

    const b = this.el('barrel');
    if (s.inBarrel) {
      b.classList.add('on');
      this.el('barrelT').textContent = s.barrelTime.toFixed(1) + 's';
    } else {
      b.classList.remove('on');
    }
  }

  showEnd(s) {
    this.hud.classList.add('hidden');
    const made = s.madeIt;
    this.el('endTitle').textContent = made ? 'MADE IT!' : 'WIPEOUT';
    this.el('endSub').textContent = made ? 'kicked out clean' : (s.wipeReason || 'held under');
    this.el('endStats').innerHTML =
      `<div>Score <b>${Math.round(s.score)}</b></div>` +
      `<div>Longest barrel <b>${s.barrelTime.toFixed(1)}s</b></div>` +
      `<div>Top speed <b>${Math.round(s.maxSpeed * 3.6)} km/h</b></div>`;
    this.end.classList.remove('hidden');
  }
}
