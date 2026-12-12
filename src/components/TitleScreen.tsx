import React from 'react';
import { CHARACTER_ORDER, CHARACTERS } from '../game/characters';
import { CrazyGamesUser } from '../game/cgsdk';
import { getRankTierForRating } from '../game/ranking';
import { Difficulty, GameMode, MatchSettings, RankedProfile } from '../game/types';
import {
  Award,
  BookOpen,
  FileText,
  HelpCircle,
  LogIn,
  Play,
  Settings,
  Target,
  Trophy,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';

export interface CareerStats {
  peakSpikeKmh: number;
  matchesWon: number;
  matchesPlayed: number;
}

interface TitleScreenProps {
  settings: MatchSettings;
  muted: boolean;
  careerStats: CareerStats;
  rankedProfile: RankedProfile;
  cgUser: CrazyGamesUser | null;
  userAccountAvailable: boolean;
  onUpdateSettings: (patch: Partial<MatchSettings>) => void;
  onStartMode: (mode: GameMode) => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  onOpenTerms: () => void;
  onLoginUser: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  settings,
  muted,
  careerStats,
  rankedProfile,
  cgUser,
  userAccountAvailable,
  onUpdateSettings,
  onStartMode,
  onOpenMultiplayer,
  onOpenSettings,
  onOpenTutorial,
  onOpenTerms,
  onLoginUser,
  onToggleMute,
}) => {
  const activeChar = CHARACTERS[settings.selectedCharacter];
  const rankTier = getRankTierForRating(rankedProfile.rating);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 pointer-events-none overflow-y-auto">
      {/* Subtle perimeter scrim preserving live animated 2.5D court visibility */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(9,13,22,0.22) 0%, rgba(7,10,18,0.82) 78%)',
        }}
      />

      {/* Top Bar: GN Studios Credit + Rank Tier Badge + Account / Utility Controls */}
      <div className="relative z-10 flex items-center justify-between gap-2 pointer-events-auto flex-wrap">
        <div className="flex items-center gap-2.5 text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-slate-300 bg-[#0d1424]/90 border border-slate-700/70 rounded-lg px-3 py-1.5">
          <span className="text-amber-400 font-bold">GN Studios</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 font-mono-num" style={{ color: rankTier.color }}>
            <Award className="w-3.5 h-3.5 shrink-0" />
            {rankTier.label} ({rankedProfile.rating} RP)
          </span>
          {careerStats.peakSpikeKmh > 0 && (
            <>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline-flex items-center gap-1 font-mono-num text-sky-300">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                {careerStats.peakSpikeKmh.toFixed(0)} km/h
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {cgUser ? (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#0d1424]/90 border border-slate-700/80 text-xs font-semibold text-white">
              <UserIcon className="w-3.5 h-3.5 text-sky-400" />
              <span className="max-w-[96px] truncate">{cgUser.username}</span>
            </div>
          ) : userAccountAvailable ? (
            <button
              type="button"
              onClick={onLoginUser}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1424]/90 hover:bg-slate-800 border border-slate-700/80 text-xs font-semibold text-sky-300 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          ) : null}

          <button
            type="button"
            onClick={onOpenTutorial}
            aria-label="Open tutorial and controls"
            className="flex items-center gap-1.5 px-3 h-10 rounded-lg bg-[#0d1424]/90 hover:bg-slate-800 border border-sky-500/50 text-xs font-semibold text-sky-300 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Tutorial / Controls</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#0d1424]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#0d1424]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Title & Mode Selector Panel anchored in upper stadium band */}
      <div className="relative z-10 flex flex-col lg:flex-row items-center lg:items-start justify-between gap-4 max-w-6xl w-full mx-auto my-3 pointer-events-auto">
        {/* Left: Bespoke Inline SVG Title Lockup & Mode Selector */}
        <div className="w-full max-w-md flex flex-col gap-5 bg-[#0b1120]/90 border border-slate-700/70 rounded-xl p-5 sm:p-6 shadow-2xl">
          {/* Custom SVG Emblem & Wordmark */}
          <div className="flex items-center gap-3.5">
            <svg viewBox="0 0 56 56" className="w-12 h-12 shrink-0" aria-hidden="true">
              <circle
                cx="28"
                cy="28"
                r="25"
                fill="#111827"
                stroke={activeChar.auraGlow}
                strokeWidth="2.5"
              />
              <path
                d="M11 26 C20 15, 36 15, 45 26"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M13 35 C22 25, 36 27, 44 37"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <polygon
                points="28,9 33,22 44,22 31,31 35,44 25,33 14,35 23,24"
                fill={activeChar.auraGlow}
                opacity="0.88"
              />
            </svg>
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold italic tracking-tight text-white leading-none">
                SKYLINE SPIKE
              </h1>
              <p className="font-display text-base sm:text-lg font-bold tracking-wider text-amber-400 uppercase mt-0.5">
                First Impact
              </p>
            </div>
          </div>

          {/* Primary Play Modes */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={() => onStartMode('quick')}
              className="w-full flex items-center justify-between px-4 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-base transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="flex items-center gap-2.5">
                <Play className="w-5 h-5 fill-current" />
                Quick Match 3v3
              </span>
              <span className="text-xs font-semibold opacity-80">vs AI · {settings.difficulty}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenMultiplayer}
                className="flex items-center justify-center gap-2 px-3.5 py-3 rounded-lg bg-[#162038] hover:bg-[#1e2c4a] border border-slate-600/70 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-sky-400" />
                3v3 Ranked / MP
              </button>
              <button
                type="button"
                onClick={() => onStartMode('lab')}
                className="flex items-center justify-center gap-2 px-3.5 py-3 rounded-lg bg-[#162038] hover:bg-[#1e2c4a] border border-slate-600/70 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Target className="w-4 h-4 text-fuchsia-400" />
                Free Spike Lab
              </button>
            </div>
          </div>

          {/* Quick Match Options: Difficulty & Set Target */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <div className="flex items-center gap-1 bg-[#070b14] p-1 rounded-lg">
              {(['casual', 'pro', 'ace'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdateSettings({ difficulty: d })}
                  className={`px-2.5 py-1 rounded text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    settings.difficulty === d
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-[#070b14] p-1 rounded-lg">
              {[5, 11, 15].map((pts) => (
                <button
                  key={pts}
                  type="button"
                  onClick={() => onUpdateSettings({ pointsPerSet: pts })}
                  className={`px-2.5 py-1 rounded text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    settings.pointsPerSet === pts
                      ? 'bg-slate-200 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {pts} pts
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Ace Character Picker */}
        <div className="w-full max-w-md bg-[#0b1120]/90 border border-slate-700/70 rounded-xl p-4 sm:p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Select Lead Striker
            </span>
            <span className="text-xs text-slate-300 font-medium">
              {activeChar.teamName} · #{activeChar.number}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mb-3">
            {CHARACTER_ORDER.map((cid) => {
              const ch = CHARACTERS[cid];
              const selected = settings.selectedCharacter === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => onUpdateSettings({ selectedCharacter: cid })}
                  className={`flex flex-col items-center p-2.5 rounded-lg border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#16213a] border-amber-400 text-white'
                      : 'bg-[#090e1a] border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  {/* Custom SVG Jersey Crest */}
                  <svg viewBox="0 0 40 40" className="w-9 h-9 mb-1.5" aria-hidden="true">
                    <path
                      d="M8 10 L14 6 L26 6 L32 10 L35 18 L29 20 L28 34 L12 34 L11 20 L5 18 Z"
                      fill={ch.jerseyPrimary}
                      stroke={ch.auraGlow}
                      strokeWidth="1.5"
                    />
                    <path d="M12 16 L28 24 L28 28 L12 20 Z" fill={ch.jerseySecondary} />
                    <text
                      x="20"
                      y="25"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="10"
                      fontWeight="800"
                    >
                      {ch.number}
                    </text>
                  </svg>
                  <span className="font-display font-bold text-base leading-tight">{ch.name}</span>
                  <span className="text-[11px] text-slate-400 truncate max-w-full">{ch.title}</span>
                </button>
              );
            })}
          </div>

          {/* Selected Character Signature Info */}
          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-800 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Zap className="w-4 h-4 shrink-0" style={{ color: activeChar.auraGlow }} />
              <span>{activeChar.tagline}</span>
            </div>
            <span className="font-mono-num text-slate-400 shrink-0">
              PWR {activeChar.powerStat} · JMP {activeChar.jumpStat}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Footer: Control Hint + Tutorial + Terms & Conditions */}
      <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 tracking-wide pointer-events-auto">
        <div className="text-center sm:text-left">
          A/D Move · Space/W Jump · J/Click Spike · S Receive · K Slide · L First Impact · Q Switch · P Pause
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenTutorial}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0d1424]/85 border border-slate-800 text-amber-300 hover:text-white hover:border-amber-500/60 transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            How to Play
          </button>
          <button
            type="button"
            onClick={onOpenTerms}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0d1424]/85 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-sky-400" />
            Terms & Conditions
          </button>
        </div>
      </div>
    </div>
  );
};
