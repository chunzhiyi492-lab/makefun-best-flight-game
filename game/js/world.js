// The valley: deterministic terrain, rings, runway, mountains and clouds.
// Everything is seeded, so the same mission always builds the same world.
import { CONFIG } from './config.js';
import { makeNoise, mulberry32, clamp } from './random.js';

const FIELD_PALETTE = [
  '#5d8a4a', '#6b9a52', '#7ba05a', '#8aa860', '#a8a05e',
  '#c2a95e', '#4e7d44', '#74955a', '#97a861', '#b39a55',
];

export class World {
  constructor() {
    this.noise = makeNoise(20261126);
    this.fieldNoise = makeNoise(777);
    const rand = mulberry32(4242);

    // The runway sits in a flat valley corridor along x = 0.
    this.runway = {
      x: CONFIG.runwayX,
      z0: CONFIG.runwayZ,
      z1: CONFIG.runwayZ + CONFIG.runwayLength,
      width: CONFIG.runwayWidth,
    };

    // Big mountains flanking the valley, far from the flight line.
    this.mountains = [];
    for (let i = 0; i < CONFIG.mountainCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (700 + rand() * 900);
      const z = 800 + i * 620 + rand() * 300;
      this.mountains.push({
        x, z,
        height: 170 + rand() * CONFIG.mountainHeight,
        radius: 220 + rand() * 160,
      });
    }

    // Puffy clouds drifting above the valley.
    this.clouds = [];
    for (let i = 0; i < CONFIG.cloudCount; i++) {
      this.clouds.push({
        x: (rand() - 0.5) * 2600,
        y: 340 + rand() * 260,
        z: 300 + rand() * 5200,
        scale: 60 + rand() * 130,
        speed: 2 + rand() * 4,
      });
    }

    // Storm clouds for the courier mission: darker, lower, turbulent.
    this.stormClouds = [];
    for (let i = 0; i < 10; i++) {
      this.stormClouds.push({
        x: (rand() - 0.5) * 1400,
        y: 200 + rand() * 160,
        z: 600 + i * 480 + rand() * 200,
        scale: 90 + rand() * 110,
      });
    }
  }

  // Rolling hills, flattened near the valley centreline so the runway
  // and the approach stay level.
  terrainHeight(x, z) {
    const corridor = clamp(1 - Math.abs(x) / 260, 0, 1);
    const hills = this.noise(x * 0.0016, z * 0.0016);
    let h = hills * CONFIG.terrainAmp;
    h *= 1 - corridor * 0.92;
    // Mountain bases rise the ground near each peak.
    for (const m of this.mountains) {
      const dx = x - m.x;
      const dz = z - m.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < m.radius * 1.6) {
        const fall = Math.max(0, 1 - d / (m.radius * 1.6));
        h += m.height * 0.55 * fall * fall;
      }
    }
    return h;
  }

  isOnRunway(x, z) {
    const r = this.runway;
    return (
      Math.abs(x - r.x) <= r.width / 2 &&
      z >= r.z0 - 40 &&
      z <= r.z1 + 40
    );
  }

  // Patchwork fields: a stable colour per field cell, greener where the
  // ground is low, drier where it rises. The runway is drawn as its own
  // strip by the renderer, so it stays exactly 46 m wide.
  terrainColor(x, z) {
    const cellX = Math.floor(x / 150);
    const cellZ = Math.floor(z / 150);
    const pick = this.fieldNoise(cellX * 0.31 + 7, cellZ * 0.31 + 3);
    const idx = Math.floor(pick * FIELD_PALETTE.length) % FIELD_PALETTE.length;
    const h = this.terrainHeight(x, z);
    let colour = FIELD_PALETTE[idx];
    if (h > 60) colour = '#4a6b4a'; // high ground reads as forest
    if (h > 110) colour = '#5a5a52'; // rock above the treeline
    return colour;
  }

  // Rings for a mission: a gentle slalom down the valley, deterministic
  // per mission id so a retry flies the same course.
  buildRings(mission) {
    const rand = mulberry32(mission.id === 'storm-courier' ? 99 : mission.id === 'runway-landing' ? 55 : 11);
    const rings = [];
    const startZ = 700;
    const step = mission.id === 'runway-landing' ? 1100 : 620;
    for (let i = 0; i < mission.rings; i++) {
      const z = startZ + i * step + rand() * 120;
      const x = Math.sin(i * 1.35) * 190 + (rand() - 0.5) * 90;
      const y = 180 + rand() * 160 + (i % 3 === 0 ? 60 : 0);
      rings.push({ x, y, z, taken: false, missed: false, index: i });
    }
    // The landing mission ends with a final ring over the runway threshold.
    if (mission.id === 'runway-landing') {
      rings.push({
        x: this.runway.x,
        y: 150,
        z: this.runway.z0 - 350,
        taken: false,
        missed: false,
        index: rings.length,
      });
    }
    return rings;
  }

  // Storm turbulence: a push on bank and pitch while inside a storm cloud.
  stormPush(x, y, z, t) {
    let push = 0;
    for (const c of this.stormClouds) {
      const dx = x - c.x;
      const dy = y - c.y;
      const dz = z - c.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const r = c.scale * 1.4;
      if (d2 < r * r) {
        const strength = 1 - Math.sqrt(d2) / r;
        push += strength * Math.sin(t * 2.1 + c.x * 0.01);
      }
    }
    return clamp(push, -1, 1);
  }

  update(dt) {
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > 1500) c.x = -1500;
    }
  }
}
