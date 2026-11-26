// The aircraft: a light twin-prop courier plane, its flight model and
// its drawing. The model is arcade-simple but honest: throttle sets
// speed, bank turns the aircraft, pitch climbs and dives, slow flight
// stalls, and the ground is always waiting.
import { CONFIG } from './config.js';
import { clamp, lerp } from './random.js';

export class Plane {
  constructor() {
    this.reset(260, 62);
  }

  reset(startAlt, startSpeed) {
    this.x = 0;
    this.z = 0;
    this.alt = startAlt;
    this.heading = 0; // radians, 0 = straight down the valley (+z)
    this.pitch = 0;
    this.bank = 0;
    this.speed = startSpeed;
    this.throttle = 0.55;
    this.fuel = 100;
    this.damage = 0;
    this.verticalSpeed = 0;
    this.stalled = false;
    this.groundContact = false;
  }

  update(dt, input, world, mission, time) {
    // Throttle: Shift / + opens it, Ctrl / - closes it, wheel trims it.
    if (input.throttleUp) this.throttle = clamp(this.throttle + CONFIG.throttleRate * dt, 0, 1);
    if (input.throttleDown) this.throttle = clamp(this.throttle - CONFIG.throttleRate * dt, 0, 1);
    const wheel = input.consumeWheel();
    if (wheel !== 0) this.throttle = clamp(this.throttle - wheel * 0.0004, 0, 1);

    // Fuel: full throttle drinks it, a gentle hand sips it.
    if (this.fuel > 0) {
      const burn = lerp(CONFIG.fuelBurn, CONFIG.fuelBurnFull, this.throttle);
      this.fuel = Math.max(0, this.fuel - burn * dt);
      if (this.fuel <= 0) this.throttle = 0;
    }

    // Speed chases the throttle setting; drag keeps it honest.
    const targetSpeed = CONFIG.minSpeed + this.throttle * (CONFIG.maxSpeed - CONFIG.minSpeed);
    this.speed += (targetSpeed - this.speed) * Math.min(1, 0.55 * dt);
    this.stalled = this.speed < CONFIG.minSpeed + 6;

    // Bank follows the turn input (keyboard or mouse), heading follows bank.
    const targetBank = clamp(input.turn, -1, 1) * CONFIG.maxBank;
    this.bank += (targetBank - this.bank) * Math.min(1, 5 * dt);
    this.heading += -this.bank * CONFIG.turnRate * dt;

    // Pitch follows the pitch input; a stall adds a sinking nose.
    const targetPitch = clamp(input.pitch, -1, 1) * CONFIG.maxPitch;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, 4 * dt);
    let pitchNow = this.pitch;
    if (this.stalled) pitchNow -= 0.18;

    // Storm turbulence shoves the aircraft around on the courier run.
    if (mission && mission.id === 'storm-courier') {
      const push = world.stormPush(this.x, this.alt, this.z, time);
      this.bank += push * 0.35 * dt;
      pitchNow += push * 0.12;
    }

    // Vertical speed from pitch and speed; a stall sinks the nose.
    this.verticalSpeed = Math.sin(pitchNow) * this.speed;
    if (this.stalled) this.verticalSpeed -= 4.5;
    this.alt += this.verticalSpeed * dt;

    // Move over the ground.
    this.x += Math.sin(this.heading) * this.speed * dt;
    this.z += Math.cos(this.heading) * this.speed * dt;

    // Stay inside the valley: the mountains fence the flight line.
    if (this.x < -1200) { this.x = -1200; this.heading = Math.abs(this.heading) * 0.2; }
    if (this.x > 1200) { this.x = 1200; this.heading = -Math.abs(this.heading) * 0.2; }

    // Terrain contact.
    const ground = world.terrainHeight(this.x, this.z);
    this.groundContact = this.alt <= ground + 1.5;
    return { ground };
  }

  // Knots and feet for the HUD.
  get speedKnots() {
    return Math.round(this.speed * 1.944);
  }

  get altFeet() {
    return Math.round(this.alt * 3.281);
  }

  get headingDeg() {
    const deg = ((-this.heading * 180) / Math.PI) % 360;
    return Math.round((deg + 360) % 360);
  }

  // Draw the aircraft from behind and slightly above, banking with the
  // turn and sitting lower in the frame as it climbs. Everything is
  // canvas paths and gradients: no image files, nothing fetched.
  draw(ctx, cx, cy, scale, t) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this.bank * 0.9);
    ctx.scale(scale, scale);

    const wobble = Math.sin(t * 2.2) * 1.5;
    ctx.translate(0, wobble);

    // Twin engine exhaust glow.
    const glow = ctx.createRadialGradient(-58, 26, 2, -58, 26, 26);
    glow.addColorStop(0, 'rgba(255,190,90,0.85)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-58, 26, 26, 0, Math.PI * 2);
    ctx.fill();
    const glow2 = ctx.createRadialGradient(58, 26, 2, 58, 26, 26);
    glow2.addColorStop(0, 'rgba(255,190,90,0.85)');
    glow2.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow2;
    ctx.beginPath();
    ctx.arc(58, 26, 26, 0, Math.PI * 2);
    ctx.fill();

    // Main wings, swept back, with a metallic gradient.
    const wingGrad = ctx.createLinearGradient(0, -6, 0, 34);
    wingGrad.addColorStop(0, '#e8edf2');
    wingGrad.addColorStop(0.55, '#c3ccd6');
    wingGrad.addColorStop(1, '#8d99a8');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.lineTo(-118, 34);
    ctx.lineTo(-112, 44);
    ctx.lineTo(-10, 26);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, 2);
    ctx.lineTo(118, 34);
    ctx.lineTo(112, 44);
    ctx.lineTo(10, 26);
    ctx.closePath();
    ctx.fill();

    // Wingtip navigation lights: red left, green right.
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(-116, 39, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4dff88';
    ctx.beginPath();
    ctx.arc(116, 39, 4, 0, Math.PI * 2);
    ctx.fill();

    // Tailplane and fin.
    ctx.fillStyle = '#aeb8c4';
    ctx.beginPath();
    ctx.moveTo(-10, -58);
    ctx.lineTo(-46, -78);
    ctx.lineTo(-42, -68);
    ctx.lineTo(-8, -48);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -58);
    ctx.lineTo(46, -78);
    ctx.lineTo(42, -68);
    ctx.lineTo(8, -48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c8102e';
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.lineTo(-9, -96);
    ctx.lineTo(9, -96);
    ctx.closePath();
    ctx.fill();

    // Fuselage: a long tapered body with a red cheatline.
    const bodyGrad = ctx.createLinearGradient(-16, 0, 16, 0);
    bodyGrad.addColorStop(0, '#f4f7fa');
    bodyGrad.addColorStop(0.5, '#dbe2ea');
    bodyGrad.addColorStop(1, '#9fb0c0');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -108);
    ctx.quadraticCurveTo(15, -70, 16, -20);
    ctx.quadraticCurveTo(17, 30, 10, 62);
    ctx.quadraticCurveTo(0, 74, -10, 62);
    ctx.quadraticCurveTo(-17, 30, -16, -20);
    ctx.quadraticCurveTo(-15, -70, 0, -108);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,40,55,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Red cheatline down the fuselage.
    ctx.fillStyle = '#c8102e';
    ctx.fillRect(-15.5, 8, 31, 5);
    ctx.beginPath();
    ctx.moveTo(-15.5, 8);
    ctx.lineTo(15.5, 8);
    ctx.lineTo(13, 13);
    ctx.lineTo(-13, 13);
    ctx.closePath();
    ctx.fill();

    // Cockpit canopy with a sky glint.
    const canopy = ctx.createLinearGradient(-8, -96, 8, -60);
    canopy.addColorStop(0, '#bfe3f5');
    canopy.addColorStop(0.5, '#4a7ea6');
    canopy.addColorStop(1, '#1d3a52');
    ctx.fillStyle = canopy;
    ctx.beginPath();
    ctx.ellipse(0, -76, 9, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, -88);
    ctx.lineTo(2, -68);
    ctx.stroke();

    // Engine nacelles under the wings.
    ctx.fillStyle = '#7d8b9b';
    ctx.beginPath();
    ctx.ellipse(-58, 24, 10, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(58, 24, 10, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c3540';
    ctx.beginPath();
    ctx.ellipse(-58, 38, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(58, 38, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
