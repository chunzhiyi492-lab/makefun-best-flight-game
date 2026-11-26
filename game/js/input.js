// Keyboard and mouse controls. One small object holds everything the
// flight model reads each frame, so input never leaks into the physics.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    // -1..1: pitch (up positive = climb), turn (right positive)
    this.pitch = 0;
    this.turn = 0;
    this.throttleUp = false;
    this.throttleDown = false;
    this.mouseSteer = 0; // -1..1 from the pointer's horizontal offset
    this.mouseActive = false;
    this.wheelDelta = 0;
    this.pressed = new Set(); // edge-triggered keys, consumed by the game

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseActive = false;
    });

    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseSteer = Math.max(-1, Math.min(1, nx));
      this.mouseActive = true;
    });
    canvas.addEventListener('pointerleave', () => {
      this.mouseActive = false;
      this.mouseSteer = 0;
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheelDelta += e.deltaY;
    }, { passive: false });
  }

  // Read the current control state into the shared fields.
  poll() {
    const k = this.keys;
    const up = k.has('arrowup') || k.has('w');
    const down = k.has('arrowdown') || k.has('s');
    const left = k.has('arrowleft') || k.has('a');
    const right = k.has('arrowright') || k.has('d');
    this.pitch = (up ? 1 : 0) - (down ? 1 : 0);
    this.turn = (right ? 1 : 0) - (left ? 1 : 0);
    this.throttleUp = k.has('shift') || k.has('+') || k.has('=');
    this.throttleDown = k.has('control') || k.has('-') || k.has('_');
    if (this.mouseActive && Math.abs(this.mouseSteer) > 0.08) {
      this.turn = this.mouseSteer;
    }
  }

  // True once for the frame after a key goes down.
  wasPressed(key) {
    const hit = this.pressed.has(key.toLowerCase());
    if (hit) this.pressed.delete(key.toLowerCase());
    return hit;
  }

  consumeWheel() {
    const d = this.wheelDelta;
    this.wheelDelta = 0;
    return d;
  }

  endFrame() {
    this.pressed.clear();
  }
}
