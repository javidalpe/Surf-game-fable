// Keyboard (and touch) input. Arrow keys set the line / pump / stall, space
// crouches to tuck into the barrel.
export class Input {
  constructor() {
    this.left = this.right = this.up = this.down = this.crouch = false;
    this._keys = {};
    const set = (e, v) => {
      switch (e.code) {
        case 'ArrowLeft': case 'KeyA': this.left = v; break;
        case 'ArrowRight': case 'KeyD': this.right = v; break;
        case 'ArrowUp': case 'KeyW': this.up = v; break;
        case 'ArrowDown': case 'KeyS': this.down = v; break;
        case 'Space': this.crouch = v; break;
        default: return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', e => set(e, true), { passive: false });
    window.addEventListener('keyup', e => set(e, false), { passive: false });

    // touch: left/right halves steer, top pumps, bottom-press crouches
    this._touchStart(set);
  }

  _touchStart() {
    const apply = (touches) => {
      this.left = this.right = this.up = this.crouch = false;
      for (const t of touches) {
        const x = t.clientX / window.innerWidth;
        const y = t.clientY / window.innerHeight;
        if (y > 0.7) this.crouch = true;
        else if (x < 0.33) this.left = true;
        else if (x > 0.66) this.right = true;
        else this.up = true;
      }
    };
    const handler = e => { apply(e.touches); if (e.cancelable) e.preventDefault(); };
    window.addEventListener('touchstart', handler, { passive: false });
    window.addEventListener('touchmove', handler, { passive: false });
    window.addEventListener('touchend', e => apply(e.touches), { passive: false });
  }
}
