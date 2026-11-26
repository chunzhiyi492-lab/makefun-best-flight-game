// The chase view: sky, sun, clouds, patchwork terrain, mountains, rings
// and the runway, projected from the world into the screen. Everything is
// drawn with the canvas 2D API: no images, no libraries, no network.
import { CONFIG } from './config.js';
import { clamp } from './random.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 0;
    this.H = 0;
  }

  resize(w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = w;
    this.H = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Project a world point into screen space. Returns null behind the camera.
  project(x, y, z, cam, focal, horizonY) {
    const dx = x - cam.x;
    const dz = z - cam.z;
    const forward = dx * cam.sinH + dz * cam.cosH;
    if (forward < 12) return null;
    const lateral = dx * cam.cosH - dz * cam.sinH;
    const scale = focal / forward;
    return {
      sx: this.W / 2 + lateral * scale,
      sy: horizonY - (y - cam.y) * scale,
      scale,
      forward,
    };
  }

  render(state) {
    const { plane, world, mission, time } = state;
    const ctx = this.ctx;
    const W = this.W;
    const H = this.H;
    if (!W || !H) return;
    const focal = CONFIG.focalLength * (W / 1280);
    const horizonY = H * 0.45 + plane.pitch * focal * 0.8;

    const cam = {
      x: plane.x - Math.sin(plane.heading) * 38,
      y: plane.alt + 7,
      z: plane.z - Math.cos(plane.heading) * 38,
      sinH: Math.sin(plane.heading),
      cosH: Math.cos(plane.heading),
    };

    ctx.clearRect(0, 0, W, H);

    // The world rolls against the bank, so a turn feels like a turn.
    ctx.save();
    ctx.translate(W / 2, H * 0.55);
    ctx.rotate(-plane.bank * 0.55);
    ctx.translate(-W / 2, -H * 0.55);

    this.drawSky(ctx, W, H, horizonY, plane);
    this.drawRidge(ctx, W, H, horizonY, plane.heading);
    this.drawClouds(ctx, world.clouds, cam, focal, horizonY, false);
    if (mission && mission.id === 'storm-courier') {
      this.drawClouds(ctx, world.stormClouds, cam, focal, horizonY, true);
    }
    this.drawGround(ctx, world, cam, focal, horizonY);
    this.drawRunway(ctx, world, cam, focal, horizonY);
    this.drawMountains(ctx, world, cam, focal, horizonY);
    this.drawRings(ctx, state, cam, focal, horizonY);
    this.drawPlaneShadow(ctx, plane, world, cam, focal, horizonY);

    ctx.restore();

    // The aircraft sits in the middle of the frame, banking with the turn.
    const planeScale = (Math.min(W, H) / 900) * 1.05;
    plane.draw(ctx, W / 2, H * 0.56 - plane.pitch * focal * 0.25, planeScale, time);

    if (plane.speed > 95) this.drawSpeedLines(ctx, W, H, plane.speed);
    this.drawVignette(ctx, W, H);
  }

  drawSky(ctx, W, H, horizonY, plane) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1e4d7b');
    g.addColorStop(0.35, '#4f8fc0');
    g.addColorStop(0.55, '#a8c8de');
    g.addColorStop(0.72, '#f2d8a8');
    g.addColorStop(1, '#e8b878');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Low sun, upper right, with a warm glow.
    const sunX = W * 0.78;
    const sunY = H * 0.2;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 180);
    glow.addColorStop(0, 'rgba(255,236,180,0.95)');
    glow.addColorStop(0.25, 'rgba(255,210,130,0.55)');
    glow.addColorStop(1, 'rgba(255,210,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 180, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    // A warm haze band hugging the horizon.
    const haze = ctx.createLinearGradient(0, horizonY - 60, 0, horizonY + 30);
    haze.addColorStop(0, 'rgba(255,220,160,0)');
    haze.addColorStop(1, 'rgba(255,220,160,0.35)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizonY - 60, W, 90);
  }

  // A far mountain ridge silhouette, drifting with the heading.
  drawRidge(ctx, W, H, horizonY, heading) {
    ctx.fillStyle = 'rgba(90,110,140,0.75)';
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 2);
    for (let sx = 0; sx <= W; sx += 32) {
      const n = Math.sin((sx / W) * 9 + heading * 6) * 0.5
        + Math.sin((sx / W) * 23 - heading * 11) * 0.3
        + Math.sin((sx / W) * 41 + heading * 3) * 0.2;
      const ry = horizonY - 26 - n * 46;
      ctx.lineTo(sx, ry);
    }
    ctx.lineTo(W, horizonY + 2);
    ctx.closePath();
    ctx.fill();
  }

  drawClouds(ctx, clouds, cam, focal, horizonY, storm) {
    const items = [];
    for (const c of clouds) {
      const p = this.project(c.x, c.y, c.z, cam, focal, horizonY);
      if (p) items.push({ c, p });
    }
    items.sort((a, b) => b.p.forward - a.p.forward);
    for (const { c, p } of items) {
      const r = c.scale * p.scale;
      if (r < 2) continue;
      ctx.fillStyle = storm ? 'rgba(70,76,92,0.88)' : 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.ellipse(p.sx - r * 0.5, p.sy, r * 0.55, r * 0.32, 0, 0, Math.PI * 2);
      ctx.ellipse(p.sx + r * 0.4, p.sy + r * 0.08, r * 0.6, r * 0.36, 0, 0, Math.PI * 2);
      ctx.ellipse(p.sx, p.sy - r * 0.18, r * 0.5, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      if (storm) {
        ctx.fillStyle = 'rgba(40,44,58,0.5)';
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy + r * 0.16, r * 0.7, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawGround(ctx, world, cam, focal, horizonY) {
    const rows = CONFIG.groundRows;
    const cols = CONFIG.groundCols;
    const halfW = CONFIG.groundHalfWidth;
    const zNear = 40;
    const zFar = CONFIG.viewDistance;
    const ratio = Math.pow(zFar / zNear, 1 / rows);
    const zRows = [];
    for (let i = 0; i <= rows; i++) zRows.push(zNear * Math.pow(ratio, i));

    // Far rows first so near ground overwrites them.
    for (let r = rows - 1; r >= 0; r--) {
      const z0 = cam.z + zRows[r];
      const z1 = cam.z + zRows[r + 1];
      for (let c = 0; c < cols; c++) {
        const x0 = cam.x + (c / cols - 0.5) * 2 * halfW;
        const x1 = cam.x + ((c + 1) / cols - 0.5) * 2 * halfW;
        const xc = (x0 + x1) / 2;
        const zc = (z0 + z1) / 2;
        const p00 = this.project(x0, world.terrainHeight(x0, z0), z0, cam, focal, horizonY);
        const p10 = this.project(x1, world.terrainHeight(x1, z0), z0, cam, focal, horizonY);
        const p11 = this.project(x1, world.terrainHeight(x1, z1), z1, cam, focal, horizonY);
        const p01 = this.project(x0, world.terrainHeight(x0, z1), z1, cam, focal, horizonY);
        if (!p00 || !p10 || !p11 || !p01) continue;
        ctx.fillStyle = world.terrainColor(xc, zc);
        ctx.beginPath();
        ctx.moveTo(p00.sx, p00.sy);
        ctx.lineTo(p10.sx, p10.sy);
        ctx.lineTo(p11.sx, p11.sy);
        ctx.lineTo(p01.sx, p01.sy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // The runway as one precise strip: asphalt, white edge lines, a dashed
  // centreline and threshold bars, so the landing shot reads at a glance.
  drawRunway(ctx, world, cam, focal, horizonY) {
    const r = world.runway;
    const z0 = r.z0 - 60;
    const z1 = r.z1 + 60;
    const x0 = r.x - r.width / 2;
    const x1 = r.x + r.width / 2;
    const corners = [
      this.project(x0, world.terrainHeight(x0, z0), z0, cam, focal, horizonY),
      this.project(x1, world.terrainHeight(x1, z0), z0, cam, focal, horizonY),
      this.project(x1, world.terrainHeight(x1, z1), z1, cam, focal, horizonY),
      this.project(x0, world.terrainHeight(x0, z1), z1, cam, focal, horizonY),
    ];
    if (corners.some((p) => !p)) return;
    ctx.fillStyle = '#33383f';
    ctx.beginPath();
    ctx.moveTo(corners[0].sx, corners[0].sy);
    for (const p of corners.slice(1)) ctx.lineTo(p.sx, p.sy);
    ctx.closePath();
    ctx.fill();

    // Centreline dashes and edge lines, in short projected segments.
    const step = 34;
    for (let z = z0; z < z1; z += step) {
      const za = z;
      const zb = Math.min(z + step * 0.55, z1);
      const dash = Math.floor(z / step) % 2 === 0;
      if (!dash) continue;
      const a = this.project(r.x - 2, world.terrainHeight(r.x, za), za, cam, focal, horizonY);
      const b = this.project(r.x + 2, world.terrainHeight(r.x, za), za, cam, focal, horizonY);
      const c = this.project(r.x + 2, world.terrainHeight(r.x, zb), zb, cam, focal, horizonY);
      const d = this.project(r.x - 2, world.terrainHeight(r.x, zb), zb, cam, focal, horizonY);
      if (!a || !b || !c || !d) continue;
      ctx.fillStyle = '#f2f2f2';
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(c.sx, c.sy);
      ctx.lineTo(d.sx, d.sy);
      ctx.closePath();
      ctx.fill();
    }

    // Threshold bars at both ends.
    for (const zt of [r.z0 + 12, r.z1 - 12]) {
      const a = this.project(x0 + 4, world.terrainHeight(x0, zt), zt, cam, focal, horizonY);
      const b = this.project(x1 - 4, world.terrainHeight(x1, zt), zt, cam, focal, horizonY);
      const c = this.project(x1 - 4, world.terrainHeight(x1, zt + 8), zt + 8, cam, focal, horizonY);
      const d = this.project(x0 + 4, world.terrainHeight(x0, zt + 8), zt + 8, cam, focal, horizonY);
      if (!a || !b || !c || !d) continue;
      ctx.fillStyle = '#f2f2f2';
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(c.sx, c.sy);
      ctx.lineTo(d.sx, d.sy);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawMountains(ctx, world, cam, focal, horizonY) {
    const items = [];
    for (const m of world.mountains) {
      const base = this.project(m.x, world.terrainHeight(m.x, m.z), m.z, cam, focal, horizonY);
      if (!base) continue;
      items.push({ m, base });
    }
    items.sort((a, b) => b.base.forward - a.base.forward);
    for (const { m, base } of items) {
      const w = m.radius * base.scale * 1.1;
      const h = m.height * base.scale;
      if (w < 4 || h < 4) continue;
      const grad = ctx.createLinearGradient(0, base.sy - h, 0, base.sy);
      grad.addColorStop(0, '#8fa3b8');
      grad.addColorStop(1, '#4a5a6e');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(base.sx - w, base.sy);
      ctx.lineTo(base.sx, base.sy - h);
      ctx.lineTo(base.sx + w, base.sy);
      ctx.closePath();
      ctx.fill();
      // Snow cap.
      ctx.fillStyle = 'rgba(245,248,252,0.95)';
      ctx.beginPath();
      ctx.moveTo(base.sx - w * 0.32, base.sy - h * 0.68);
      ctx.lineTo(base.sx, base.sy - h);
      ctx.lineTo(base.sx + w * 0.32, base.sy - h * 0.68);
      ctx.lineTo(base.sx + w * 0.14, base.sy - h * 0.58);
      ctx.lineTo(base.sx, base.sy - h * 0.66);
      ctx.lineTo(base.sx - w * 0.14, base.sy - h * 0.58);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawRings(ctx, state, cam, focal, horizonY) {
    const rings = state.rings || [];
    const items = [];
    for (const ring of rings) {
      if (ring.taken || ring.missed) continue;
      const p = this.project(ring.x, ring.y, ring.z, cam, focal, horizonY);
      if (!p || p.forward > CONFIG.viewDistance) continue;
      items.push({ ring, p });
    }
    items.sort((a, b) => b.p.forward - a.p.forward);
    items.forEach(({ ring, p }, i) => {
      const r = CONFIG.ringRadius * p.scale;
      if (r < 3) return;
      const isNext = i === items.length - 1;
      ctx.save();
      ctx.shadowColor = isNext ? '#ffb400' : '#ffd76a';
      ctx.shadowBlur = isNext ? 26 : 10;
      ctx.strokeStyle = isNext ? '#ffb400' : '#ffd76a';
      ctx.lineWidth = Math.max(2, r * 0.12);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, r, r * 0.94, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, r * 0.035);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, r * 0.82, r * 0.77, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // A small chevron above the next ring, so the eye knows where to go.
      if (isNext && r > 8) {
        ctx.fillStyle = '#ffb400';
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy - r - 26);
        ctx.lineTo(p.sx - 10, p.sy - r - 40);
        ctx.lineTo(p.sx + 10, p.sy - r - 40);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  drawPlaneShadow(ctx, plane, world, cam, focal, horizonY) {
    const gy = world.terrainHeight(plane.x, plane.z) + 2;
    const p = this.project(plane.x, gy, plane.z, cam, focal, horizonY);
    if (!p) return;
    const alpha = clamp(0.4 - plane.alt / 900, 0.04, 0.4);
    const rx = 42 * p.scale;
    ctx.fillStyle = `rgba(20,26,34,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, rx, rx * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSpeedLines(ctx, W, H, speed) {
    const n = Math.floor((speed - 90) / 8);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const y = (H * (0.15 + 0.7 * ((i * 0.37) % 1)));
      const x0 = W / 2 + side * W * (0.32 + 0.06 * (i % 3));
      const x1 = x0 + side * (30 + (i % 4) * 14);
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawVignette(ctx, W, H) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(10,16,26,0)');
    g.addColorStop(1, 'rgba(10,16,26,0.32)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}
