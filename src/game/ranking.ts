import { RankedMatchOutcome, RankedProfile, RankTierInfo, TeamPerformanceMetrics } from './types';

export interface RankTierDef {
  id: string;
  label: string;
  minRp: number;
  color: string;
  badgeBg: string;
}

export const RANK_TIERS: RankTierDef[] = [
  { id: 'bronze_3', label: 'Bronze III', minRp: 0, color: '#d97706', badgeBg: '#451a03' },
  { id: 'bronze_2', label: 'Bronze II', minRp: 300, color: '#d97706', badgeBg: '#451a03' },
  { id: 'bronze_1', label: 'Bronze I', minRp: 550, color: '#f59e0b', badgeBg: '#451a03' },
  { id: 'silver_3', label: 'Silver III', minRp: 800, color: '#cbd5e1', badgeBg: '#1e293b' },
  { id: 'silver_2', label: 'Silver II', minRp: 950, color: '#e2e8f0', badgeBg: '#1e293b' },
  { id: 'silver_1', label: 'Silver I', minRp: 1100, color: '#f8fafc', badgeBg: '#334155' },
  { id: 'gold_3', label: 'Gold III', minRp: 1250, color: '#fbbf24', badgeBg: '#422006' },
  { id: 'gold_2', label: 'Gold II', minRp: 1400, color: '#facc15', badgeBg: '#422006' },
  { id: 'gold_1', label: 'Gold I', minRp: 1550, color: '#fde047', badgeBg: '#713f12' },
  { id: 'platinum_2', label: 'Platinum II', minRp: 1700, color: '#38bdf8', badgeBg: '#0c4a6e' },
  { id: 'platinum_1', label: 'Platinum I', minRp: 1850, color: '#7dd3fc', badgeBg: '#075985' },
  { id: 'diamond', label: 'Diamond', minRp: 2050, color: '#c084fc', badgeBg: '#3b0764' },
  { id: 'apex_ace', label: 'Apex Ace', minRp: 2300, color: '#fb7185', badgeBg: '#4c0519' },
];

export const DEFAULT_RANKED_PROFILE: RankedProfile = {
  rating: 1000,
  peakRating: 1000,
  rankedWins: 0,
  rankedLosses: 0,
  rankedMatches: 0,
  winStreak: 0,
  bestGrade: 'B',
  history: [],
};

export function getRankTierForRating(rating: number): RankTierInfo {
  const safeRating = Math.max(0, Math.round(rating));
  let currentIndex = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (safeRating >= RANK_TIERS[i].minRp) {
      currentIndex = i;
    }
  }
  const tier = RANK_TIERS[currentIndex];
  const nextTier = RANK_TIERS[currentIndex + 1] ?? null;
  const span = nextTier ? nextTier.minRp - tier.minRp : 300;
  const progressPct = nextTier
    ? Math.max(0, Math.min(100, Math.round(((safeRating - tier.minRp) / span) * 100)))
    : 100;

  return {
    id: tier.id,
    label: tier.label,
    minRp: tier.minRp,
    nextTierRp: nextTier ? nextTier.minRp : null,
    nextTierLabel: nextTier ? nextTier.label : null,
    progressPct,
    color: tier.color,
    badgeBg: tier.badgeBg,
  };
}

export function computePerformanceGrade(
  perf: TeamPerformanceMetrics,
  oppPerf: TeamPerformanceMetrics,
  won: boolean,
  peakSpikeKmh: number
): { score: number; grade: 'S+' | 'S' | 'A' | 'B' | 'C' } {
  const pointMargin = perf.totalPoints - oppPerf.totalPoints;
  const rawScore =
    (won ? 40 : 18) +
    Math.min(20, perf.spikes * 2.5) +
    Math.min(18, perf.firstImpacts * 6) +
    Math.min(14, perf.killBlocks * 4.5) +
    Math.min(12, perf.digs * 1.5) +
    (peakSpikeKmh >= 195 ? 10 : peakSpikeKmh >= 165 ? 6 : peakSpikeKmh >= 135 ? 3 : 0) +
    Math.max(-6, Math.min(10, pointMargin));

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const grade: 'S+' | 'S' | 'A' | 'B' | 'C' =
    score >= 90 ? 'S+' : score >= 78 ? 'S' : score >= 62 ? 'A' : score >= 45 ? 'B' : 'C';
  return { score, grade };
}

export function calculateRankedMatchOutcome(params: {
  currentRating: number;
  opponentAvgRating: number;
  won: boolean;
  myPerf: TeamPerformanceMetrics;
  oppPerf: TeamPerformanceMetrics;
  peakSpikeKmh: number;
  winStreak: number;
}): RankedMatchOutcome {
  const {
    currentRating,
    opponentAvgRating,
    won,
    myPerf,
    oppPerf,
    peakSpikeKmh,
    winStreak,
  } = params;

  const { score, grade } = computePerformanceGrade(myPerf, oppPerf, won, peakSpikeKmh);

  // Elo expectation adjustment (-8 to +8 RP)
  const expected = 1 / (1 + Math.pow(10, (opponentAvgRating - currentRating) / 400));
  const matchResultRp = won
    ? Math.round(22 + (1 - expected) * 14)
    : -Math.round(14 + expected * 10);

  // Performance-based RP modifiers reward active mechanics & clutch defense
  const spikePowerRp = Math.min(
    10,
    Math.round(myPerf.spikes * 1.0 + (peakSpikeKmh >= 185 ? 4 : peakSpikeKmh >= 150 ? 2 : 0))
  );
  const defenseBlockRp = Math.min(8, Math.round(myPerf.killBlocks * 2.5 + myPerf.digs * 0.7));
  const impactBonusRp = Math.min(9, myPerf.firstImpacts * 3);
  const streakBonusRp = won && winStreak >= 1 ? Math.min(6, winStreak * 2) : 0;

  let rpDelta = matchResultRp + spikePowerRp + defenseBlockRp + impactBonusRp + streakBonusRp;
  // On a hard-fought S / S+ loss, mitigate loss so strong individual performance never feels punished
  if (!won && (grade === 'S+' || grade === 'S')) {
    rpDelta = Math.max(-2, rpDelta);
  } else if (!won) {
    rpDelta = Math.min(-3, rpDelta);
  } else {
    rpDelta = Math.max(12, rpDelta);
  }

  const oldRating = Math.max(0, Math.round(currentRating));
  const newRating = Math.max(0, oldRating + rpDelta);
  const oldTier = getRankTierForRating(oldRating);
  const newTier = getRankTierForRating(newRating);

  return {
    oldRating,
    newRating,
    rpDelta: newRating - oldRating,
    performanceScore: score,
    grade,
    won,
    oldTier,
    newTier,
    promoted: newTier.minRp > oldTier.minRp,
    demoted: newTier.minRp < oldTier.minRp,
    breakdown: {
      matchResultRp,
      spikePowerRp,
      defenseBlockRp,
      impactBonusRp,
      streakBonusRp,
    },
  };
}
