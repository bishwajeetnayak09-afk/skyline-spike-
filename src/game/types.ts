export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'quick' | 'local_2p' | 'online' | 'lab';

export type Difficulty = 'casual' | 'pro' | 'ace';

export type CharacterId = 'kaelen' | 'soren' | 'mina';

export type TeamSide = 'left' | 'right';

export type PlayerRole = 'spiker' | 'setter' | 'libero';

export type PlayerActionState =
  | 'idle'
  | 'run'
  | 'crouch'
  | 'jump'
  | 'spike_windup'
  | 'spike_swing'
  | 'receive'
  | 'slide'
  | 'block'
  | 'serve_toss';

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  title: string;
  teamName: string;
  number: number;
  jerseyPrimary: string;
  jerseySecondary: string;
  jerseyTrim: string;
  skinTone: string;
  hairColor: string;
  hairHighlight: string;
  eyeColor: string;
  auraColor: string;
  auraGlow: string;
  trailPrimary: string;
  trailSecondary: string;
  cutInStyle: 'volt_slash' | 'solar_beam' | 'tide_dolphin';
  hairStyle: 'spiky_swept' | 'windswept_short' | 'long_ribbon';
  accessory: 'headband' | 'visor_band' | 'hairpin_ribbon';
  powerStat: number;
  jumpStat: number;
  speedStat: number;
  tagline: string;
}

export interface PlayerInput {
  moveX: number; // -1 to 1
  moveZ: number; // -1 to 1
  jumpPressed: boolean;
  jumpHeld: boolean;
  spikePressed: boolean;
  receivePressed: boolean;
  slidePressed: boolean;
  firstImpactPressed: boolean;
}

export interface HairNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface PlayerEntity {
  id: string;
  team: TeamSide;
  role: PlayerRole;
  characterId: CharacterId;
  jerseyNumber: number;
  isHuman: boolean;
  humanSlot: 0 | 1 | 2 | 3 | 4 | 5 | null; // 0,2,4 = Left team; 1,3,5 = Right team
  x: number; // meters (-9 to +9)
  y: number; // height in meters (0 = floor)
  z: number; // depth in meters (-4.2 to +4.2)
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;
  action: PlayerActionState;
  actionTimer: number;
  animTime: number;
  squashX: number;
  squashY: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  spikeBufferTimer: number;
  firstImpactBufferTimer: number;
  slideCooldown: number;
  hitFlashTimer: number;
  isFirstImpactActive: boolean;
  hairChain: HairNode[];
  aiDecisionTimer: number;
  aiTargetX: number;
  aiTargetZ: number;
}

export interface BallTrailPoint {
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  power: number;
  style: 'normal' | 'volt_slash' | 'solar_beam' | 'tide_dolphin';
}

export interface BallEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  rotation: number;
  lastTouchTeam: TeamSide | null;
  lastTouchPlayerId: string | null;
  lastTouchRole: PlayerRole | null;
  isChanceBall: boolean;
  isFirstImpactShot: boolean;
  impactStyle: 'normal' | 'volt_slash' | 'solar_beam' | 'tide_dolphin';
  trail: BallTrailPoint[];
}

export interface FloorScorch {
  x: number;
  z: number;
  radius: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  z: number;
  radius: number;
  maxRadius: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  color: string;
}

export type RallyPhase =
  | 'pre_serve'
  | 'live_rally'
  | 'point_scored'
  | 'cut_in'
  | 'set_over'
  | 'match_over';

export interface TeamPerformanceMetrics {
  spikes: number;
  firstImpacts: number;
  killBlocks: number;
  digs: number;
  totalPoints: number;
}

export interface TelemetryData {
  lastSpikeSpeedKmh: number;
  lastContactHeightM: number;
  peakSpikeSpeedKmh: number;
  lastScorerName: string;
  lastScorerTeam: TeamSide | null;
  rallyTouchCount: number;
  leftPerf: TeamPerformanceMetrics;
  rightPerf: TeamPerformanceMetrics;
}

export interface CutInState {
  active: boolean;
  characterId: CharacterId;
  team: TeamSide;
  timer: number;
  duration: number;
  playerId: string;
  ballX: number;
  ballY: number;
  ballZ: number;
}

export type MultiplayerMatchType = 'casual' | 'ranked';

export interface MatchSettings {
  mode: GameMode;
  matchType: MultiplayerMatchType;
  difficulty: Difficulty;
  pointsPerSet: number;
  setsToWin: number;
  selectedCharacter: CharacterId;
  p2Character: CharacterId;
  bonusAuraUnlocked: boolean;
}

export interface SimState {
  mode: GameMode;
  matchType: MultiplayerMatchType;
  difficulty: Difficulty;
  phase: RallyPhase;
  phaseTimer: number;
  servingTeam: TeamSide;
  touchesOnSide: number;
  currentPossessionTeam: TeamSide;
  leftScore: number;
  rightScore: number;
  leftSets: number;
  rightSets: number;
  pointsPerSet: number;
  setsToWin: number;
  winner: TeamSide | null;
  leftTeamName: string;
  rightTeamName: string;
  players: PlayerEntity[];
  ball: BallEntity;
  leftSpecialMeter: number; // 0 to 100
  rightSpecialMeter: number; // 0 to 100
  hitstopTimer: number;
  spotlightAlpha: number; // 0 to 1 stadium blackout
  netRippleTimer: number;
  netRippleY: number;
  cameraShake: number;
  cameraZoom: number;
  cameraFocusX: number;
  cameraFocusY: number;
  cutIn: CutInState;
  telemetry: TelemetryData;
  floorScorches: FloorScorch[];
  shockwaves: ShockwaveRing[];
  callouts: FloatingCallout[];
  labAutoTossTimer: number;
  labTossCount: number;
  matchElapsedSec: number;
  tickCount: number;
}

export interface HUDStateSnapshot {
  screen: GameScreenState;
  mode: GameMode;
  matchType: MultiplayerMatchType;
  difficulty: Difficulty;
  phase: RallyPhase;
  leftScore: number;
  rightScore: number;
  leftSets: number;
  rightSets: number;
  pointsPerSet: number;
  setsToWin: number;
  leftTeamName: string;
  rightTeamName: string;
  leftSpecialMeter: number;
  rightSpecialMeter: number;
  activeCharacterId: CharacterId;
  p2CharacterId: CharacterId;
  spikeSpeedKmh: number;
  contactHeightM: number;
  peakSpikeSpeedKmh: number;
  isChanceBall: boolean;
  lastCallout: string;
  servingTeam: TeamSide;
  winner: TeamSide | null;
  canFirstImpact: boolean;
  hasReplayBuffer: boolean;
  isSlowMoReplay: boolean;
  fps: number;
  roomCode: string | null;
  onlineRole: 'host' | 'guest' | null;
  onlineSlot: number | null;
  onlineHumanCount: number;
  onlinePeerConnected: boolean;
  leftPerf: TeamPerformanceMetrics;
  rightPerf: TeamPerformanceMetrics;
}

export interface UserPreferences {
  muted: boolean;
  volume: number;
  cameraShakeEnabled: boolean;
  showTouchControls: 'auto' | 'always' | 'off';
  showFps: boolean;
}

export interface RoomRosterMember {
  slot: number; // 0..5
  peerId: string;
  name: string;
  charId: CharacterId;
  rankLabel: string;
  rating: number;
  isHost: boolean;
}

export interface RankTierInfo {
  id: string;
  label: string;
  minRp: number;
  nextTierRp: number | null;
  nextTierLabel: string | null;
  progressPct: number;
  color: string;
  badgeBg: string;
}

export interface RankedHistoryEntry {
  won: boolean;
  rpDelta: number;
  grade: 'S+' | 'S' | 'A' | 'B' | 'C';
  peakSpikeKmh: number;
  timestamp: number;
}

export interface RankedProfile {
  rating: number;
  peakRating: number;
  rankedWins: number;
  rankedLosses: number;
  rankedMatches: number;
  winStreak: number;
  bestGrade: 'S+' | 'S' | 'A' | 'B' | 'C';
  history: RankedHistoryEntry[];
}

export interface RankedMatchOutcome {
  oldRating: number;
  newRating: number;
  rpDelta: number;
  performanceScore: number;
  grade: 'S+' | 'S' | 'A' | 'B' | 'C';
  won: boolean;
  oldTier: RankTierInfo;
  newTier: RankTierInfo;
  promoted: boolean;
  demoted: boolean;
  breakdown: {
    matchResultRp: number;
    spikePowerRp: number;
    defenseBlockRp: number;
    impactBonusRp: number;
    streakBonusRp: number;
  };
}
