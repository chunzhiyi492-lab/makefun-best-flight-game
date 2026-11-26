// Missions: what a sortie asks of the pilot, and what it pays.
// One mission is active at a time; rings, the clock, the fuel gauge and
// the landing strip all feed the score.
import { CONFIG, missionById } from './config.js';
import { clamp } from './random.js';

export class MissionState {
  constructor(world) {
    this.world = world;
    this.phase = 'menu'; // menu | flying | paused | landed | crashed | complete
    this.mission = null;
    this.rings = [];
    this.ringsTaken = 0;
    this.ringsTotal = 0;
    this.score = 0;
    this.elapsed = 0;
    this.timeLeft = 0;
    this.objectiveText = '';
    this.endReason = '';
    this.landed = false;
    this.crashed = false;
    this.onRing = null;
    this.onCrash = null;
    this.onLand = null;
    this.onComplete = null;
    this.onTimeout = null;
    this._warnedFuel = false;
    this._warnedTime = false;
  }

  start(missionId) {
    this.mission = missionById(missionId);
    this.rings = this.world.buildRings(this.mission);
    this.ringsTaken = 0;
    this.ringsTotal = this.rings.length;
    this.score = 0;
    this.elapsed = 0;
    this.timeLeft = this.mission.timeLimit;
    this.phase = 'flying';
    this.endReason = '';
    this.landed = false;
    this.crashed = false;
    this._warnedFuel = false;
    this._warnedTime = false;
    this.objectiveText = this.mission.tagline;
    return this.mission;
  }

  get nextRing() {
    return this.rings.find((r) => !r.taken && !r.missed) || null;
  }

  update(dt, plane, audio) {
    if (this.phase !== 'flying') return;
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.mission.timeLimit - this.elapsed);

    if (this.timeLeft <= 30 && !this._warnedTime) {
      this._warnedTime = true;
      if (audio) audio.warningBeep();
    }
    if (plane.fuel < 20 && !this._warnedFuel) {
      this._warnedFuel = true;
      if (audio) audio.warningBeep();
    }
    if (this.timeLeft <= 0) {
      this.end('crashed', 'Out of time — the sortie ended over the valley.', audio);
      if (this.onTimeout) this.onTimeout();
      return;
    }

    // Rings: fly close to the centre to take one; fly past to miss it.
    for (const ring of this.rings) {
      if (ring.taken || ring.missed) continue;
      const dx = ring.x - plane.x;
      const dy = ring.y - plane.alt;
      const dz = ring.z - plane.z;
      if (Math.abs(dz) < 30 && Math.hypot(dx, dy) < CONFIG.ringRadius) {
        ring.taken = true;
        this.ringsTaken++;
        const bonus = CONFIG.ringScore + Math.round(plane.speed);
        this.score += bonus;
        if (audio) audio.ringChime();
        if (this.onRing) this.onRing(ring, bonus);
      } else if (dz < -70) {
        ring.missed = true;
      }
    }

    // Landing: over the strip, slow, level, and gentle.
    if (this.mission.id === 'runway-landing' && plane.groundContact) {
      if (this.world.isOnRunway(plane.x, plane.z)) {
        const gentle = Math.abs(plane.verticalSpeed) < 4.5;
        const level = Math.abs(plane.bank) < 0.25;
        const slow = plane.speed < 58;
        if (gentle && level && slow) {
          this.landed = true;
          const timeBonus = Math.round(this.timeLeft * CONFIG.timeBonusRate);
          this.score += CONFIG.landingScore + timeBonus;
          this.end('landed', `Wheels down on Runway 27. Time bonus +${timeBonus}.`, audio);
          if (this.onLand) this.onLand();
          return;
        }
        this.crash('A hard landing on the runway.', audio);
        return;
      }
      this.crash('Terrain strike — the valley floor is not a runway.', audio);
      return;
    }

    // Any other terrain contact is a crash.
    if (plane.groundContact && this.mission.id !== 'runway-landing') {
      this.crash('Terrain strike — the valley floor is not a runway.', audio);
      return;
    }

    // Mountain peaks are solid, too.
    for (const m of this.world.mountains) {
      const dx = plane.x - m.x;
      const dz = plane.z - m.z;
      const d = Math.hypot(dx, dz);
      if (d < m.radius * 0.7) {
        const peakH = this.world.terrainHeight(m.x, m.z) + m.height * 0.5;
        if (plane.alt < peakH) {
          this.crash('Mountain strike — the ridge wins this one.', audio);
          return;
        }
      }
    }

    // All rings taken: the sortie is complete.
    if (this.ringsTaken >= this.ringsTotal) {
      const timeBonus = Math.round(this.timeLeft * CONFIG.timeBonusRate);
      const fuelBonus = Math.round(plane.fuel * 5);
      this.score += timeBonus + fuelBonus;
      this.end(
        'complete',
        `All rings threaded. Time bonus +${timeBonus}, fuel bonus +${fuelBonus}.`,
        audio,
      );
      if (this.onComplete) this.onComplete();
    }
  }

  crash(reason, audio) {
    if (this.phase !== 'flying') return;
    this.crashed = true;
    if (audio) audio.crashThud();
    this.end('crashed', reason, audio);
    if (this.onCrash) this.onCrash(reason);
  }

  end(phase, reason, audio) {
    this.phase = phase;
    this.endReason = reason;
    if ((phase === 'landed' || phase === 'complete') && audio) {
      audio.successFanfare();
    }
  }

  pause() {
    if (this.phase === 'flying') this.phase = 'paused';
  }

  resume() {
    if (this.phase === 'paused') this.phase = 'flying';
  }
}
