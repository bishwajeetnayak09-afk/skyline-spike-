import { CHARACTERS } from './characters';
import {
  BALL_RADIUS,
  COURT_ATTACK_LINE,
  COURT_HALF_LENGTH,
  COURT_HALF_WIDTH,
  NET_BOTTOM,
  NET_HEIGHT,
} from './rules';
import {
  BallEntity,
  CharacterId,
  PlayerEntity,
  SimState,
} from './types';

interface PoolParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  age: number;
  maxAge: number;
  color: string;
  kind: 'spark' | 'dust' | 'streak';
}

const PARTICLE_POOL_SIZE = 180;

export class VolleyballRenderer {
  private particles: PoolParticle[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 3,
    age: 0,
    maxAge: 0.4,
    color: '#ffffff',
    kind: 'dust',
  }));
  private particleCursor = 0;
  private lastTickSeen = -1;
  private stadiumCacheCanvas: HTMLCanvasElement | null = null;
  private stadiumCacheW = 0;
  private stadiumCacheH = 0;

  public spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    maxAge: number,
    color: string,
    kind: 'spark' | 'dust' | 'streak'
  ) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size = size;
    p.age = 0;
    p.maxAge = maxAge;
    p.color = color;
    p.kind = kind;
  }

  private updateParticles(state: SimState, dt: number) {
    // Emit environmental sparks / dust from simulation events
    if (state.tickCount !== this.lastTickSeen) {
      this.lastTickSeen = state.tickCount;

      for (const pl of state.players) {
        if (pl.action === 'slide' && Math.random() < 0.7) {
          this.spawnParticle(
            pl.x - pl.facing * 0.3,
            0.08,
            pl.z,
            -pl.vx * 0.25 + (Math.random() - 0.5) * 1.2,
            0.8 + Math.random() * 1.4,
            (Math.random() - 0.5) * 0.5,
            4 + Math.random() * 5,
            0.35,
            'rgba(226, 232, 240, 0.7)',
            'dust'
          );
        }
        const meter = pl.team === 'left' ? state.leftSpecialMeter : state.rightSpecialMeter;
        if (pl.isHuman && meter >= 100 && pl.y > 0.2 && Math.random() < 0.65) {
          const char = CHARACTERS[pl.characterId];
          this.spawnParticle(
            pl.x + (Math.random() - 0.5) * 0.8,
            pl.y + Math.random() * 0.9,
            pl.z,
            (Math.random() - 0.5) * 0.8,
            2.4 + Math.random() * 2.2,
            0,
            2.5 + Math.random() * 3,
            0.42,
            char.auraGlow,
            'spark'
          );
        }
      }

      if (state.ball.isFirstImpactShot && state.phase === 'live_rally') {
        const styleColor =
          state.ball.impactStyle === 'volt_slash'
            ? '#c084fc'
            : state.ball.impactStyle === 'solar_beam'
            ? '#fde047'
            : '#22d3ee';
        for (let i = 0; i < 2; i++) {
          this.spawnParticle(
            state.ball.x,
            state.ball.y,
            state.ball.z,
            -state.ball.vx * 0.12 + (Math.random() - 0.5) * 3,
            (Math.random() - 0.5) * 3,
            (Math.random() - 0.5) * 1.5,
            3 + Math.random() * 4,
            0.28,
            styleColor,
            'spark'
          );
        }
      }
    }

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.kind === 'dust') {
        p.vx *= 0.94;
        p.vy += 0.8 * dt;
      } else {
        p.vy -= 3.5 * dt;
      }
    }
  }

  private project(
    wx: number,
    wy: number,
    wz: number,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ): { sx: number; sy: number; scale: number } {
    // 2.5D trapezoidal perspective matching arcade volleyball camera
    const depthNorm = (wz + COURT_HALF_WIDTH) / (COURT_HALF_WIDTH * 2); // 0 = far, 1 = near
    const perspScale = 0.84 + depthNorm * 0.24;
    const courtCenterY = h * 0.675 + depthNorm * (h * 0.125);
    const metersToPx = Math.min(w / 22.5, h / 11.2) * perspScale;

    const sx = w * 0.5 + wx * metersToPx + shakeX;
    const sy = courtCenterY - wy * metersToPx + shakeY;
    return { sx, sy, scale: metersToPx };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    width: number,
    height: number,
    dt: number,
    cameraShakeEnabled: boolean
  ) {
    this.updateParticles(state, dt);

    const shakeMag = cameraShakeEnabled ? state.cameraShake * state.cameraShake * 16 : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    // 1. Stadium Background & Crowd
    this.drawStadium(ctx, state, width, height, shakeX, shakeY);

    // 2. Spotlight Blackout Dimming (Pre-jump Aura / First Impact)
    if (state.spotlightAlpha > 0.01) {
      ctx.fillStyle = `rgba(3, 6, 16, ${Math.min(0.84, state.spotlightAlpha * 0.84)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 3. 2.5D Perspective Court Floor & Lines
    this.drawCourt(ctx, state, width, height, shakeX, shakeY);

    // 4. Floor Scorch Marks
    this.drawScorches(ctx, state, width, height, shakeX, shakeY);

    // 5. Spotlight Cone & Pre-Jump Ground Rings
    this.drawSpotlightsAndAuras(ctx, state, width, height, shakeX, shakeY);

    // 6. Depth-sorted Players + Net + Ball
    const drawItems: Array<{ z: number; draw: () => void }> = [];

    for (const p of state.players) {
      drawItems.push({
        z: p.z,
        draw: () => this.drawPlayer(ctx, state, p, width, height, shakeX, shakeY),
      });
    }

    drawItems.push({
      z: 0.05,
      draw: () => this.drawNet(ctx, state, width, height, shakeX, shakeY),
    });

    drawItems.push({
      z: state.ball.z + 0.15,
      draw: () => this.drawBallAndTrail(ctx, state, state.ball, width, height, shakeX, shakeY),
    });

    drawItems.sort((a, b) => a.z - b.z);
    for (const item of drawItems) {
      item.draw();
    }

    // 7. Shockwaves & Pooled Particles
    this.drawShockwaves(ctx, state, width, height, shakeX, shakeY);
    this.drawParticles(ctx, width, height, shakeX, shakeY);

    // 8. In-World Floating Callouts & Chance Ball Marker
    this.drawCallouts(ctx, state, width, height, shakeX, shakeY);

    // 9. Full-Screen 0.65s Anime Cut-In Sequence
    if (state.cutIn.active && state.phase === 'cut_in') {
      this.drawCutInSequence(ctx, state, width, height);
    }

    ctx.restore();
  }

  private ensureStadiumCache(w: number, h: number) {
    if (this.stadiumCacheCanvas && this.stadiumCacheW === w && this.stadiumCacheH === h) {
      return;
    }
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    if (!octx) return;

    const bgGrad = octx.createLinearGradient(0, 0, 0, h * 0.68);
    bgGrad.addColorStop(0, '#070b14');
    bgGrad.addColorStop(0.55, '#11192c');
    bgGrad.addColorStop(1, '#1a2338');
    octx.fillStyle = bgGrad;
    octx.fillRect(0, 0, w, h);

    for (let i = 0; i < 4; i++) {
      const lx = w * (0.15 + i * 0.23);
      const beamGrad = octx.createRadialGradient(lx, 0, 8, lx, h * 0.35, h * 0.55);
      beamGrad.addColorStop(0, 'rgba(226, 232, 240, 0.16)');
      beamGrad.addColorStop(0.4, 'rgba(148, 163, 184, 0.05)');
      beamGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      octx.fillStyle = beamGrad;
      octx.fillRect(0, 0, w, h * 0.68);
    }

    const horizonY = h * 0.56;
    octx.fillStyle = '#0e1525';
    octx.fillRect(0, h * 0.16, w, horizonY - h * 0.16);

    const rowCount = 6;
    const rowH = (horizonY - h * 0.19) / rowCount;
    for (let r = 0; r < rowCount; r++) {
      const ry = h * 0.19 + r * rowH;
      octx.fillStyle = r % 2 === 0 ? '#141d31' : '#101728';
      octx.fillRect(0, ry, w, rowH);
      octx.fillStyle = 'rgba(255,255,255,0.04)';
      octx.fillRect(0, ry, w, 1.5);

      const step = Math.max(20, w / 46);
      for (let cx = (r % 2) * 10; cx < w; cx += step) {
        const seed = Math.sin(cx * 0.13 + r * 3.7);
        octx.fillStyle = seed > 0.2 ? '#1f293d' : seed < -0.3 ? '#29354d' : '#182032';
        octx.beginPath();
        octx.arc(cx, ry + rowH * 0.55, step * 0.27, 0, Math.PI * 2);
        octx.fill();
      }
    }

    const wallTop = horizonY - 12;
    const wallH = h * 0.62 - wallTop;
    octx.fillStyle = '#0a101d';
    octx.fillRect(0, wallTop, w, wallH);

    const boardW = Math.min(260, w * 0.24);
    const boardH = Math.min(64, h * 0.09);
    const bx = w * 0.5 - boardW * 0.5;
    const by = h * 0.27;
    octx.fillStyle = '#090d16';
    octx.strokeStyle = '#334155';
    octx.lineWidth = 2;
    octx.beginPath();
    octx.roundRect(bx, by, boardW, boardH, 6);
    octx.fill();
    octx.stroke();

    octx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    octx.lineWidth = 2;
    octx.beginPath();
    octx.arc(w * 0.5, by + boardH * 0.5, boardH * 0.28, 0, Math.PI * 2);
    octx.stroke();

    const bannerW = Math.min(34, Math.max(22, w * 0.055));
    const drawBanner = (xPos: number, primary: string, label: string) => {
      octx.fillStyle = primary;
      octx.globalAlpha = 0.85;
      octx.fillRect(xPos, by - 4, bannerW, boardH * 1.45);
      octx.globalAlpha = 1;
      octx.fillStyle = 'rgba(255,255,255,0.85)';
      octx.font = `700 ${bannerW < 28 ? 8 : 10}px "Barlow Condensed", sans-serif`;
      octx.textAlign = 'center';
      octx.fillText(label, xPos + bannerW * 0.5, by + boardH * 0.85);
    };
    drawBanner(w * 0.12, '#dc2626', 'VOLT');
    drawBanner(w * 0.12 + bannerW + 8, '#4c1d95', 'APEX');
    drawBanner(w * 0.84 - bannerW, '#0284c7', 'CREST');

    this.stadiumCacheCanvas = off;
    this.stadiumCacheW = w;
    this.stadiumCacheH = h;
  }

  private drawStadium(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    this.ensureStadiumCache(w, h);
    if (this.stadiumCacheCanvas) {
      ctx.drawImage(this.stadiumCacheCanvas, shakeX * 0.25, shakeY * 0.25);
    }

    // Subtle animated glowing stadium lightsticks (outside center jumbotron)
    const t = state.matchElapsedSec;
    const horizonY = h * 0.56;
    const rowH = (horizonY - h * 0.19) / 6;
    for (let r = 0; r < 4; r++) {
      const ry = h * 0.21 + r * rowH * 1.3;
      const step = Math.max(70, w / 14);
      for (let cx = (r % 2) * 35 + 24; cx < w; cx += step) {
        if (cx > w * 0.36 && cx < w * 0.64) continue;
        const bob = Math.sin(t * 3.8 + cx * 0.05 + r) * 2.5;
        ctx.fillStyle = r % 2 === 0 ? '#38bdf8' : '#fbbf24';
        ctx.fillRect(cx + shakeX * 0.25, ry + bob, 2.5, 8);
      }
    }
  }

  private drawCourt(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    // Outer Court Apron
    const tl = this.project(-13, 0, -COURT_HALF_WIDTH - 2.4, w, h, shakeX, shakeY);
    const tr = this.project(13, 0, -COURT_HALF_WIDTH - 2.4, w, h, shakeX, shakeY);
    const br = this.project(13, 0, COURT_HALF_WIDTH + 3.2, w, h, shakeX, shakeY);
    const bl = this.project(-13, 0, COURT_HALF_WIDTH + 3.2, w, h, shakeX, shakeY);

    ctx.fillStyle = state.spotlightAlpha > 0.2 ? '#0b1320' : '#1b2b3a';
    ctx.beginPath();
    ctx.moveTo(tl.sx, tl.sy);
    ctx.lineTo(tr.sx, tr.sy);
    ctx.lineTo(br.sx, br.sy);
    ctx.lineTo(bl.sx, bl.sy);
    ctx.closePath();
    ctx.fill();

    // Inner Playing Court Trapezoid
    const ctl = this.project(-COURT_HALF_LENGTH, 0, -COURT_HALF_WIDTH, w, h, shakeX, shakeY);
    const ctr = this.project(COURT_HALF_LENGTH, 0, -COURT_HALF_WIDTH, w, h, shakeX, shakeY);
    const cbr = this.project(COURT_HALF_LENGTH, 0, COURT_HALF_WIDTH, w, h, shakeX, shakeY);
    const cbl = this.project(-COURT_HALF_LENGTH, 0, COURT_HALF_WIDTH, w, h, shakeX, shakeY);

    const floorGrad = ctx.createLinearGradient(0, ctl.sy, 0, cbl.sy);
    if (state.spotlightAlpha > 0.2) {
      floorGrad.addColorStop(0, '#102630');
      floorGrad.addColorStop(1, '#183745');
    } else {
      floorGrad.addColorStop(0, '#2a5f6f');
      floorGrad.addColorStop(0.5, '#337082');
      floorGrad.addColorStop(1, '#265666');
    }

    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(ctl.sx, ctl.sy);
    ctx.lineTo(ctr.sx, ctr.sy);
    ctx.lineTo(cbr.sx, cbr.sy);
    ctx.lineTo(cbl.sx, cbl.sy);
    ctx.closePath();
    ctx.fill();

    // Crisp White Court Lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ctl.sx, ctl.sy);
    ctx.lineTo(ctr.sx, ctr.sy);
    ctx.lineTo(cbr.sx, cbr.sy);
    ctx.lineTo(cbl.sx, cbl.sy);
    ctx.closePath();
    ctx.stroke();

    // Centerline & 3m Attack Lines
    const drawCourtCrossLine = (wx: number, alpha = 0.85, widthPx = 2) => {
      const pTop = this.project(wx, 0, -COURT_HALF_WIDTH, w, h, shakeX, shakeY);
      const pBot = this.project(wx, 0, COURT_HALF_WIDTH, w, h, shakeX, shakeY);
      ctx.strokeStyle = `rgba(248, 250, 252, ${alpha})`;
      ctx.lineWidth = widthPx;
      ctx.beginPath();
      ctx.moveTo(pTop.sx, pTop.sy);
      ctx.lineTo(pBot.sx, pBot.sy);
      ctx.stroke();
    };

    drawCourtCrossLine(0, 0.95, 3);
    drawCourtCrossLine(-COURT_ATTACK_LINE, 0.78, 2);
    drawCourtCrossLine(COURT_ATTACK_LINE, 0.78, 2);

    // Chance Ball Target Arc near net when set high!
    if (state.ball.isChanceBall && state.phase === 'live_rally') {
      const targetX = state.currentPossessionTeam === 'left' ? -1.9 : 1.9;
      const tp = this.project(targetX, 0.02, state.ball.z, w, h, shakeX, shakeY);
      const pulse = 1 + Math.sin(state.matchElapsedSec * 12) * 0.14;
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(tp.sx, tp.sy, 26 * pulse, 9 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawScorches(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    for (const sc of state.floorScorches) {
      const alpha = Math.max(0, 1 - sc.age / sc.maxAge);
      const p = this.project(sc.x, 0.01, sc.z, w, h, shakeX, shakeY);
      ctx.save();
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = sc.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, sc.radius * p.scale * 0.65, sc.radius * p.scale * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fill();
      ctx.restore();
    }
  }

  private drawSpotlightsAndAuras(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    for (const pl of state.players) {
      const meter = pl.team === 'left' ? state.leftSpecialMeter : state.rightSpecialMeter;
      const char = CHARACTERS[pl.characterId];
      const foot = this.project(pl.x, 0.02, pl.z, w, h, shakeX, shakeY);

      // Spotlight cone if airborne with First Impact charged or active
      if ((meter >= 100 && pl.isHuman && pl.y > 0.35) || pl.isFirstImpactActive) {
        ctx.save();
        const coneGrad = ctx.createLinearGradient(foot.sx, 0, foot.sx, foot.sy);
        coneGrad.addColorStop(0, 'rgba(255,255,255,0.03)');
        coneGrad.addColorStop(1, `${char.auraColor}44`);
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(foot.sx - 35, 0);
        ctx.lineTo(foot.sx + 35, 0);
        ctx.lineTo(foot.sx + 70, foot.sy);
        ctx.lineTo(foot.sx - 70, foot.sy);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Ground energy ring under player when First Impact is ready
      if (pl.isHuman && meter >= 100) {
        const pulse = 1 + Math.sin(state.matchElapsedSec * 8) * 0.1;
        ctx.save();
        ctx.strokeStyle = char.auraGlow;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(foot.sx, foot.sy, 28 * pulse, 9 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawNet(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    const farBot = this.project(0, 0, -COURT_HALF_WIDTH - 0.35, w, h, shakeX, shakeY);
    const farTop = this.project(0, NET_HEIGHT + 0.18, -COURT_HALF_WIDTH - 0.35, w, h, shakeX, shakeY);
    const nearBot = this.project(0, 0, COURT_HALF_WIDTH + 0.35, w, h, shakeX, shakeY);
    const nearTop = this.project(0, NET_HEIGHT + 0.18, COURT_HALF_WIDTH + 0.35, w, h, shakeX, shakeY);

    const netMeshTopFar = this.project(0, NET_HEIGHT, -COURT_HALF_WIDTH, w, h, shakeX, shakeY);
    const netMeshBotFar = this.project(0, NET_BOTTOM, -COURT_HALF_WIDTH, w, h, shakeX, shakeY);
    const netMeshTopNear = this.project(0, NET_HEIGHT, COURT_HALF_WIDTH, w, h, shakeX, shakeY);
    const netMeshBotNear = this.project(0, NET_BOTTOM, COURT_HALF_WIDTH, w, h, shakeX, shakeY);

    const ripple =
      state.netRippleTimer > 0
        ? Math.sin(state.netRippleTimer * 45) * state.netRippleTimer * 12
        : 0;

    // Far post
    ctx.strokeStyle = '#1e40af';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(farBot.sx, farBot.sy);
    ctx.lineTo(farTop.sx, farTop.sy);
    ctx.stroke();

    // Net mesh semi-transparent dark backdrop
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.moveTo(netMeshTopFar.sx, netMeshTopFar.sy);
    ctx.lineTo(netMeshTopNear.sx + ripple, netMeshTopNear.sy);
    ctx.lineTo(netMeshBotNear.sx + ripple, netMeshBotNear.sy);
    ctx.lineTo(netMeshBotFar.sx, netMeshBotFar.sy);
    ctx.closePath();
    ctx.fill();

    // Mesh grid lines
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
    ctx.lineWidth = 1;
    const hRows = 6;
    for (let r = 0; r <= hRows; r++) {
      const f = r / hRows;
      const x1 = netMeshTopFar.sx + (netMeshBotFar.sx - netMeshTopFar.sx) * f;
      const y1 = netMeshTopFar.sy + (netMeshBotFar.sy - netMeshTopFar.sy) * f;
      const x2 = netMeshTopNear.sx + (netMeshBotNear.sx - netMeshTopNear.sx) * f + ripple;
      const y2 = netMeshTopNear.sy + (netMeshBotNear.sy - netMeshTopNear.sy) * f;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    const vCols = 8;
    for (let c = 0; c <= vCols; c++) {
      const f = c / vCols;
      const xt = netMeshTopFar.sx + (netMeshTopNear.sx + ripple - netMeshTopFar.sx) * f;
      const yt = netMeshTopFar.sy + (netMeshTopNear.sy - netMeshTopFar.sy) * f;
      const xb = netMeshBotFar.sx + (netMeshBotNear.sx + ripple - netMeshBotFar.sx) * f;
      const yb = netMeshBotFar.sy + (netMeshBotNear.sy - netMeshBotFar.sy) * f;
      ctx.beginPath();
      ctx.moveTo(xt, yt);
      ctx.lineTo(xb, yb);
      ctx.stroke();
    }

    // White top tape & bottom tape
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(netMeshTopFar.sx, netMeshTopFar.sy);
    ctx.lineTo(netMeshTopNear.sx + ripple, netMeshTopNear.sy);
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(netMeshBotFar.sx, netMeshBotFar.sy);
    ctx.lineTo(netMeshBotNear.sx + ripple, netMeshBotNear.sy);
    ctx.stroke();

    // Near padded net post
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(nearBot.sx, nearBot.sy);
    ctx.lineTo(nearTop.sx, nearTop.sy);
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(nearTop.sx, nearTop.sy - 2);
    ctx.lineTo(nearTop.sx, nearTop.sy + 14);
    ctx.stroke();

    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    p: PlayerEntity,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    const char = CHARACTERS[p.characterId];
    const groundPt = this.project(p.x, 0, p.z, w, h, shakeX, shakeY);
    const bodyPt = this.project(p.x, p.y, p.z, w, h, shakeX, shakeY);
    const unit = bodyPt.scale; // pixels per meter (~45-62px)

    // Ground Contact Shadow
    ctx.save();
    const shadowScale = Math.max(0.45, 1 - p.y * 0.18);
    ctx.fillStyle = `rgba(3, 7, 18, ${0.42 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(
      groundPt.sx,
      groundPt.sy,
      unit * 0.34 * shadowScale,
      unit * 0.11 * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Human controlled indicator chevron & ring
    if (p.isHuman) {
      ctx.strokeStyle = p.humanSlot === 0 ? '#38bdf8' : '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(groundPt.sx, groundPt.sy, unit * 0.44, unit * 0.14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Articulated Anime Character Rig
    ctx.save();
    ctx.translate(bodyPt.sx, bodyPt.sy);
    ctx.scale(p.facing * p.squashX, p.squashY);

    const flash = p.hitFlashTimer > 0;
    const isSliding = p.action === 'slide';
    const isAirborne = p.y > 0.12;
    const speedNorm = Math.min(1, Math.abs(p.vx) / 6.5);
    const stride = p.action === 'run' ? Math.sin(p.animTime * 15) * speedNorm : 0;
    const idleBounce = p.action === 'idle' ? Math.sin(p.animTime * 4.2) * 0.03 : 0;

    // Aura outline glow when First Impact ready or active
    const meter = p.team === 'left' ? state.leftSpecialMeter : state.rightSpecialMeter;
    // fast aura ring

    if (isSliding) {
      ctx.rotate(-0.98);
      ctx.translate(-unit * 0.25, -unit * 0.2);
    } else if (p.action === 'run') {
      ctx.rotate(0.14 * speedNorm);
    } else if (p.action === 'receive') {
      ctx.translate(0, unit * 0.14);
    } else if (p.action === 'spike_windup' && isAirborne) {
      ctx.rotate(-0.18);
    } else if (p.action === 'spike_swing') {
      ctx.rotate(0.22);
    }

    const skin = flash ? '#ffffff' : char.skinTone;
    const jersey = flash ? '#ffffff' : char.jerseyPrimary;
    const trim = flash ? '#ffffff' : char.jerseySecondary;
    const accent = flash ? '#ffffff' : char.jerseyTrim;

    const hipY = -unit * (0.78 - idleBounce);
    const shoulderY = -unit * (1.36 - idleBounce);
    const headY = -unit * (1.66 - idleBounce);

    const drawLimb = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      thickness: number,
      color: string
    ) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    // Back Leg
    const backKneeX = -unit * 0.1 + stride * unit * 0.22;
    const backKneeY = hipY + unit * 0.36;
    const backFootX = backKneeX - unit * 0.08 + stride * unit * 0.18;
    const backFootY = isAirborne ? backKneeY + unit * 0.28 : 0;
    drawLimb(-unit * 0.06, hipY, backKneeX, backKneeY, unit * 0.12, skin);
    drawLimb(backKneeX, backKneeY, backFootX, backFootY, unit * 0.11, skin);
    // Back shoe
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(backFootX + unit * 0.06, backFootY - unit * 0.03, unit * 0.11, unit * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();

    // Back Arm
    let backHandX = unit * 0.16;
    let backHandY = shoulderY + unit * 0.42;
    if (p.action === 'spike_windup') {
      backHandX = unit * 0.28;
      backHandY = shoulderY - unit * 0.18;
    } else if (p.action === 'receive') {
      backHandX = unit * 0.46;
      backHandY = shoulderY + unit * 0.18;
    }
    drawLimb(unit * 0.04, shoulderY, backHandX, backHandY, unit * 0.095, skin);

    // Front Leg
    const frontKneeX = unit * 0.12 - stride * unit * 0.22;
    const frontKneeY = hipY + unit * 0.36;
    const frontFootX = frontKneeX - unit * 0.04 - stride * unit * 0.18;
    const frontFootY = isAirborne ? frontKneeY + unit * 0.25 : 0;
    drawLimb(unit * 0.06, hipY, frontKneeX, frontKneeY, unit * 0.13, skin);
    drawLimb(frontKneeX, frontKneeY, frontFootX, frontFootY, unit * 0.115, skin);
    // Knee pad
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(frontKneeX, frontKneeY, unit * 0.075, 0, Math.PI * 2);
    ctx.fill();
    // Front shoe
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(frontFootX + unit * 0.06, frontFootY - unit * 0.03, unit * 0.115, unit * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shorts
    ctx.fillStyle = jersey;
    ctx.beginPath();
    ctx.roundRect(-unit * 0.16, hipY - unit * 0.12, unit * 0.34, unit * 0.26, unit * 0.05);
    ctx.fill();

    // Jersey Torso
    ctx.fillStyle = jersey;
    ctx.beginPath();
    ctx.moveTo(-unit * 0.17, shoulderY);
    ctx.lineTo(unit * 0.19, shoulderY);
    ctx.lineTo(unit * 0.15, hipY + unit * 0.02);
    ctx.lineTo(-unit * 0.15, hipY + unit * 0.02);
    ctx.closePath();
    ctx.fill();

    // Jersey diagonal stripe / collar trim
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(-unit * 0.15, shoulderY + unit * 0.1);
    ctx.lineTo(unit * 0.17, shoulderY + unit * 0.24);
    ctx.lineTo(unit * 0.16, shoulderY + unit * 0.34);
    ctx.lineTo(-unit * 0.15, shoulderY + unit * 0.2);
    ctx.closePath();
    ctx.fill();

    // Jersey Number (readable even when mirrored)
    ctx.save();
    ctx.translate(0, shoulderY + unit * 0.32);
    ctx.scale(p.facing, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.max(9, Math.round(unit * 0.24))}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(String(p.jerseyNumber), 0, 0);
    ctx.restore();

    // Head & Anime Face
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(unit * 0.02, headY, unit * 0.19, 0, Math.PI * 2);
    ctx.fill();

    // Anime Eye & Determined Brow
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(unit * 0.12, headY - unit * 0.01, unit * 0.045, unit * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = char.eyeColor;
    ctx.beginPath();
    ctx.arc(unit * 0.125, headY - unit * 0.005, unit * 0.026, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(unit * 0.135, headY - unit * 0.02, unit * 0.012, 0, Math.PI * 2);
    ctx.fill();

    // Multi-strand Hair + Secondary Physics Tail
    ctx.fillStyle = char.hairColor;
    ctx.beginPath();
    ctx.arc(0, headY - unit * 0.04, unit * 0.2, Math.PI * 0.78, Math.PI * 2.1);
    ctx.fill();

    // Hair spikes / bangs
    ctx.beginPath();
    ctx.moveTo(-unit * 0.16, headY - unit * 0.08);
    ctx.lineTo(-unit * 0.26, headY - unit * 0.22);
    ctx.lineTo(-unit * 0.08, headY - unit * 0.22);
    ctx.lineTo(unit * 0.05, headY - unit * 0.29);
    ctx.lineTo(unit * 0.16, headY - unit * 0.16);
    ctx.lineTo(unit * 0.25, headY - unit * 0.1);
    ctx.lineTo(unit * 0.08, headY - unit * 0.08);
    ctx.closePath();
    ctx.fill();

    // Trailing hair/ribbon strands driven by velocity + bob
    const trailLag = Math.max(-0.28, Math.min(0.28, -p.vx * p.facing * 0.03));
    const ribbonWave = Math.sin(p.animTime * 9) * 0.05;
    ctx.strokeStyle = char.hairStyle === 'long_ribbon' ? char.hairColor : char.hairHighlight;
    ctx.lineWidth = char.hairStyle === 'long_ribbon' ? unit * 0.11 : unit * 0.07;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-unit * 0.12, headY - unit * 0.04);
    ctx.quadraticCurveTo(
      -unit * (0.34 - trailLag),
      headY + unit * (0.04 + ribbonWave),
      -unit * (0.48 - trailLag * 1.4),
      headY + unit * (0.18 + ribbonWave * 1.6)
    );
    ctx.stroke();

    // Accessory (Headband / Visor / Hairpin Ribbon)
    ctx.strokeStyle = accent;
    ctx.lineWidth = unit * 0.055;
    ctx.beginPath();
    ctx.moveTo(-unit * 0.16, headY - unit * 0.07);
    ctx.lineTo(unit * 0.17, headY - unit * 0.09);
    ctx.stroke();

    // Front Hitting Arm (Whipped for Spike Windup / Swing / Receive)
    let elbowX = -unit * 0.05;
    let elbowY = shoulderY + unit * 0.2;
    let handX = unit * 0.15;
    let handY = shoulderY + unit * 0.35;

    if (p.action === 'spike_windup') {
      elbowX = -unit * 0.22;
      elbowY = shoulderY - unit * 0.18;
      handX = -unit * 0.35;
      handY = shoulderY - unit * 0.36;
    } else if (p.action === 'spike_swing') {
      elbowX = unit * 0.22;
      elbowY = shoulderY - unit * 0.24;
      handX = unit * 0.44;
      handY = shoulderY - unit * 0.1;
    } else if (p.action === 'receive') {
      elbowX = unit * 0.24;
      elbowY = shoulderY + unit * 0.15;
      handX = unit * 0.48;
      handY = shoulderY + unit * 0.18;
    } else if (p.action === 'run') {
      handX = -stride * unit * 0.25;
      handY = shoulderY + unit * 0.32;
    }

    drawLimb(-unit * 0.04, shoulderY + unit * 0.04, elbowX, elbowY, unit * 0.1, skin);
    drawLimb(elbowX, elbowY, handX, handY, unit * 0.09, skin);

    ctx.restore();

    // Nameplate above/under active player (clean unboxed text)
    if (p.isHuman || p.role === 'spiker') {
      ctx.save();
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(char.name, bodyPt.sx, groundPt.sy + 16);
      ctx.fillStyle = p.isHuman ? '#fde047' : 'rgba(255,255,255,0.88)';
      ctx.fillText(char.name, bodyPt.sx, groundPt.sy + 16);
      ctx.restore();
    }
  }

  private drawBallAndTrail(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    ball: BallEntity,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    // Ground Ball Shadow
    const bShadow = this.project(ball.x, 0.01, ball.z, w, h, shakeX, shakeY);
    const sScale = Math.max(0.35, 1 - ball.y * 0.11);
    ctx.fillStyle = `rgba(3, 7, 18, ${0.42 * sScale})`;
    ctx.beginPath();
    ctx.ellipse(
      bShadow.sx,
      bShadow.sy,
      bShadow.scale * BALL_RADIUS * 1.15 * sScale,
      bShadow.scale * BALL_RADIUS * 0.4 * sScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Draw Trail Ribbons
    if (ball.trail.length > 1) {
      ctx.save();
      for (let i = 1; i < ball.trail.length; i++) {
        const prev = ball.trail[i - 1];
        const curr = ball.trail[i];
        const alpha = Math.max(0, 1 - curr.age / curr.maxAge);
        const p1 = this.project(prev.x, prev.y, prev.z, w, h, shakeX, shakeY);
        const p2 = this.project(curr.x, curr.y, curr.z, w, h, shakeX, shakeY);

        let color = `rgba(248, 250, 252, ${alpha * 0.45})`;
        let lineW = 10 * alpha;

        if (curr.style === 'volt_slash') {
          color = `rgba(168, 85, 247, ${alpha * 0.92})`;
          lineW = 24 * alpha;
        } else if (curr.style === 'solar_beam') {
          color = `rgba(251, 191, 36, ${alpha * 0.95})`;
          lineW = 26 * alpha;
        } else if (curr.style === 'tide_dolphin') {
          color = `rgba(34, 211, 238, ${alpha * 0.92})`;
          lineW = 24 * alpha;
        }

        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, lineW);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();

        // Inner bright core on signature trails
        if (curr.style !== 'normal') {
          ctx.strokeStyle =
            curr.style === 'volt_slash'
              ? `rgba(245, 208, 254, ${alpha})`
              : curr.style === 'solar_beam'
              ? `rgba(254, 249, 195, ${alpha})`
              : `rgba(224, 242, 254, ${alpha})`;
          ctx.lineWidth = Math.max(1, lineW * 0.35);
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.stroke();
        }
      }

      // Stylized Glowing Dolphin Wave Crest along Mina's First Impact trail!
      if (ball.isFirstImpactShot && ball.impactStyle === 'tide_dolphin' && ball.trail.length >= 3) {
        const mid = ball.trail[Math.floor(ball.trail.length * 0.55)];
        const dp = this.project(mid.x, mid.y, mid.z, w, h, shakeX, shakeY);
        const angle = Math.atan2(-ball.vy, ball.vx);
        this.drawDolphinCrest(ctx, dp.sx, dp.sy, angle, Math.max(0.4, 1 - mid.age / mid.maxAge));
      }
      ctx.restore();
    }

    // Volleyball Sphere
    const bp = this.project(ball.x, ball.y, ball.z, w, h, shakeX, shakeY);
    const r = Math.max(8, BALL_RADIUS * bp.scale * 1.18);

    ctx.save();
    ctx.translate(bp.sx, bp.sy);

    if (ball.isFirstImpactShot) {
      ctx.fillStyle =
        ball.impactStyle === 'volt_slash'
          ? 'rgba(192, 132, 252, 0.35)'
          : ball.impactStyle === 'solar_beam'
          ? 'rgba(253, 224, 71, 0.35)'
          : 'rgba(34, 211, 238, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(ball.rotation);

    // Base sphere
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Blue & Yellow-Gold classic arcade volleyball curved panels
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.arc(-r * 0.6, -r * 0.2, r * 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(r * 0.65, r * 0.35, r * 0.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // "Chance Ball" floating badge on high sets
    if (ball.isChanceBall && state.phase === 'live_rally') {
      ctx.save();
      const badgeY = bp.sy - r - 18 + Math.sin(state.matchElapsedSec * 7) * 3;
      ctx.font = '700 12px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.strokeText('CHANCE BALL', bp.sx, badgeY);
      ctx.fillStyle = '#fde047';
      ctx.fillText('CHANCE BALL', bp.sx, badgeY);

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bp.sx, bp.sy, r + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawDolphinCrest(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    alpha: number
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#67e8f9';
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.7)';
    ctx.lineWidth = 2;

    // Stylized leaping dolphin silhouette
    ctx.beginPath();
    ctx.moveTo(-26, 6);
    ctx.quadraticCurveTo(-8, -20, 22, -4);
    ctx.quadraticCurveTo(32, 0, 26, 5);
    ctx.quadraticCurveTo(10, 4, -4, 10);
    ctx.lineTo(-14, 17);
    ctx.lineTo(-10, 8);
    ctx.lineTo(-28, 12);
    ctx.closePath();
    ctx.fill();

    // Dorsal fin
    ctx.beginPath();
    ctx.moveTo(-2, -10);
    ctx.lineTo(-9, -22);
    ctx.lineTo(5, -10);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawShockwaves(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    for (const sw of state.shockwaves) {
      const p = this.project(sw.x, sw.y, sw.z, w, h, shakeX, shakeY);
      const alpha = Math.max(0, 1 - sw.age / sw.maxAge);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3.5 * alpha;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, sw.radius * p.scale * 0.55, sw.radius * p.scale * 0.35, -0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const alpha = Math.max(0, 1 - p.age / p.maxAge);
      const sp = this.project(p.x, p.y, p.z, w, h, shakeX, shakeY);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sp.sx, sp.sy, p.size * (0.6 + alpha * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawCallouts(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    shakeX: number,
    shakeY: number
  ) {
    for (const c of state.callouts) {
      const p = this.project(c.x, c.y + c.age * 0.8, c.z, w, h, shakeX, shakeY);
      const alpha = Math.max(0, Math.min(1, 1 - Math.pow(c.age / c.maxAge, 2)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.font = 'italic 800 22px "Barlow Condensed", sans-serif';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 4;
      ctx.strokeText(c.text, p.sx, p.sy);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, p.sx, p.sy);
      if (c.subtext) {
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.strokeText(c.subtext, p.sx, p.sy + 18);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(c.subtext, p.sx, p.sy + 18);
      }
      ctx.restore();
    }
  }

  private drawCutInSequence(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number
  ) {
    const { characterId, timer, duration } = state.cutIn;
    const tNorm = Math.min(1, timer / duration);
    const char = CHARACTERS[characterId];

    ctx.save();

    // Dramatic Anime Letterbox Bars
    const barH = Math.min(48, h * 0.08);
    ctx.fillStyle = '#03050a';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);

    // Character-specific Anime Cut-In Sequences!
    if (characterId === 'kaelen') {
      this.drawKaelenCutIn(ctx, w, h, tNorm, char.auraColor, char.auraGlow);
    } else if (characterId === 'soren') {
      this.drawSorenCutIn(ctx, w, h, tNorm, char.auraColor, char.auraGlow);
    } else {
      this.drawMinaCutIn(ctx, w, h, tNorm, char.auraColor, char.auraGlow);
    }

    // Character Signature Banner Text
    const slideIn = Math.min(1, tNorm * 4);
    const textX = w * (0.08 + (1 - slideIn) * -0.15);
    ctx.save();
    ctx.font = `italic 800 ${Math.round(Math.min(54, w * 0.055))}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#05070e';
    ctx.lineWidth = 6;
    const label = `${char.name.toUpperCase()} · FIRST IMPACT`;
    ctx.strokeText(label, textX, h * 0.82);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, textX, h * 0.82);
    ctx.restore();

    ctx.restore();
  }

  private drawKaelenCutIn(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    tNorm: number,
    auraColor: string,
    auraGlow: string
  ) {
    // Deep obsidian & violet lightning storm backdrop
    const bg = ctx.createRadialGradient(w * 0.55, h * 0.42, 20, w * 0.55, h * 0.42, w * 0.7);
    bg.addColorStop(0, '#3b0764');
    bg.addColorStop(0.5, '#130b24');
    bg.addColorStop(1, '#04050a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Diagonal Anime Speed Lines
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const y0 = (i / 24) * h * 1.4 - h * 0.2;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(w, y0 - w * 0.35);
      ctx.stroke();
    }

    // Center Heroic Striker Pose (Zoom-in over 0.65s)
    const zoom = 0.94 + tNorm * 0.14;
    const cx = w * 0.54;
    const cy = h * 0.55;
    const s = Math.min(w, h) * 0.36 * zoom;

    ctx.save();
    ctx.translate(cx, cy);

    // Violet Electric Orb above hand
    const orbX = -s * 0.35;
    const orbY = -s * 0.95;
    const orbGrad = ctx.createRadialGradient(orbX, orbY, 4, orbX, orbY, s * 0.55);
    orbGrad.addColorStop(0, '#ffffff');
    orbGrad.addColorStop(0.25, auraGlow);
    orbGrad.addColorStop(0.65, auraColor);
    orbGrad.addColorStop(1, 'rgba(147, 51, 234, 0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(orbX, orbY, s * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Electric Lightning Arcs radiating from ball
    ctx.strokeStyle = '#f5d0fe';
    ctx.lineWidth = 3;
    for (let b = 0; b < 7; b++) {
      const ang = (b / 7) * Math.PI * 2 + tNorm * 5;
      ctx.beginPath();
      ctx.moveTo(orbX, orbY);
      ctx.lineTo(orbX + Math.cos(ang) * s * 0.32, orbY + Math.sin(ang) * s * 0.32);
      ctx.lineTo(orbX + Math.cos(ang + 0.35) * s * 0.62, orbY + Math.sin(ang + 0.35) * s * 0.62);
      ctx.stroke();
    }

    // Dramatic Torso & Raised Arm Silhouette + Shading
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, s * 0.8);
    ctx.lineTo(-s * 0.18, -s * 0.12);
    ctx.lineTo(s * 0.25, -s * 0.22);
    ctx.lineTo(s * 0.18, s * 0.85);
    ctx.closePath();
    ctx.fill();

    // Crimson & Violet Jersey Collar
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-s * 0.16, -s * 0.12);
    ctx.lineTo(s * 0.2, -s * 0.2);
    ctx.lineTo(s * 0.05, s * 0.08);
    ctx.closePath();
    ctx.fill();

    // Raised Striking Arm
    ctx.strokeStyle = '#e7c3a8';
    ctx.lineWidth = s * 0.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.1);
    ctx.lineTo(-s * 0.28, -s * 0.55);
    ctx.lineTo(orbX, orbY + s * 0.08);
    ctx.stroke();

    // Anime Head + Sharp Jaw + Flowing Spiky Silver-Violet Hair
    ctx.fillStyle = '#e7c3a8';
    ctx.beginPath();
    ctx.arc(s * 0.06, -s * 0.42, s * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Violet Anime Eye
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(-s * 0.02, -s * 0.43, s * 0.055, s * 0.032, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8b4fe';
    ctx.beginPath();
    ctx.arc(-s * 0.03, -s * 0.43, s * 0.022, 0, Math.PI * 2);
    ctx.fill();

    // Wind-swept Spiky Hair
    ctx.fillStyle = '#d8d4e8';
    ctx.beginPath();
    ctx.moveTo(-s * 0.16, -s * 0.48);
    ctx.lineTo(-s * 0.38, -s * 0.68);
    ctx.lineTo(-s * 0.12, -s * 0.64);
    ctx.lineTo(s * 0.04, -s * 0.82);
    ctx.lineTo(s * 0.18, -s * 0.64);
    ctx.lineTo(s * 0.42, -s * 0.62);
    ctx.lineTo(s * 0.24, -s * 0.44);
    ctx.lineTo(s * 0.36, -s * 0.3);
    ctx.lineTo(s * 0.12, -s * 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawSorenCutIn(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    tNorm: number,
    auraColor: string,
    auraGlow: string
  ) {
    // Tilted Golden Floodlight & Stadium Backdrop
    ctx.fillStyle = '#0c1222';
    ctx.fillRect(0, 0, w, h);

    // Radiant Sun Flare behind Soren
    const flareX = w * 0.34;
    const flareY = h * 0.32;
    const flareGrad = ctx.createRadialGradient(flareX, flareY, 10, flareX, flareY, w * 0.55);
    flareGrad.addColorStop(0, '#fef9c3');
    flareGrad.addColorStop(0.2, '#fbbf24');
    flareGrad.addColorStop(0.55, 'rgba(29, 78, 216, 0.35)');
    flareGrad.addColorStop(1, 'rgba(9, 13, 22, 0)');
    ctx.fillStyle = flareGrad;
    ctx.fillRect(0, 0, w, h);

    // Cross Lens Flare Rays
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(flareX - w * 0.4, flareY + h * 0.25);
    ctx.lineTo(flareX + w * 0.45, flareY - h * 0.28);
    ctx.moveTo(flareX - w * 0.15, flareY - h * 0.35);
    ctx.lineTo(flareX + w * 0.22, flareY + h * 0.5);
    ctx.stroke();
    ctx.restore();

    // Heroic Soren Silhouette in Royal Blue & White Kit reaching for the Flare
    const zoom = 0.96 + tNorm * 0.12;
    const s = Math.min(w, h) * 0.34 * zoom;
    ctx.save();
    ctx.translate(w * 0.56, h * 0.56);

    // Royal Blue Jersey Torso
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(-s * 0.22, -s * 0.15);
    ctx.lineTo(s * 0.28, -s * 0.1);
    ctx.lineTo(s * 0.18, s * 0.85);
    ctx.lineTo(-s * 0.28, s * 0.8);
    ctx.closePath();
    ctx.fill();

    // White Diagonal Trim
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, -s * 0.05);
    ctx.lineTo(s * 0.25, s * 0.15);
    ctx.lineTo(s * 0.22, s * 0.28);
    ctx.lineTo(-s * 0.22, s * 0.08);
    ctx.closePath();
    ctx.fill();

    // Extended Pointing/Striking Arm toward Flare
    ctx.strokeStyle = '#f5d0b0';
    ctx.lineWidth = s * 0.14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.18, -s * 0.1);
    ctx.lineTo(-s * 0.62, -s * 0.42);
    ctx.stroke();

    // Head + Blonde Windswept Hair + Amber Rim Glow
    ctx.fillStyle = '#f5d0b0';
    ctx.beginPath();
    ctx.arc(-s * 0.04, -s * 0.42, s * 0.21, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f3e8c8';
    ctx.beginPath();
    ctx.arc(-s * 0.02, -s * 0.48, s * 0.24, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();

    // Amber Visor Band
    ctx.strokeStyle = auraColor;
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    ctx.moveTo(-s * 0.24, -s * 0.5);
    ctx.lineTo(s * 0.18, -s * 0.52);
    ctx.stroke();

    // Golden Dust Motes
    ctx.fillStyle = auraGlow;
    for (let i = 0; i < 18; i++) {
      const mx = ((i * 73) % (w * 0.7)) - w * 0.35;
      const my = ((i * 47 + tNorm * 120) % (h * 0.7)) - h * 0.35;
      ctx.beginPath();
      ctx.arc(mx, my, 2.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawMinaCutIn(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    tNorm: number,
    auraColor: string,
    auraGlow: string
  ) {
    if (tNorm < 0.52) {
      // Phase 1 (0 - 0.34s): Dramatic Close-Up Anime Eye & Hairpin Wind Portrait!
      const pNorm = tNorm / 0.52;
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#452b1f');
      bg.addColorStop(1, '#1e293b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const zoom = 1.0 + pNorm * 0.08;
      ctx.save();
      ctx.translate(w * 0.5, h * 0.52);
      ctx.scale(zoom, zoom);

      const faceR = Math.min(w, h) * 0.34;
      // Face oval
      ctx.fillStyle = '#fce0cc';
      ctx.beginPath();
      ctx.ellipse(0, 0, faceR * 0.78, faceR * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive Large Cyan Anime Eyes
      for (const side of [-1, 1]) {
        const ex = side * faceR * 0.32;
        const ey = -faceR * 0.06;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ex, ey, faceR * 0.19, faceR * 0.14, side * -0.06, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(ex, ey, faceR * 0.125, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex, ey - faceR * 0.01, faceR * 0.06, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(ex - faceR * 0.04, ey - faceR * 0.05, faceR * 0.032, 0, Math.PI * 2);
        ctx.fill();

        // Eyelash arc
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ex, ey + faceR * 0.04, faceR * 0.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }

      // Flowing Dark Navy Hair Bangs + Aqua Hairpin Ribbon
      ctx.fillStyle = '#1e293b';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * faceR * 0.22 - faceR * 0.15, -faceR * 0.85);
        ctx.quadraticCurveTo(
          i * faceR * 0.2 + pNorm * 28,
          -faceR * 0.3,
          i * faceR * 0.25 + pNorm * 45,
          faceR * 0.1
        );
        ctx.lineTo(i * faceR * 0.22 + faceR * 0.08, -faceR * 0.85);
        ctx.closePath();
        ctx.fill();
      }

      // Aqua Hairpin Cross + Streaming Ribbon
      ctx.strokeStyle = auraGlow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-faceR * 0.35, -faceR * 0.45);
      ctx.lineTo(-faceR * 0.15, -faceR * 0.42);
      ctx.moveTo(-faceR * 0.26, -faceR * 0.52);
      ctx.lineTo(-faceR * 0.24, -faceR * 0.35);
      ctx.stroke();

      ctx.restore();
    } else {
      // Phase 2 (0.34 - 0.65s): Full-body Action Pose over Black with Vertical Speed Lines & Dolphin Wave!
      const pNorm = (tNorm - 0.52) / 0.48;
      ctx.fillStyle = '#03060c';
      ctx.fillRect(0, 0, w, h);

      // Vertical Speed Lines
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.3)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 20; i++) {
        const lx = (i / 20) * w;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, h);
        ctx.stroke();
      }

      const s = Math.min(w, h) * 0.35 * (0.95 + pNorm * 0.1);
      ctx.save();
      ctx.translate(w * 0.52, h * 0.54);

      // Aqua Wave & Dolphin Aura Arc
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.95, -Math.PI * 0.75, Math.PI * 0.15);
      ctx.stroke();

      // Mina Navy/Cyan Kit Pose
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, -s * 0.15);
      ctx.lineTo(s * 0.22, -s * 0.18);
      ctx.lineTo(s * 0.15, s * 0.72);
      ctx.lineTo(-s * 0.15, s * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(-s * 0.15, -s * 0.1, s * 0.3, s * 0.16);

      // Outstretched Hand & Head
      ctx.strokeStyle = '#fce0cc';
      ctx.lineWidth = s * 0.11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.18, -s * 0.12);
      ctx.lineTo(s * 0.55, -s * 0.35);
      ctx.stroke();

      ctx.fillStyle = '#fce0cc';
      ctx.beginPath();
      ctx.arc(0, -s * 0.4, s * 0.18, 0, Math.PI * 2);
      ctx.fill();

      // Long Flowing Hair + Aqua Ribbon
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-s * 0.04, -s * 0.42, s * 0.2, Math.PI * 0.7, Math.PI * 2.1);
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.14, -s * 0.5);
      ctx.quadraticCurveTo(-s * 0.45, -s * 0.65, -s * 0.68, -s * 0.42);
      ctx.stroke();

      ctx.restore();
    }
  }
}

export function drawCharacterAvatarSVG(charId: CharacterId): string {
  return CHARACTERS[charId].auraColor;
}
