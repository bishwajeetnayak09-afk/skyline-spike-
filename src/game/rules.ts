import {
  BallEntity,
  CharacterId,
  Difficulty,
  GameMode,
  MultiplayerMatchType,
  PlayerEntity,
  PlayerRole,
  SimState,
  TeamSide,
} from './types';
import { CHARACTERS, OPPONENT_TEAM_NAMES } from './characters';

export const COURT_HALF_LENGTH = 9.0; // -9m to +9m
export const COURT_ATTACK_LINE = 3.0; // 3m attack line
export const COURT_HALF_WIDTH = 4.5; // -4.5m to +4.5m depth
export const NET_HEIGHT = 2.43; // Official men's net height in meters
export const NET_BOTTOM = 1.15;
export const BALL_RADIUS = 0.21;
export const GRAVITY = 21.5; // Tuned arcade volleyball gravity (m/s^2)
export const BALL_GRAVITY = 15.2; // Crisp hang-time for readable anime jumps
export const MAX_BALL_SPEED = 48.0;

export const DIFFICULTY_PARAMS: Record<
  Difficulty,
  {
    reactionDelay: number;
    moveSpeedScale: number;
    spikePowerScale: number;
    blockSkill: number;
    errorMargin: number;
  }
> = {
  casual: {
    reactionDelay: 0.24,
    moveSpeedScale: 0.78,
    spikePowerScale: 0.82,
    blockSkill: 0.35,
    errorMargin: 0.95,
  },
  pro: {
    reactionDelay: 0.13,
    moveSpeedScale: 0.94,
    spikePowerScale: 0.96,
    blockSkill: 0.65,
    errorMargin: 0.45,
  },
  ace: {
    reactionDelay: 0.05,
    moveSpeedScale: 1.08,
    spikePowerScale: 1.08,
    blockSkill: 0.9,
    errorMargin: 0.15,
  },
};

export function velocityToKmh(vx: number, vy: number, vz = 0): number {
  const speedMs = Math.hypot(vx, vy, vz);
  // Scale to authentic arcade volleyball radar telemetry (115 - 228 km/h range)
  const kmh = speedMs * 4.85;
  return Math.round(kmh * 100) / 100;
}

export function formatContactHeightM(y: number): number {
  const clamped = Math.max(0.2, Math.min(4.8, y));
  return Math.round(clamped * 100) / 100;
}

export function isBallInBounds(x: number, z: number): boolean {
  return Math.abs(x) <= COURT_HALF_LENGTH + BALL_RADIUS * 0.5 && Math.abs(z) <= COURT_HALF_WIDTH + 0.6;
}

export function determineFloorFaultTeam(
  ballX: number,
  ballZ: number,
  lastTouchTeam: TeamSide | null
): { scoringTeam: TeamSide; reason: 'in_court' | 'out_of_bounds' } {
  const sideBallLanded: TeamSide = ballX < 0 ? 'left' : 'right';
  const inLength = Math.abs(ballX) <= COURT_HALF_LENGTH + 0.12;
  const inWidth = Math.abs(ballZ) <= COURT_HALF_WIDTH + 0.7;

  if (inLength && inWidth) {
    return {
      scoringTeam: sideBallLanded === 'left' ? 'right' : 'left',
      reason: 'in_court',
    };
  }

  // Ball landed out of bounds: point goes to opponent of whoever touched it last
  if (lastTouchTeam) {
    return {
      scoringTeam: lastTouchTeam === 'left' ? 'right' : 'left',
      reason: 'out_of_bounds',
    };
  }

  return {
    scoringTeam: sideBallLanded === 'left' ? 'right' : 'left',
    reason: 'out_of_bounds',
  };
}

export function checkSetWin(
  leftScore: number,
  rightScore: number,
  pointsPerSet: number
): TeamSide | null {
  if (leftScore >= pointsPerSet && leftScore - rightScore >= 2) {
    return 'left';
  }
  if (rightScore >= pointsPerSet && rightScore - leftScore >= 2) {
    return 'right';
  }
  // Hard cap at pointsPerSet + 6 to keep arcade matches brisk
  if (leftScore >= pointsPerSet + 6 && leftScore > rightScore) {
    return 'left';
  }
  if (rightScore >= pointsPerSet + 6 && rightScore > leftScore) {
    return 'right';
  }
  return null;
}

export function awardRallyPoint(
  state: Pick<
    SimState,
    | 'leftScore'
    | 'rightScore'
    | 'leftSets'
    | 'rightSets'
    | 'pointsPerSet'
    | 'setsToWin'
    | 'servingTeam'
    | 'winner'
    | 'phase'
  > & { telemetry?: SimState['telemetry'] },
  scoringTeam: TeamSide
): { setWinner: TeamSide | null; matchWinner: TeamSide | null } {
  if (scoringTeam === 'left') {
    state.leftScore += 1;
    if (state.telemetry) state.telemetry.leftPerf.totalPoints += 1;
  } else {
    state.rightScore += 1;
    if (state.telemetry) state.telemetry.rightPerf.totalPoints += 1;
  }
  state.servingTeam = scoringTeam;

  const setWinner = checkSetWin(state.leftScore, state.rightScore, state.pointsPerSet);
  if (!setWinner) {
    return { setWinner: null, matchWinner: null };
  }

  if (setWinner === 'left') {
    state.leftSets += 1;
  } else {
    state.rightSets += 1;
  }

  if (state.leftSets >= state.setsToWin) {
    state.winner = 'left';
    state.phase = 'match_over';
    return { setWinner, matchWinner: 'left' };
  }
  if (state.rightSets >= state.setsToWin) {
    state.winner = 'right';
    state.phase = 'match_over';
    return { setWinner, matchWinner: 'right' };
  }

  state.phase = 'set_over';
  return { setWinner, matchWinner: null };
}

export function predictBallLandingX(ball: Pick<BallEntity, 'x' | 'y' | 'vx' | 'vy'>, targetY = 1.0): {
  x: number;
  timeToY: number;
} {
  // Solve y + vy*t - 0.5*BALL_GRAVITY*t^2 = targetY
  const a = 0.5 * BALL_GRAVITY;
  const b = -ball.vy;
  const c = targetY - ball.y;
  const disc = b * b - 4 * a * c;
  if (disc < 0) {
    const tApex = Math.max(0.08, ball.vy / BALL_GRAVITY);
    return { x: ball.x + ball.vx * tApex, timeToY: tApex };
  }
  const t = (-b + Math.sqrt(disc)) / (2 * a);
  const clampedT = Math.max(0.02, Math.min(2.6, t));
  return {
    x: ball.x + ball.vx * clampedT,
    timeToY: clampedT,
  };
}

export function computeAiTargetPosition(
  player: PlayerEntity,
  ball: BallEntity,
  touchesOnSide: number,
  possessionTeam: TeamSide
): { targetX: number; targetZ: number; wantJump: boolean; wantSpike: boolean; wantSlide: boolean } {
  const dir = player.team === 'left' ? 1 : -1;
  const homeZone = {
    spiker: -2.6 * dir,
    setter: -1.3 * dir,
    libero: -6.2 * dir,
  }[player.role];
  const homeZ = {
    spiker: -0.9,
    setter: 0.4,
    libero: 1.3,
  }[player.role];

  const ballOnMySide =
    (player.team === 'left' && ball.x < 0.35) ||
    (player.team === 'right' && ball.x > -0.35);
  const ballHeadingToMe =
    (player.team === 'left' && ball.vx < -0.5) ||
    (player.team === 'right' && ball.vx > 0.5);

  const pred = predictBallLandingX(ball, 1.35);
  const predOnMySide =
    (player.team === 'left' && pred.x < 0.2) ||
    (player.team === 'right' && pred.x > -0.2);

  // Opponent attacking near the net -> spiker/setter moves to block!
  if (!ballOnMySide && !ballHeadingToMe && ball.y > 2.3 && Math.abs(ball.x) < 3.4) {
    if (player.role === 'spiker') {
      return {
        targetX: -0.75 * dir,
        targetZ: ball.z * 0.85,
        wantJump: Math.abs(player.x - -0.75 * dir) < 0.8 && ball.y > 2.7,
        wantSpike: false,
        wantSlide: false,
      };
    }
    return {
      targetX: homeZone,
      targetZ: homeZ,
      wantJump: false,
      wantSpike: false,
      wantSlide: false,
    };
  }

  if (!ballOnMySide && !predOnMySide) {
    return {
      targetX: homeZone,
      targetZ: homeZ,
      wantJump: false,
      wantSpike: false,
      wantSlide: false,
    };
  }

  // Decide which AI role takes the ball based on touch count
  const isMyTurn =
    (touchesOnSide === 0 &&
      ((player.role === 'libero' && Math.abs(pred.x) > 3.6) ||
        (player.role === 'spiker' && Math.abs(pred.x) <= 3.6))) ||
    (touchesOnSide === 1 && player.role === 'setter') ||
    (touchesOnSide >= 2 && player.role === 'spiker');

  // Fallback if setter or libero is far away
  const clampedPredX =
    player.team === 'left'
      ? Math.max(-8.7, Math.min(-0.45, pred.x))
      : Math.min(8.7, Math.max(0.45, pred.x));

  if (!isMyTurn && !(Math.abs(player.x - clampedPredX) < 1.6 && ball.y < 1.8)) {
    // Spiker prepares approach if setter is about to set
    if (touchesOnSide === 1 && player.role === 'spiker') {
      return {
        targetX: -2.4 * dir,
        targetZ: 0,
        wantJump: false,
        wantSpike: false,
        wantSlide: false,
      };
    }
    return {
      targetX: homeZone,
      targetZ: homeZ,
      wantJump: false,
      wantSpike: false,
      wantSlide: false,
    };
  }

  const distToPred = Math.abs(player.x - clampedPredX);
  const wantSlide =
    touchesOnSide === 0 &&
    ball.y < 1.35 &&
    ball.vy < -1.5 &&
    distToPred > 1.3 &&
    distToPred < 3.6 &&
    player.y <= 0.05;

  const canSpikeBall =
    (touchesOnSide >= 2 || ball.isChanceBall) &&
    player.role === 'spiker' &&
    Math.abs(clampedPredX) < 4.5 &&
    ball.y > 2.15 &&
    distToPred < 1.5;

  const wantJump =
    canSpikeBall &&
    player.y <= 0.05 &&
    (ball.vy > -4.5 || ball.y > 2.6) &&
    pred.timeToY < 0.75;

  const wantSpike =
    player.y > 1.1 &&
    Math.hypot(player.x - ball.x, player.y + 1.45 - ball.y) < 1.35;

  return {
    targetX: clampedPredX,
    targetZ: Math.max(-3.8, Math.min(3.8, ball.z)),
    wantJump,
    wantSpike,
    wantSlide,
  };
}

export function createPlayer(
  id: string,
  team: TeamSide,
  role: PlayerRole,
  characterId: CharacterId,
  jerseyNumber: number,
  isHuman: boolean,
  humanSlot: 0 | 1 | 2 | 3 | 4 | 5 | null
): PlayerEntity {
  const dir = team === 'left' ? 1 : -1;
  const x = {
    spiker: -2.8 * dir,
    setter: -1.4 * dir,
    libero: -6.0 * dir,
  }[role];
  const z = {
    spiker: -0.9,
    setter: 0.5,
    libero: 1.4,
  }[role];

  const hairChain = Array.from({ length: 4 }, (_, i) => ({
    x: x - dir * i * 0.1,
    y: 1.65 - i * 0.08,
    vx: 0,
    vy: 0,
  }));

  return {
    id,
    team,
    role,
    characterId,
    jerseyNumber,
    isHuman,
    humanSlot,
    x,
    y: 0,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: team === 'left' ? 1 : -1,
    action: 'idle',
    actionTimer: 0,
    animTime: Math.random() * 4,
    squashX: 1,
    squashY: 1,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    spikeBufferTimer: 0,
    firstImpactBufferTimer: 0,
    slideCooldown: 0,
    hitFlashTimer: 0,
    isFirstImpactActive: false,
    hairChain,
    aiDecisionTimer: 0,
    aiTargetX: x,
    aiTargetZ: z,
  };
}

export function createInitialSimState(
  mode: GameMode,
  difficulty: Difficulty,
  leftCharId: CharacterId,
  rightCharId: CharacterId,
  pointsPerSet = 11,
  setsToWin = 2,
  matchType: MultiplayerMatchType = 'casual'
): SimState {
  const leftChar = CHARACTERS[leftCharId];
  const rightChar = CHARACTERS[rightCharId];
  const opponentTeamName =
    mode === 'lab'
      ? 'Training Drones'
      : mode === 'local_2p' || mode === 'online'
      ? rightChar.teamName
      : OPPONENT_TEAM_NAMES[rightCharId];

  const players: PlayerEntity[] = [];

  if (mode === 'lab') {
    // Free Spike / Lab Mode: player spiker + auto-setter on left, target defenders on right
    players.push(createPlayer('p1-spiker', 'left', 'spiker', leftCharId, leftChar.number, true, 0));
    players.push(createPlayer('p1-setter', 'left', 'setter', 'mina', 9, false, null));
    players.push(createPlayer('p2-libero', 'right', 'libero', rightCharId, 12, false, null));
  } else {
    // 3v3 full court (6 slots: 0,2,4 on Left; 1,3,5 on Right)
    players.push(createPlayer('p1-spiker', 'left', 'spiker', leftCharId, leftChar.number, true, 0));
    players.push(createPlayer('p1-setter', 'left', 'setter', 'mina', 9, false, null));
    players.push(createPlayer('p1-libero', 'left', 'libero', 'soren', 12, false, null));

    const p2Human = mode === 'local_2p' || mode === 'online';
    players.push(
      createPlayer(
        'p2-spiker',
        'right',
        'spiker',
        rightCharId,
        rightChar.number,
        p2Human,
        p2Human ? 1 : null
      )
    );
    players.push(createPlayer('p2-setter', 'right', 'setter', 'kaelen', 5, false, null));
    players.push(createPlayer('p2-libero', 'right', 'libero', 'mina', 14, false, null));
  }

  return {
    mode,
    matchType,
    difficulty,
    phase: mode === 'lab' ? 'live_rally' : 'pre_serve',
    phaseTimer: mode === 'lab' ? 0 : 0.75,
    servingTeam: 'left',
    touchesOnSide: 0,
    currentPossessionTeam: 'left',
    leftScore: 0,
    rightScore: 0,
    leftSets: 0,
    rightSets: 0,
    pointsPerSet,
    setsToWin,
    winner: null,
    leftTeamName: leftChar.teamName,
    rightTeamName: opponentTeamName,
    players,
    ball: {
      x: mode === 'lab' ? -2.1 : -7.6,
      y: mode === 'lab' ? 3.8 : 2.1,
      z: 0,
      vx: mode === 'lab' ? 0.1 : 0,
      vy: mode === 'lab' ? 2.6 : 0,
      vz: 0,
      spin: 0,
      rotation: 0,
      lastTouchTeam: 'left',
      lastTouchPlayerId: null,
      lastTouchRole: null,
      isChanceBall: mode === 'lab',
      isFirstImpactShot: false,
      impactStyle: 'normal',
      trail: [],
    },
    leftSpecialMeter: mode === 'lab' ? 100 : 45,
    rightSpecialMeter: 35,
    hitstopTimer: 0,
    spotlightAlpha: 0,
    netRippleTimer: 0,
    netRippleY: 2.2,
    cameraShake: 0,
    cameraZoom: 1,
    cameraFocusX: 0,
    cameraFocusY: 2.0,
    cutIn: {
      active: false,
      characterId: leftCharId,
      team: 'left',
      timer: 0,
      duration: 0.65,
      playerId: 'p1-spiker',
      ballX: 0,
      ballY: 3.4,
      ballZ: 0,
    },
    telemetry: {
      lastSpikeSpeedKmh: 0,
      lastContactHeightM: 0,
      peakSpikeSpeedKmh: 0,
      lastScorerName: '',
      lastScorerTeam: null,
      rallyTouchCount: 0,
      leftPerf: {
        spikes: 0,
        firstImpacts: 0,
        killBlocks: 0,
        digs: 0,
        totalPoints: 0,
      },
      rightPerf: {
        spikes: 0,
        firstImpacts: 0,
        killBlocks: 0,
        digs: 0,
        totalPoints: 0,
      },
    },
    floorScorches: [],
    shockwaves: [],
    callouts: [],
    labAutoTossTimer: 0.4,
    labTossCount: 0,
    matchElapsedSec: 0,
    tickCount: 0,
  };
}
