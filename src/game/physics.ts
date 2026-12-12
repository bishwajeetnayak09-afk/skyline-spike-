import { CHARACTERS } from './characters';
import {
  awardRallyPoint,
  BALL_GRAVITY,
  BALL_RADIUS,
  computeAiTargetPosition,
  COURT_HALF_LENGTH,
  COURT_HALF_WIDTH,
  determineFloorFaultTeam,
  DIFFICULTY_PARAMS,
  formatContactHeightM,
  GRAVITY,
  MAX_BALL_SPEED,
  NET_BOTTOM,
  NET_HEIGHT,
  velocityToKmh,
} from './rules';
import {
  BallTrailPoint,
  CharacterId,
  PlayerEntity,
  PlayerInput,
  SimState,
  TeamSide,
} from './types';

export interface SimEventCallbacks {
  onSound?: (
    type: 'bump' | 'spike' | 'first_impact_charge' | 'first_impact_hit' | 'whistle' | 'net' | 'slide' | 'jump' | 'score' | 'victory',
    intensity?: number
  ) => void;
  onSuperSpike?: (speedKmh: number) => void;
  onMatchVictory?: (winner: TeamSide) => void;
}

const EMPTY_INPUT: PlayerInput = {
  moveX: 0,
  moveZ: 0,
  jumpPressed: false,
  jumpHeld: false,
  spikePressed: false,
  receivePressed: false,
  slidePressed: false,
  firstImpactPressed: false,
};

let nextCalloutId = 1;

function addCallout(
  state: SimState,
  text: string,
  x: number,
  y: number,
  z: number,
  color: string,
  subtext?: string
) {
  state.callouts.push({
    id: nextCalloutId++,
    text,
    subtext,
    x,
    y,
    z,
    age: 0,
    maxAge: 1.15,
    color,
  });
  if (state.callouts.length > 8) {
    state.callouts.shift();
  }
}

function addShockwave(
  state: SimState,
  x: number,
  y: number,
  z: number,
  maxRadius: number,
  color: string
) {
  state.shockwaves.push({
    x,
    y,
    z,
    radius: 0.25,
    maxRadius,
    age: 0,
    maxAge: 0.42,
    color,
  });
  if (state.shockwaves.length > 12) {
    state.shockwaves.shift();
  }
}

function addFloorScorch(state: SimState, x: number, z: number, color: string) {
  state.floorScorches.push({
    x,
    z,
    radius: 0.95,
    age: 0,
    maxAge: 3.4,
    color,
  });
  if (state.floorScorches.length > 10) {
    state.floorScorches.shift();
  }
}

export function resetPositionsForServe(state: SimState, servingTeam: TeamSide) {
  state.servingTeam = servingTeam;
  state.touchesOnSide = 0;
  state.currentPossessionTeam = servingTeam;
  state.ball.isChanceBall = false;
  state.ball.isFirstImpactShot = false;
  state.ball.impactStyle = 'normal';
  state.ball.trail = [];

  for (const p of state.players) {
    const dir = p.team === 'left' ? 1 : -1;
    p.y = 0;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.action = 'idle';
    p.actionTimer = 0;
    p.isFirstImpactActive = false;

    if (p.role === 'spiker') {
      if (p.team === servingTeam) {
        p.x = -8.2 * dir;
        p.z = 0;
      } else {
        p.x = -2.8 * dir;
        p.z = -0.7;
      }
    } else if (p.role === 'setter') {
      p.x = -1.5 * dir;
      p.z = 0.5;
    } else {
      p.x = -6.1 * dir;
      p.z = 1.2;
    }
  }

  const serverDir = servingTeam === 'left' ? 1 : -1;
  state.ball.x = -7.6 * serverDir;
  state.ball.y = 1.45;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.lastTouchTeam = servingTeam;
}

export function launchLabChanceBall(state: SimState) {
  state.labTossCount += 1;
  state.touchesOnSide = 2;
  state.currentPossessionTeam = 'left';
  state.ball.x = -2.4;
  state.ball.y = 1.7;
  state.ball.z = 0;
  // Crisp high arc peaking right at the spiker's attack sweet spot (-1.6m to -2.2m)
  const targetX = -1.65 - (state.labTossCount % 3) * 0.45;
  const flightTime = 1.05;
  state.ball.vx = (targetX - state.ball.x) / flightTime;
  state.ball.vy = 9.8;
  state.ball.vz = 0;
  state.ball.isChanceBall = true;
  state.ball.isFirstImpactShot = false;
  state.ball.impactStyle = 'normal';
  state.ball.lastTouchTeam = 'left';
  state.ball.trail = [];
  state.leftSpecialMeter = Math.min(100, Math.max(state.leftSpecialMeter, 100));
}

function executeServe(state: SimState, team: TeamSide, callbacks?: SimEventCallbacks) {
  const dir = team === 'left' ? 1 : -1;
  const server = state.players.find((p) => p.team === team && p.role === 'spiker');
  if (server) {
    server.action = 'spike_swing';
    server.actionTimer = 0.25;
    server.vy = 6.2;
  }
  state.ball.x = -7.4 * dir;
  state.ball.y = 2.6;
  state.ball.z = (Math.random() - 0.5) * 1.4;
  state.ball.vx = (11.2 + Math.random() * 2.0) * dir;
  state.ball.vy = 7.4;
  state.ball.vz = -state.ball.z * 0.45;
  state.ball.lastTouchTeam = team;
  state.touchesOnSide = 0;
  state.currentPossessionTeam = team === 'left' ? 'right' : 'left';
  state.phase = 'live_rally';
  state.telemetry.rallyTouchCount += 1;
  callbacks?.onSound?.('whistle', 0.8);
  callbacks?.onSound?.('spike', 0.7);
}

function triggerFirstImpactCutIn(
  state: SimState,
  player: PlayerEntity,
  callbacks?: SimEventCallbacks
) {
  if (player.team === 'left') {
    state.leftSpecialMeter = 0;
  } else {
    state.rightSpecialMeter = 0;
  }
  player.isFirstImpactActive = true;
  state.phase = 'cut_in';
  state.cutIn = {
    active: true,
    characterId: player.characterId,
    team: player.team,
    timer: 0,
    duration: 0.65,
    playerId: player.id,
    ballX: state.ball.x,
    ballY: state.ball.y,
    ballZ: state.ball.z,
  };
  state.spotlightAlpha = 1;
  callbacks?.onSound?.('first_impact_charge', 1.0);
}

function completeFirstImpactSpike(
  state: SimState,
  player: PlayerEntity,
  input: PlayerInput,
  callbacks?: SimEventCallbacks
) {
  const dir = player.team === 'left' ? 1 : -1;
  const char = CHARACTERS[player.characterId];
  const aimSteep = input.moveX * dir > 0.2 ? 1.15 : input.moveX * dir < -0.2 ? 0.78 : 1.0;

  let vx = 29.5 * dir;
  let vy = -11.5;

  if (char.cutInStyle === 'volt_slash') {
    // Kaelen: Steep violet-dark-slash power spike into mid/front court
    vx = 27.5 * dir * aimSteep;
    vy = -14.8;
  } else if (char.cutInStyle === 'solar_beam') {
    // Soren: Blazing high-velocity golden-cobalt laser beam
    vx = 34.5 * dir * aimSteep;
    vy = -9.6;
  } else {
    // Mina: High-speed cyan dolphin wave drive hitting deep corners
    vx = 32.0 * dir * aimSteep;
    vy = -11.2;
  }

  // Clamp peak speed cleanly within arcade envelope
  const speed = Math.hypot(vx, vy);
  if (speed > MAX_BALL_SPEED) {
    const scale = MAX_BALL_SPEED / speed;
    vx *= scale;
    vy *= scale;
  }

  state.ball.x = player.x + dir * 0.42;
  state.ball.y = Math.max(NET_HEIGHT + 0.38, player.y + 1.55);
  state.ball.vx = vx;
  state.ball.vy = vy;
  state.ball.vz = (input.moveZ || (Math.random() - 0.5) * 0.4) * 3.5;
  state.ball.isChanceBall = false;
  state.ball.isFirstImpactShot = true;
  state.ball.impactStyle = char.cutInStyle;
  state.ball.lastTouchTeam = player.team;
  state.ball.lastTouchPlayerId = player.id;
  state.ball.lastTouchRole = player.role;
  state.touchesOnSide = 0;
  state.currentPossessionTeam = player.team === 'left' ? 'right' : 'left';

  player.action = 'spike_swing';
  player.actionTimer = 0.34;
  player.isFirstImpactActive = false;
  player.firstImpactBufferTimer = 0;
  player.spikeBufferTimer = 0;
  player.hitFlashTimer = 0.08;
  player.squashX = 1.24;
  player.squashY = 0.82;

  const kmh = velocityToKmh(vx, vy, state.ball.vz);
  const contactM = formatContactHeightM(state.ball.y);
  state.telemetry.lastSpikeSpeedKmh = kmh;
  state.telemetry.lastContactHeightM = contactM;
  state.telemetry.peakSpikeSpeedKmh = Math.max(state.telemetry.peakSpikeSpeedKmh, kmh);
  state.telemetry.lastScorerName = char.name;
  state.telemetry.lastScorerTeam = player.team;
  const perf = player.team === 'left' ? state.telemetry.leftPerf : state.telemetry.rightPerf;
  perf.spikes += 1;
  perf.firstImpacts += 1;

  state.hitstopTimer = 0.085;
  state.cameraShake = 0.85;
  state.spotlightAlpha = 0.85;
  addShockwave(state, state.ball.x, state.ball.y, state.ball.z, 2.9, char.auraGlow);
  addCallout(
    state,
    `${char.name.toUpperCase()} FIRST IMPACT`,
    state.ball.x,
    state.ball.y + 0.7,
    state.ball.z,
    char.auraGlow,
    `${kmh.toFixed(2)} km/h`
  );

  callbacks?.onSound?.('first_impact_hit', 1.0);
  if (kmh >= 195) {
    callbacks?.onSuperSpike?.(kmh);
  }
}

function resolveBallPlayerContact(
  state: SimState,
  player: PlayerEntity,
  input: PlayerInput,
  callbacks?: SimEventCallbacks
) {
  const ball = state.ball;
  const dir = player.team === 'left' ? 1 : -1;
  const char = CHARACTERS[player.characterId];
  const reachY = player.y + (player.y > 0.45 ? 1.55 : 1.05);
  const dx = ball.x - player.x;
  const dy = ball.y - reachY;
  const dist = Math.hypot(dx, dy);

  const hitRadius =
    player.action === 'slide'
      ? 1.48
      : player.y > 0.45
      ? 1.38
      : 1.18;

  if (dist > hitRadius) return false;
  if (player.actionTimer > 0.14 && player.action === 'spike_swing') return false;

  // Prevent instant double-contact by same player
  if (ball.lastTouchPlayerId === player.id && state.touchesOnSide > 0 && ball.vy > 1.5) {
    return false;
  }

  const ballComingFromOtherTeam = state.currentPossessionTeam !== player.team;
  if (ballComingFromOtherTeam) {
    state.touchesOnSide = 0;
    state.currentPossessionTeam = player.team;
  }

  const isAirborneSpike =
    player.y > 0.52 &&
    (input.spikePressed ||
      input.firstImpactPressed ||
      player.spikeBufferTimer > 0 ||
      (!player.isHuman && player.role === 'spiker'));

  const specialMeter =
    player.team === 'left' ? state.leftSpecialMeter : state.rightSpecialMeter;

  // Check for First Impact cut-in trigger!
  const wantsFirstImpact =
    (input.firstImpactPressed ||
      player.firstImpactBufferTimer > 0 ||
      (!player.isHuman && Math.random() < 0.25)) &&
    specialMeter >= 100 &&
    player.y > 0.65 &&
    Math.abs(player.x) < 4.8 &&
    ball.y > 2.25;

  if (wantsFirstImpact && state.mode !== ('title' as string)) {
    triggerFirstImpactCutIn(state, player, callbacks);
    return true;
  }

  // Block check at net
  const isNetBlock =
    player.y > 0.7 &&
    Math.abs(player.x) < 1.35 &&
    ballComingFromOtherTeam &&
    ball.vx * dir < -4.0;

  if (isNetBlock) {
    ball.vx = 5.5 * dir;
    ball.vy = 4.2;
    ball.vz = (Math.random() - 0.5) * 1.8;
    ball.isChanceBall = false;
    ball.isFirstImpactShot = false;
    ball.impactStyle = 'normal';
    ball.lastTouchTeam = player.team;
    ball.lastTouchPlayerId = player.id;
    ball.lastTouchRole = player.role;
    state.touchesOnSide = 0;
    state.currentPossessionTeam = player.team === 'left' ? 'right' : 'left';
    state.hitstopTimer = 0.05;
    state.cameraShake = 0.45;
    const perf = player.team === 'left' ? state.telemetry.leftPerf : state.telemetry.rightPerf;
    perf.killBlocks += 1;
    addShockwave(state, ball.x, ball.y, ball.z, 1.5, '#f8fafc');
    addCallout(state, 'KILL BLOCK!', ball.x, ball.y + 0.5, ball.z, '#38bdf8');
    callbacks?.onSound?.('spike', 0.9);
    return true;
  }

  if (isAirborneSpike) {
    const powerScale = char.powerStat / 92;
    const diffScale = player.isHuman ? 1.0 : DIFFICULTY_PARAMS[state.difficulty].spikePowerScale;
    const bonusChance = ball.isChanceBall ? 1.14 : 1.0;
    const aimFactor = input.moveX * dir > 0.2 ? 1.12 : input.moveX * dir < -0.2 ? 0.84 : 1.0;

    // Ensure spike clears the net cleanly while flying fast downward
    const distToNet = Math.max(0.8, Math.abs(player.x));
    const speedX = (21.5 + Math.random() * 3.5) * powerScale * diffScale * bonusChance * aimFactor;
    const tToNet = distToNet / speedX;
    const minVyToClearNet =
      (NET_HEIGHT + 0.25 - ball.y + 0.5 * BALL_GRAVITY * tToNet * tToNet) / tToNet;

    ball.vx = speedX * dir;
    ball.vy = Math.max(minVyToClearNet, -5.8 + (player.y > 1.7 ? -2.2 : 0.8));
    ball.vz = (input.moveZ || (Math.random() - 0.5) * 0.6) * 2.8;
    ball.isChanceBall = false;
    ball.isFirstImpactShot = false;
    ball.impactStyle = char.cutInStyle;
    ball.lastTouchTeam = player.team;
    ball.lastTouchPlayerId = player.id;
    ball.lastTouchRole = player.role;
    state.touchesOnSide = 0;
    state.currentPossessionTeam = player.team === 'left' ? 'right' : 'left';

    player.action = 'spike_swing';
    player.actionTimer = 0.28;
    player.spikeBufferTimer = 0;
    player.hitFlashTimer = 0.05;
    player.squashX = 1.18;
    player.squashY = 0.85;

    const kmh = velocityToKmh(ball.vx, ball.vy, ball.vz);
    const contactM = formatContactHeightM(ball.y);
    state.telemetry.lastSpikeSpeedKmh = kmh;
    state.telemetry.lastContactHeightM = contactM;
    state.telemetry.peakSpikeSpeedKmh = Math.max(state.telemetry.peakSpikeSpeedKmh, kmh);
    state.telemetry.lastScorerName = char.name;
    state.telemetry.lastScorerTeam = player.team;
    const perf = player.team === 'left' ? state.telemetry.leftPerf : state.telemetry.rightPerf;
    perf.spikes += 1;

    // Charge special meter on strong spikes
    if (player.team === 'left') {
      state.leftSpecialMeter = Math.min(100, state.leftSpecialMeter + 24);
    } else {
      state.rightSpecialMeter = Math.min(100, state.rightSpecialMeter + 24);
    }

    state.hitstopTimer = 0.055;
    state.cameraShake = 0.42;
    addShockwave(state, ball.x, ball.y, ball.z, 1.8, char.auraGlow);
    if (kmh >= 145) {
      addCallout(
        state,
        'POWER SPIKE!',
        ball.x,
        ball.y + 0.5,
        ball.z,
        '#fbbf24',
        `${kmh.toFixed(1)} km/h`
      );
    }
    callbacks?.onSound?.('spike', 0.9);
    return true;
  }

  // Receive / Bump / Set (1st, 2nd, or 3rd touch)
  state.touchesOnSide += 1;
  state.telemetry.rallyTouchCount += 1;

  if (player.team === 'left') {
    state.leftSpecialMeter = Math.min(100, state.leftSpecialMeter + 14);
  } else {
    state.rightSpecialMeter = Math.min(100, state.rightSpecialMeter + 14);
  }

  if (state.touchesOnSide === 1) {
    // Pass toward setter zone (-1.4m from net)
    const setterX = -1.6 * dir;
    const flightT = 0.88;
    ball.vx = (setterX - ball.x) / flightT;
    ball.vy = 0.5 * BALL_GRAVITY * flightT + (2.3 - ball.y) / flightT;
    ball.vz = (0.3 - ball.z) * 0.8;
    ball.isChanceBall = false;
    player.action = player.action === 'slide' ? 'slide' : 'receive';
    player.actionTimer = 0.24;
    if (ball.isFirstImpactShot) {
      addCallout(state, 'MIRACLE DIG!', ball.x, ball.y + 0.5, ball.z, '#38bdf8');
    }
  } else if (state.touchesOnSide === 2) {
    // High Set -> Chance Ball!
    const spikerTargetX = -2.2 * dir;
    const flightT = 1.05;
    ball.vx = (spikerTargetX - ball.x) / flightT;
    ball.vy = 10.2;
    ball.vz = -ball.z * 0.7;
    ball.isChanceBall = true;
    player.action = 'receive';
    player.actionTimer = 0.26;
    addCallout(state, 'HIGH SET!', ball.x, ball.y + 0.8, ball.z, '#fde047');
  } else {
    // 3rd touch emergency free ball over the net
    const targetOppX = 4.5 * dir;
    const flightT = 1.25;
    ball.vx = (targetOppX - ball.x) / flightT;
    ball.vy = 9.4;
    ball.vz = (Math.random() - 0.5) * 1.5;
    ball.isChanceBall = true;
    state.touchesOnSide = 0;
    state.currentPossessionTeam = player.team === 'left' ? 'right' : 'left';
    player.action = 'receive';
    player.actionTimer = 0.26;
  }

  ball.isFirstImpactShot = false;
  ball.impactStyle = 'normal';
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayerId = player.id;
  ball.lastTouchRole = player.role;
  player.squashX = 1.12;
  player.squashY = 0.9;
  const perf = player.team === 'left' ? state.telemetry.leftPerf : state.telemetry.rightPerf;
  perf.digs += 1;

  callbacks?.onSound?.('bump', 0.75);
  return true;
}

function getInputForPlayer(
  player: PlayerEntity,
  inputs: { p1: PlayerInput; p2?: PlayerInput; slots?: Record<number, PlayerInput> }
): PlayerInput {
  if (player.humanSlot !== null) {
    if (inputs.slots && inputs.slots[player.humanSlot]) {
      return inputs.slots[player.humanSlot];
    }
    if (player.humanSlot === 0) return inputs.p1;
    if (player.humanSlot === 1) return inputs.p2 ?? EMPTY_INPUT;
  }
  return EMPTY_INPUT;
}

export function stepSimulation(
  state: SimState,
  rawDt: number,
  inputs: { p1: PlayerInput; p2?: PlayerInput; slots?: Record<number, PlayerInput> },
  callbacks?: SimEventCallbacks
) {
  const dt = Math.min(rawDt, 0.05);
  state.tickCount += 1;

  // Decay visual timers even during hitstop
  state.cameraShake = Math.max(0, state.cameraShake - dt * 2.8);
  state.netRippleTimer = Math.max(0, state.netRippleTimer - dt);
  if (state.phase !== 'cut_in') {
    state.spotlightAlpha = Math.max(0, state.spotlightAlpha - dt * 1.4);
  }

  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.age += dt;
    sw.radius = sw.maxRadius * (1 - Math.pow(1 - sw.age / sw.maxAge, 2));
    if (sw.age >= sw.maxAge) state.shockwaves.splice(i, 1);
  }

  for (let i = state.floorScorches.length - 1; i >= 0; i--) {
    state.floorScorches[i].age += dt;
    if (state.floorScorches[i].age >= state.floorScorches[i].maxAge) {
      state.floorScorches.splice(i, 1);
    }
  }

  for (let i = state.callouts.length - 1; i >= 0; i--) {
    state.callouts[i].age += dt;
    if (state.callouts[i].age >= state.callouts[i].maxAge) {
      state.callouts.splice(i, 1);
    }
  }

  // Handle Cut-In Freeze Sequence (0.65s dramatic anime cut-in)
  if (state.phase === 'cut_in') {
    state.cutIn.timer += dt;
    if (state.cutIn.timer >= state.cutIn.duration) {
      state.cutIn.active = false;
      state.phase = 'live_rally';
      const striker = state.players.find((p) => p.id === state.cutIn.playerId);
      if (striker) {
        const input = getInputForPlayer(striker, inputs);
        completeFirstImpactSpike(state, striker, input, callbacks);
      }
    }
    return;
  }

  // Handle Sim Hit-Stop (60-90ms freeze on heavy spikes)
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  state.matchElapsedSec += dt;

  // Match / Set Over wait
  if (state.phase === 'match_over') {
    return;
  }

  if (state.phase === 'set_over') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.leftScore = 0;
      state.rightScore = 0;
      state.phase = 'pre_serve';
      state.phaseTimer = 0.7;
      resetPositionsForServe(state, state.servingTeam);
    }
    return;
  }

  if (state.phase === 'point_scored') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      if (state.mode === 'lab') {
        state.phase = 'live_rally';
        launchLabChanceBall(state);
      } else {
        state.phase = 'pre_serve';
        state.phaseTimer = 0.65;
        resetPositionsForServe(state, state.servingTeam);
      }
    }
    return;
  }

  if (state.phase === 'pre_serve') {
    state.phaseTimer -= dt;
    const server = state.players.find((p) => p.team === state.servingTeam && p.role === 'spiker');
    const serverInput = server && server.isHuman ? getInputForPlayer(server, inputs) : undefined;
    const manualServe =
      serverInput && (serverInput.jumpPressed || serverInput.spikePressed) && state.phaseTimer < 0.55;
    if (state.phaseTimer <= 0 || manualServe) {
      executeServe(state, state.servingTeam, callbacks);
    }
  }

  // Free Spike Lab auto-toss refill
  if (state.mode === 'lab') {
    state.leftSpecialMeter = Math.min(100, state.leftSpecialMeter + dt * 45);
    if (state.ball.y <= BALL_RADIUS + 0.02 || Math.abs(state.ball.x) > COURT_HALF_LENGTH + 1.5) {
      state.labAutoTossTimer -= dt;
      if (state.labAutoTossTimer <= 0) {
        launchLabChanceBall(state);
        state.labAutoTossTimer = 0.45;
      }
    }
  }

  // Update Ball Trail
  for (let i = state.ball.trail.length - 1; i >= 0; i--) {
    state.ball.trail[i].age += dt;
    if (state.ball.trail[i].age >= state.ball.trail[i].maxAge) {
      state.ball.trail.splice(i, 1);
    }
  }

  // Update Players
  for (const player of state.players) {
    player.animTime += dt;
    player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
    player.slideCooldown = Math.max(0, player.slideCooldown - dt);
    player.actionTimer = Math.max(0, player.actionTimer - dt);
    player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
    player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);

    if (player.jumpBufferTimer > 0) player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    if (player.spikeBufferTimer > 0) player.spikeBufferTimer = Math.max(0, player.spikeBufferTimer - dt);
    if (player.firstImpactBufferTimer > 0) {
      player.firstImpactBufferTimer = Math.max(0, player.firstImpactBufferTimer - dt);
    }

    let ctrl: PlayerInput;
    if (player.isHuman) {
      ctrl = getInputForPlayer(player, inputs);
    } else {
      const diff = DIFFICULTY_PARAMS[state.difficulty];
      player.aiDecisionTimer -= dt;
      if (player.aiDecisionTimer <= 0) {
        player.aiDecisionTimer = diff.reactionDelay;
        const ai = computeAiTargetPosition(
          player,
          state.ball,
          state.touchesOnSide,
          state.currentPossessionTeam
        );
        player.aiTargetX = ai.targetX;
        player.aiTargetZ = ai.targetZ;
        ctrl = {
          moveX:
            Math.abs(ai.targetX - player.x) > 0.16
              ? Math.sign(ai.targetX - player.x) * diff.moveSpeedScale
              : 0,
          moveZ:
            Math.abs(ai.targetZ - player.z) > 0.16
              ? Math.sign(ai.targetZ - player.z) * 0.7
              : 0,
          jumpPressed: ai.wantJump,
          jumpHeld: ai.wantJump,
          spikePressed: ai.wantSpike,
          receivePressed: false,
          slidePressed: ai.wantSlide,
          firstImpactPressed: ai.wantSpike && Math.random() < 0.25,
        };
      } else {
        const dx = player.aiTargetX - player.x;
        const dz = player.aiTargetZ - player.z;
        ctrl = {
          moveX: Math.abs(dx) > 0.18 ? Math.sign(dx) * diff.moveSpeedScale : 0,
          moveZ: Math.abs(dz) > 0.18 ? Math.sign(dz) * 0.65 : 0,
          jumpPressed: false,
          jumpHeld: false,
          spikePressed: false,
          receivePressed: false,
          slidePressed: false,
          firstImpactPressed: false,
        };
      }
    }

    if (ctrl.jumpPressed) player.jumpBufferTimer = 0.13;
    if (ctrl.spikePressed) player.spikeBufferTimer = 0.14;
    if (ctrl.firstImpactPressed) player.firstImpactBufferTimer = 0.35;

    const char = CHARACTERS[player.characterId];
    const baseSpeed = 6.8 * (char.speedStat / 90);
    const jumpPower = 11.4 * (char.jumpStat / 92);

    // Horizontal movement
    if (player.action !== 'slide') {
      const targetVx = ctrl.moveX * baseSpeed;
      player.vx += (targetVx - player.vx) * Math.min(1, dt * 16);

      // Gentle Z depth tracking toward ball when human on same side for intuitive 2.5D hits
      if (player.isHuman && Math.abs(ctrl.moveZ) < 0.1) {
        const onSameSide =
          (player.team === 'left' && state.ball.x < 1.5) ||
          (player.team === 'right' && state.ball.x > -1.5);
        const targetZ = onSameSide ? state.ball.z * 0.85 : 0;
        player.vz = (targetZ - player.z) * 3.2;
      } else {
        player.vz = ctrl.moveZ * 4.5;
      }
    } else {
      player.vx *= Math.pow(0.06, dt);
      player.vz *= Math.pow(0.06, dt);
    }

    // Slide / Dive
    if (ctrl.slidePressed && player.y <= 0.05 && player.slideCooldown <= 0) {
      const slideDir = Math.abs(ctrl.moveX) > 0.1 ? Math.sign(ctrl.moveX) : player.facing;
      player.vx = slideDir * 11.5;
      player.action = 'slide';
      player.actionTimer = 0.36;
      player.slideCooldown = 0.55;
      player.squashX = 1.25;
      player.squashY = 0.72;
      callbacks?.onSound?.('slide', 0.7);
    }

    // Coyote time & Jump
    if (player.y <= 0.001) {
      player.coyoteTimer = 0.09;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0 && player.action !== 'slide') {
      player.vy = jumpPower;
      player.y = 0.02;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.action = 'jump';
      player.squashX = 0.84;
      player.squashY = 1.2;
      callbacks?.onSound?.('jump', 0.7);
    }

    // Variable jump cut
    if (!ctrl.jumpHeld && player.vy > 4.5 && player.isHuman) {
      player.vy *= 0.92;
    }

    // Receive pose
    if (ctrl.receivePressed && player.y <= 0.05 && player.action !== 'slide') {
      player.action = 'receive';
      player.actionTimer = 0.24;
    }

    // Integrate player physics
    const prevY = player.y;
    player.vy -= GRAVITY * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.z += player.vz * dt;

    // Court side clamping (don't cross net centerline!)
    if (player.team === 'left') {
      player.x = Math.max(-COURT_HALF_LENGTH - 0.8, Math.min(-0.48, player.x));
    } else {
      player.x = Math.min(COURT_HALF_LENGTH + 0.8, Math.max(0.48, player.x));
    }
    player.z = Math.max(-COURT_HALF_WIDTH + 0.3, Math.min(COURT_HALF_WIDTH - 0.3, player.z));

    // Landing
    if (player.y <= 0) {
      player.y = 0;
      if (prevY > 0.25 && player.vy < -3.0) {
        player.squashX = 1.22;
        player.squashY = 0.78;
      }
      player.vy = 0;
      if (player.actionTimer <= 0) {
        player.action = Math.abs(player.vx) > 0.7 ? 'run' : 'idle';
      }
    } else if (player.actionTimer <= 0) {
      player.action = player.vy > 1.2 ? 'spike_windup' : 'jump';
    }

    // Update spring-physics hair chain
    const anchorX = player.x - player.facing * 0.08;
    const anchorY = player.y + 1.62;
    for (let i = 0; i < player.hairChain.length; i++) {
      const node = player.hairChain[i];
      const targetX = i === 0 ? anchorX : player.hairChain[i - 1].x - player.facing * 0.11;
      const targetY = i === 0 ? anchorY : player.hairChain[i - 1].y - 0.07;
      const k = 42;
      const damp = 0.82;
      node.vx = (node.vx + (targetX - node.x) * k * dt - player.vx * 0.04) * damp;
      node.vy = (node.vy + (targetY - node.y) * k * dt - 1.5 * dt) * damp;
      node.x += node.vx * dt * 12;
      node.y += node.vy * dt * 12;
    }
  }

  // Ball physics during live rally
  if (state.phase === 'live_rally') {
    const ball = state.ball;
    const prevX = ball.x;
    ball.vy -= BALL_GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.rotation += (ball.vx * 0.6 + ball.spin) * dt;

    // Trail emission
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 8 || ball.isFirstImpactShot) {
      const pt: BallTrailPoint = {
        x: ball.x,
        y: ball.y,
        z: ball.z,
        age: 0,
        maxAge: ball.isFirstImpactShot ? 0.42 : 0.22,
        power: ball.isFirstImpactShot ? 1.0 : Math.min(0.75, speed / 34),
        style: ball.isFirstImpactShot ? ball.impactStyle : 'normal',
      };
      ball.trail.push(pt);
      if (ball.trail.length > 26) ball.trail.shift();
    }

    // Net collision check (x crosses 0 between NET_BOTTOM and NET_HEIGHT)
    const crossedNet = (prevX <= 0 && ball.x >= 0) || (prevX >= 0 && ball.x <= 0) || Math.abs(ball.x) < BALL_RADIUS;
    if (crossedNet && ball.y < NET_HEIGHT + BALL_RADIUS * 0.55 && ball.y > NET_BOTTOM) {
      // Bounce off net tape or mesh
      if (ball.y > NET_HEIGHT - 0.16 && Math.abs(ball.vy) < 4.5 && Math.random() < 0.45) {
        // Lucky net-cord roll over!
        ball.vy = 2.5;
        ball.vx *= 0.55;
      } else {
        ball.vx = -ball.vx * 0.32;
        ball.vy *= 0.45;
        ball.x = prevX <= 0 ? -BALL_RADIUS - 0.03 : BALL_RADIUS + 0.03;
      }
      state.netRippleTimer = 0.45;
      state.netRippleY = Math.min(NET_HEIGHT, Math.max(NET_BOTTOM, ball.y));
      callbacks?.onSound?.('net', 0.8);
    }

    // Side ceiling / back wall bounce prevention (just clamp high ceiling)
    if (ball.y > 11.5) {
      ball.y = 11.5;
      ball.vy = -Math.abs(ball.vy) * 0.5;
    }

    // Check player-ball contacts (prioritize human active player slightly)
    const orderedPlayers = [...state.players].sort((a, b) => (a.isHuman === b.isHuman ? 0 : a.isHuman ? -1 : 1));
    for (const p of orderedPlayers) {
      const input = p.isHuman ? getInputForPlayer(p, inputs) : EMPTY_INPUT;
      if (resolveBallPlayerContact(state, p, input, callbacks)) {
        break;
      }
    }

    // Floor hit or far out-of-arena detection
    if (ball.y <= BALL_RADIUS || Math.abs(ball.x) > 13.5) {
      ball.y = BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * 0.45;
      ball.vx *= 0.65;

      if (state.mode === 'lab') {
        addFloorScorch(
          state,
          ball.x,
          ball.z,
          ball.isFirstImpactShot ? '#c084fc' : '#38bdf8'
        );
        addShockwave(state, ball.x, 0.05, ball.z, 1.5, '#fbbf24');
        state.phase = 'point_scored';
        state.phaseTimer = 0.55;
        callbacks?.onSound?.('score', 0.6);
      } else {
        const fault = determineFloorFaultTeam(ball.x, ball.z, ball.lastTouchTeam);
        const scorerName =
          fault.scoringTeam === 'left' ? state.leftTeamName : state.rightTeamName;

        addFloorScorch(
          state,
          ball.x,
          ball.z,
          ball.isFirstImpactShot ? '#e879f9' : '#38bdf8'
        );
        addShockwave(state, ball.x, 0.06, ball.z, 2.0, '#fde047');
        addCallout(
          state,
          fault.reason === 'out_of_bounds' ? 'OUT!' : `${scorerName.toUpperCase()} POINT!`,
          ball.x,
          1.4,
          ball.z,
          fault.scoringTeam === 'left' ? '#38bdf8' : '#fb7185'
        );

        const result = awardRallyPoint(state, fault.scoringTeam);
        if (result.matchWinner) {
          state.phase = 'match_over';
          callbacks?.onSound?.('victory', 1.0);
          callbacks?.onMatchVictory?.(result.matchWinner);
        } else if (result.setWinner) {
          state.phase = 'set_over';
          state.phaseTimer = 1.6;
          callbacks?.onSound?.('whistle', 1.0);
        } else {
          state.phase = 'point_scored';
          state.phaseTimer = 1.05;
          callbacks?.onSound?.('whistle', 0.8);
          callbacks?.onSound?.('score', 0.85);
        }
      }
    }
  }
}

export function switchActiveCharacter(
  state: SimState,
  newCharId: CharacterId,
  humanSlot: 0 | 1 | 2 | 3 | 4 | 5 = 0
) {
  const human = state.players.find((p) => p.humanSlot === humanSlot);
  if (!human) return;
  human.characterId = newCharId;
  human.jerseyNumber = CHARACTERS[newCharId].number;
  if (humanSlot === 0) {
    state.leftTeamName = CHARACTERS[newCharId].teamName;
  } else if (humanSlot === 1) {
    state.rightTeamName = CHARACTERS[newCharId].teamName;
  }
}
