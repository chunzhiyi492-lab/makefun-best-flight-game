// The instrument panel: altitude, speed, heading, fuel, throttle, score
// and the mission objective, updated every frame from the live state.
// The attitude indicator is a small canvas: a horizon that rolls and
// pitches under a fixed aircraft symbol, like a real gyro.
export class HUD {
  constructor() {
    this.el = {};
    for (const id of [
      'alt-value', 'speed-value', 'hdg-value', 'fuel-fill', 'fuel-value',
      'thr-fill', 'score-value', 'rings-value', 'time-value',
      'objective', 'warning', 'toast',
    ]) {
      this.el[id] = document.getElementById(id);
    }
    this.attitude = document.getElementById('attitude');
    this.attCtx = this.attitude ? this.attitude.getContext('2d') : null;
    this.compass = document.getElementById('compass-strip');
    this.compassCtx = this.compass ? this.compass.getContext('2d') : null;
    this.toastTimer = 0;
  }

  update(state) {
    const { plane, missionState } = state;
    if (this.el['alt-value']) this.el['alt-value'].textContent = String(plane.altFeet).padStart(5, '0');
    if (this.el['speed-value']) this.el['speed-value'].textContent = String(plane.speedKnots).padStart(3, '0');
    if (this.el['hdg-value']) this.el['hdg-value'].textContent = String(plane.headingDeg).padStart(3, '0');
    if (this.el['fuel-fill']) this.el['fuel-fill'].style.width = `${Math.max(0, plane.fuel)}%`;
    if (this.el['fuel-value']) this.el['fuel-value'].textContent = `${Math.round(plane.fuel)}%`;
    if (this.el['thr-fill']) this.el['thr-fill'].style.width = `${Math.round(plane.throttle * 100)}%`;
    if (this.el['score-value']) this.el['score-value'].textContent = String(missionState.score);
    if (this.el['rings-value']) {
      this.el['rings-value'].textContent = `${missionState.ringsTaken}/${missionState.ringsTotal}`;
    }
    if (this.el['time-value']) {
      const left = Math.max(0, missionState.timeLeft);
      const m = Math.floor(left / 60);
      const s = Math.floor(left % 60);
      this.el['time-value'].textContent = `${m}:${String(s).padStart(2, '0')}`;
      this.el['time-value'].classList.toggle('urgent', left < 30);
    }
    if (this.el.objective) this.el.objective.textContent = missionState.objectiveText;
    this.drawAttitude(plane);
    this.drawCompass(plane.headingDeg);
    this.updateWarning(plane, missionState);
  }

  drawAttitude(plane) {
    const ctx = this.attCtx;
    if (!ctx) return;
    const S = 120;
    const cx = S / 2;
    const cy = S / 2;
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.clip();
    // Sky and ground roll with the bank and slide with the pitch.
    ctx.translate(cx, cy);
    ctx.rotate(-plane.bank);
    const pitchPx = Math.max(-40, Math.min(40, plane.pitch * 120));
    ctx.translate(0, pitchPx);
    ctx.fillStyle = '#3f8fd0';
    ctx.fillRect(-70, -70, 140, 70);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-70, 0, 140, 70);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-70, 0);
    ctx.lineTo(70, 0);
    ctx.stroke();
    ctx.restore();
    // Fixed aircraft symbol and bezel.
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy);
    ctx.lineTo(cx - 8, cy);
    ctx.moveTo(cx + 8, cy);
    ctx.lineTo(cx + 26, cy);
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx, cy + 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawCompass(headingDeg) {
    const ctx = this.compassCtx;
    if (!ctx) return;
    const W = 360;
    const H = 30;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(10,18,28,0.72)';
    ctx.fillRect(0, 0, W, H);
    const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let d = -60; d <= 420; d += 15) {
      const rel = ((d - headingDeg + 540) % 360) - 180;
      if (Math.abs(rel) > 90) continue;
      const x = W / 2 + rel * 2;
      const major = d % 45 === 0;
      ctx.strokeStyle = major ? '#ffd76a' : 'rgba(255,255,255,0.5)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, H - 4);
      ctx.lineTo(x, H - (major ? 14 : 9));
      ctx.stroke();
      if (major) {
        ctx.fillStyle = '#ffd76a';
        ctx.fillText(labels[((d % 360) + 360) % 360] || String(((d % 360) + 360) % 360), x, 11);
      }
    }
    // Centre lubber line.
    ctx.fillStyle = '#ff5a4d';
    ctx.fillRect(W / 2 - 1, 0, 2, 8);
  }

  updateWarning(plane, missionState) {
    const el = this.el.warning;
    if (!el) return;
    let text = '';
    if (missionState.phase === 'flying') {
      if (plane.fuel <= 0) text = 'FUEL EMPTY — GLIDING';
      else if (plane.fuel < 20) text = 'LOW FUEL';
      else if (plane.stalled) text = 'STALL — NOSE DOWN, THROTTLE UP';
      else if (plane.damage >= 60) text = 'HEAVY DAMAGE';
      else if (plane.alt < 60) text = 'PULL UP';
    }
    if (text !== el.textContent) el.textContent = text;
    el.classList.toggle('show', text !== '');
  }

  toast(text, ms = 2200) {
    const el = this.el.toast;
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }
}
