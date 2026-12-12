import test from 'node:test';
import assert from 'node:assert/strict';
import {
  awardRallyPoint,
  checkSetWin,
  computeAiTargetPosition,
  createInitialSimState,
  determineFloorFaultTeam,
  formatContactHeightM,
  velocityToKmh,
} from './rules';
import { launchLabChanceBall, stepSimulation } from './physics';
import { calculateRankedMatchOutcome, getRankTierForRating } from './ranking';

test('velocityToKmh and contact height telemetry format cleanly', () => {
  const kmh = velocityToKmh(30, -14, 0);
  assert.ok(kmh > 150 && kmh < 180, `Expected realistic spike speed, got ${kmh}`);
  assert.equal(formatContactHeightM(3.664), 3.66);
  assert.equal(formatContactHeightM(0.05), 0.2);
});

test('determineFloorFaultTeam awards in-court points and out-of-bounds correctly', () => {
  const inRight = determineFloorFaultTeam(4.5, 0.5, 'left');
  assert.equal(inRight.scoringTeam, 'left');
  assert.equal(inRight.reason, 'in_court');

  const outRight = determineFloorFaultTeam(11.2, 0.2, 'left');
  assert.equal(outRight.scoringTeam, 'right');
  assert.equal(outRight.reason, 'out_of_bounds');
});

test('checkSetWin enforces 2-point deuce lead and cap', () => {
  assert.equal(checkSetWin(10, 9, 11), null);
  assert.equal(checkSetWin(11, 10, 11), null);
  assert.equal(checkSetWin(12, 10, 11), 'left');
  assert.equal(checkSetWin(17, 16, 11), 'left'); // cap at 17
});

test('awardRallyPoint progresses sets and detects match victory', () => {
  const sim = createInitialSimState('quick', 'pro', 'kaelen', 'soren', 5, 2);
  sim.leftScore = 4;
  sim.rightScore = 2;
  const r1 = awardRallyPoint(sim, 'left');
  assert.equal(r1.setWinner, 'left');
  assert.equal(r1.matchWinner, null);
  assert.equal(sim.leftSets, 1);

  sim.leftScore = 4;
  sim.rightScore = 1;
  sim.phase = 'live_rally';
  const r2 = awardRallyPoint(sim, 'left');
  assert.equal(r2.setWinner, 'left');
  assert.equal(r2.matchWinner, 'left');
  assert.equal(sim.phase, 'match_over');
});

test('Free Spike Lab launches Chance Ball and survives idle simulation', () => {
  const sim = createInitialSimState('lab', 'pro', 'mina', 'kaelen', 11, 2);
  launchLabChanceBall(sim);
  assert.equal(sim.ball.isChanceBall, true);
  assert.equal(sim.leftSpecialMeter, 100);

  const empty = {
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    jumpHeld: false,
    spikePressed: false,
    receivePressed: false,
    slidePressed: false,
    firstImpactPressed: false,
  };
  for (let i = 0; i < 60; i++) {
    stepSimulation(sim, 1 / 60, { p1: empty });
  }
  assert.ok(Number.isFinite(sim.ball.x) && Number.isFinite(sim.ball.y));
});

test('AI role policies produce distinct positioning for spiker, setter, and libero', () => {
  const sim = createInitialSimState('quick', 'pro', 'kaelen', 'soren');
  sim.ball.x = -5.0;
  sim.ball.y = 4.0;
  sim.ball.vx = -3.0;
  sim.ball.vy = 2.0;

  const spiker = sim.players.find((p) => p.team === 'left' && p.role === 'spiker')!;
  const setter = sim.players.find((p) => p.team === 'left' && p.role === 'setter')!;
  const libero = sim.players.find((p) => p.team === 'left' && p.role === 'libero')!;

  const sTarget = computeAiTargetPosition(spiker, sim.ball, 0, 'left');
  const setTarget = computeAiTargetPosition(setter, sim.ball, 0, 'left');
  const libTarget = computeAiTargetPosition(libero, sim.ball, 0, 'left');

  assert.notEqual(Math.round(libTarget.targetX * 10), Math.round(setTarget.targetX * 10));
  assert.ok(sTarget.targetX < 0 && setTarget.targetX < 0);
});

test('First Impact input buffer triggers 0.65s cut-in sequence on mid-air contact', () => {
  const sim = createInitialSimState('lab', 'pro', 'soren', 'kaelen');
  const spiker = sim.players.find((p) => p.team === 'left' && p.role === 'spiker')!;
  spiker.x = -2.0;
  spiker.y = 1.6;
  spiker.firstImpactBufferTimer = 0.25;
  sim.leftSpecialMeter = 100;
  sim.ball.x = -1.6;
  sim.ball.y = 2.9;
  sim.ball.vx = 0;
  sim.ball.vy = 0;

  const empty = {
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    jumpHeld: false,
    spikePressed: false,
    receivePressed: false,
    slidePressed: false,
    firstImpactPressed: false,
  };
  stepSimulation(sim, 1 / 60, { p1: empty });
  assert.equal(sim.phase, 'cut_in');
  assert.equal(sim.cutIn.active, true);
  assert.equal(sim.cutIn.characterId, 'soren');
});

test('Out-of-arena ball position resolves fault cleanly without hanging', () => {
  const sim = createInitialSimState('quick', 'pro', 'mina', 'kaelen');
  sim.phase = 'live_rally';
  sim.ball.x = 14.0;
  sim.ball.y = 3.0;
  sim.ball.lastTouchTeam = 'left';

  const empty = {
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    jumpHeld: false,
    spikePressed: false,
    receivePressed: false,
    slidePressed: false,
    firstImpactPressed: false,
  };
  stepSimulation(sim, 1 / 60, { p1: empty });
  assert.equal(sim.phase, 'point_scored');
  assert.equal(sim.rightScore, 1);
});

test('Ranking engine calculates tier progression, performance bonuses, and S-rank loss mitigation', () => {
  const startTier = getRankTierForRating(1000);
  assert.equal(startTier.label, 'Silver II');
  assert.equal(startTier.nextTierLabel, 'Silver I');

  const highImpactWin = calculateRankedMatchOutcome({
    currentRating: 1080,
    opponentAvgRating: 1120,
    won: true,
    myPerf: { spikes: 7, firstImpacts: 2, killBlocks: 3, digs: 5, totalPoints: 15 },
    oppPerf: { spikes: 3, firstImpacts: 1, killBlocks: 1, digs: 3, totalPoints: 10 },
    peakSpikeKmh: 196,
    winStreak: 2,
  });
  assert.equal(highImpactWin.grade, 'S+');
  assert.equal(highImpactWin.promoted, true);
  assert.equal(highImpactWin.newTier.label, 'Silver I');
  assert.ok(highImpactWin.rpDelta >= 40, `Expected strong RP gain, got ${highImpactWin.rpDelta}`);

  const valiantLoss = calculateRankedMatchOutcome({
    currentRating: 1000,
    opponentAvgRating: 1000,
    won: false,
    myPerf: { spikes: 8, firstImpacts: 3, killBlocks: 3, digs: 6, totalPoints: 13 },
    oppPerf: { spikes: 7, firstImpacts: 2, killBlocks: 2, digs: 4, totalPoints: 15 },
    peakSpikeKmh: 192,
    winStreak: 0,
  });
  assert.ok(valiantLoss.grade === 'S' || valiantLoss.grade === 'S+');
  assert.ok(valiantLoss.rpDelta >= -2, `Expected S/S+ loss mitigation >= -2, got ${valiantLoss.rpDelta}`);
});

test('3v3 multiplayer routes human inputs independently across all 6 player slots', () => {
  const sim = createInitialSimState('online', 'pro', 'kaelen', 'soren', 11, 2, 'ranked');
  const leftSetter = sim.players.find((p) => p.team === 'left' && p.role === 'setter')!;
  const rightLibero = sim.players.find((p) => p.team === 'right' && p.role === 'libero')!;
  leftSetter.isHuman = true;
  leftSetter.humanSlot = 2;
  rightLibero.isHuman = true;
  rightLibero.humanSlot = 5;

  const empty = {
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    jumpHeld: false,
    spikePressed: false,
    receivePressed: false,
    slidePressed: false,
    firstImpactPressed: false,
  };
  const startSetterX = leftSetter.x;
  const startLiberoX = rightLibero.x;

  for (let i = 0; i < 15; i++) {
    stepSimulation(sim, 1 / 60, {
      p1: empty,
      slots: {
        2: { ...empty, moveX: 1, jumpPressed: i === 0, jumpHeld: i < 5 },
        5: { ...empty, moveX: -1, slidePressed: i === 0 },
      },
    });
  }

  assert.ok(leftSetter.x > startSetterX + 0.3, 'Slot 2 (Left Setter) should move right independently');
  assert.ok(leftSetter.y > 0.05, 'Slot 2 (Left Setter) should jump independently');
  assert.ok(rightLibero.x < startLiberoX - 0.3, 'Slot 5 (Right Libero) should slide/move left independently');
});

test('Interactive tutorial checklist tracks all 4 player skills cleanly', async () => {
  const {
    advanceTutorialProgress,
    createInitialTutorialProgress,
    getTutorialChecklist,
  } = await import('./tutorial');

  let state = createInitialTutorialProgress();
  assert.equal(getTutorialChecklist(state).completedCount, 0);
  assert.equal(getTutorialChecklist(state).allComplete, false);

  state = advanceTutorialProgress(state, { moved: true });
  state = advanceTutorialProgress(state, { receivedOrSlid: true });
  assert.equal(getTutorialChecklist(state).completedCount, 2);

  // Repeating an already completed step keeps the same object reference
  const sameRef = advanceTutorialProgress(state, { moved: true });
  assert.equal(sameRef, state);

  state = advanceTutorialProgress(state, { spiked: true, firstImpactUsed: true });
  const summary = getTutorialChecklist(state);
  assert.equal(summary.completedCount, 4);
  assert.equal(summary.allComplete, true);
});



