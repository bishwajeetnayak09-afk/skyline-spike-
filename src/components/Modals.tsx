import React, { useEffect, useState } from 'react';
import { CHARACTER_ORDER, CHARACTERS } from '../game/characters';
import { CGSDK } from '../game/cgsdk';
import { getRankTierForRating } from '../game/ranking';
import {
  CharacterId,
  HUDStateSnapshot,
  MatchSettings,
  MultiplayerMatchType,
  RankedMatchOutcome,
  RankedProfile,
  RoomRosterMember,
  UserPreferences,
} from '../game/types';
import {
  Award,
  Check,
  Copy,
  FileText,
  Gift,
  Home,
  Link2,
  Play,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wifi,
  X,
} from 'lucide-react';

interface PauseModalProps {
  isTimeout: boolean;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  isTimeout,
  onResume,
  onRestart,
  onReturnTitle,
  onOpenSettings,
  onOpenTutorial,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70">
    <div className="w-full max-w-sm bg-[#0c1324] border border-slate-700 rounded-xl p-6 shadow-2xl">
      <h2 className="font-display text-3xl font-extrabold text-white tracking-tight">
        {isTimeout ? 'Tactical Timeout' : 'Match Paused'}
      </h2>
      <p className="text-sm text-slate-400 mt-1">
        {isTimeout ? 'Catch your breath and review court strategy.' : 'Simulation paused.'}
      </p>

      <div className="flex flex-col gap-2.5 mt-5">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
        >
          Resume Match
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="w-full py-2.5 rounded-lg bg-[#162038] hover:bg-[#1e2c4a] border border-slate-700 text-white font-semibold text-sm transition-colors cursor-pointer"
        >
          Restart Match
        </button>
        <button
          type="button"
          onClick={onOpenTutorial}
          className="w-full py-2.5 rounded-lg bg-[#162038] hover:bg-[#1e2c4a] border border-sky-500/40 text-sky-300 font-semibold text-sm transition-colors cursor-pointer"
        >
          Controls &amp; Tutorial
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full py-2.5 rounded-lg bg-[#162038] hover:bg-[#1e2c4a] border border-slate-700 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
        >
          Settings
        </button>
        <button
          type="button"
          onClick={onReturnTitle}
          className="w-full py-2.5 rounded-lg bg-transparent hover:bg-slate-800/70 text-slate-300 font-semibold text-sm transition-colors cursor-pointer"
        >
          Return to Title
        </button>
      </div>
    </div>
  </div>
);

interface GameOverModalProps {
  hud: HUDStateSnapshot;
  rankedOutcome: RankedMatchOutcome | null;
  onPlayAgain: () => void;
  onRewardedAura: () => void;
  onReturnTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  rankedOutcome,
  onPlayAgain,
  onRewardedAura,
  onReturnTitle,
}) => {
  const isRightSide =
    hud.mode === 'online' && typeof hud.onlineSlot === 'number' && hud.onlineSlot % 2 === 1;
  const playerWon = isRightSide ? hud.winner === 'right' : hud.winner === 'left';
  const showPortalBanner = CGSDK.getEnvironment() === 'crazygames';

  useEffect(() => {
    if (showPortalBanner) {
      CGSDK.requestResponsiveBanner('cg-gameover-banner');
    }
    return () => {
      CGSDK.clearAllBanners();
    };
  }, [showPortalBanner]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 overflow-y-auto">
      <div className="w-full max-w-md bg-[#0c1324] border border-slate-700 rounded-xl p-6 shadow-2xl my-auto">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
            {hud.mode === 'online' && hud.matchType === 'ranked'
              ? playerWon
                ? 'Ranked Victory'
                : 'Ranked Match Complete'
              : playerWon
              ? 'Match Victory'
              : 'Match Complete'}
          </span>
          {rankedOutcome && (
            <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 font-mono-num text-xs font-bold text-sky-300">
              Grade {rankedOutcome.grade} · {rankedOutcome.performanceScore}/100
            </span>
          )}
        </div>
        <h2 className="font-display text-4xl font-extrabold text-white mt-1">
          {hud.winner === 'left'
            ? `${hud.leftTeamName} Wins!`
            : `${hud.rightTeamName} Takes the Set`}
        </h2>

        <div className="grid grid-cols-3 gap-2.5 mt-4">
          <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3 text-center">
            <div className="text-[11px] text-slate-400">Sets</div>
            <div className="font-mono-num text-lg font-bold text-white mt-0.5">
              {hud.leftSets} - {hud.rightSets}
            </div>
          </div>
          <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3 text-center">
            <div className="text-[11px] text-slate-400">Final Score</div>
            <div className="font-mono-num text-lg font-bold text-sky-400 mt-0.5">
              {hud.leftScore} - {hud.rightScore}
            </div>
          </div>
          <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3 text-center">
            <div className="text-[11px] text-slate-400">Peak Spike</div>
            <div className="font-mono-num text-base font-bold text-amber-400 mt-0.5">
              {hud.peakSpikeSpeedKmh.toFixed(0)} km/h
            </div>
          </div>
        </div>

        {/* Performance-Based Ranked Breakdown */}
        {rankedOutcome && (
          <div className="mt-4 bg-[#080d18] border border-slate-800 rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4" style={{ color: rankedOutcome.newTier.color }} />
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span style={{ color: rankedOutcome.newTier.color }}>
                      {rankedOutcome.newTier.label}
                    </span>
                    {rankedOutcome.promoted && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold uppercase">
                        Promoted
                      </span>
                    )}
                    {rankedOutcome.demoted && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold uppercase">
                        Demoted
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-400">
                    {rankedOutcome.oldRating} → {rankedOutcome.newRating} RP
                  </div>
                </div>
              </div>
              <div
                className={`font-mono-num text-base font-extrabold ${
                  rankedOutcome.rpDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {rankedOutcome.rpDelta >= 0 ? `+${rankedOutcome.rpDelta}` : rankedOutcome.rpDelta} RP
              </div>
            </div>

            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${rankedOutcome.newTier.progressPct}%`,
                  backgroundColor: rankedOutcome.newTier.color,
                }}
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-[10px] text-center pt-1">
              <div className="bg-[#0c1324] rounded px-1.5 py-1">
                <div className="text-slate-400">Result</div>
                <div className="font-mono-num font-bold text-white">
                  {rankedOutcome.breakdown.matchResultRp >= 0
                    ? `+${rankedOutcome.breakdown.matchResultRp}`
                    : rankedOutcome.breakdown.matchResultRp}
                </div>
              </div>
              <div className="bg-[#0c1324] rounded px-1.5 py-1">
                <div className="text-slate-400">Spikes</div>
                <div className="font-mono-num font-bold text-amber-300">
                  +{rankedOutcome.breakdown.spikePowerRp}
                </div>
              </div>
              <div className="bg-[#0c1324] rounded px-1.5 py-1">
                <div className="text-slate-400">Defense</div>
                <div className="font-mono-num font-bold text-sky-300">
                  +{rankedOutcome.breakdown.defenseBlockRp}
                </div>
              </div>
              <div className="bg-[#0c1324] rounded px-1.5 py-1">
                <div className="text-slate-400">Impact</div>
                <div className="font-mono-num font-bold text-fuchsia-300">
                  +{rankedOutcome.breakdown.impactBonusRp + rankedOutcome.breakdown.streakBonusRp}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5 mt-5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>

          <button
            type="button"
            onClick={onRewardedAura}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-fuchsia-600/90 hover:bg-fuchsia-500 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            Watch Ad: Start Next Match with 100% Aura
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#162038] hover:bg-[#1e2c4a] border border-slate-700 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Title Screen
          </button>
        </div>

        {showPortalBanner && (
          <div
            id="cg-gameover-banner"
            className="mt-4 w-full min-h-[50px] flex items-center justify-center"
          />
        )}
      </div>
    </div>
  );
};

interface SettingsModalProps {
  preferences: UserPreferences;
  onUpdate: (patch: Partial<UserPreferences>) => void;
  onOpenTerms: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  preferences,
  onUpdate,
  onOpenTerms,
  onClose,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75">
    <div className="w-full max-w-md bg-[#0c1324] border border-slate-700 rounded-xl p-6 shadow-2xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-2xl font-extrabold text-white">Settings</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-col gap-4 text-sm">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="vol-slider" className="text-slate-200 font-medium">
              Master Volume
            </label>
            <span className="font-mono-num text-xs text-slate-400">
              {Math.round(preferences.volume * 100)}%
            </span>
          </div>
          <input
            id="vol-slider"
            type="range"
            min={0}
            max={100}
            value={Math.round(preferences.volume * 100)}
            onChange={(e) => onUpdate({ volume: Number(e.target.value) / 100 })}
            className="w-full accent-amber-500"
          />
        </div>

        <label className="flex items-center justify-between py-2 border-t border-slate-800 cursor-pointer">
          <span className="text-slate-200 font-medium">Camera Impact Shake</span>
          <input
            type="checkbox"
            checked={preferences.cameraShakeEnabled}
            onChange={(e) => onUpdate({ cameraShakeEnabled: e.target.checked })}
            className="w-4 h-4 accent-amber-500"
          />
        </label>

        <label className="flex items-center justify-between py-2 border-t border-slate-800 cursor-pointer">
          <span className="text-slate-200 font-medium">Show FPS Counter</span>
          <input
            type="checkbox"
            checked={preferences.showFps}
            onChange={(e) => onUpdate({ showFps: e.target.checked })}
            className="w-4 h-4 accent-amber-500"
          />
        </label>

        <div className="pt-2 border-t border-slate-800">
          <div className="text-slate-200 font-medium mb-2">Touch Controls</div>
          <div className="grid grid-cols-3 gap-1.5 bg-[#080d18] p-1 rounded-lg">
            {(['auto', 'always', 'off'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onUpdate({ showTouchControls: opt })}
                className={`py-1.5 rounded text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  preferences.showTouchControls === opt
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenTerms}
          className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#080d18] border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-600 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-sky-400" />
            GN Studios Terms & Conditions
          </span>
          <span className="text-slate-500">View</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full mt-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
      >
        Done
      </button>
    </div>
  </div>
);

interface CharacterSwitchModalProps {
  currentId: CharacterId;
  onSelect: (id: CharacterId) => void;
  onClose: () => void;
}

export const CharacterSwitchModal: React.FC<CharacterSwitchModalProps> = ({
  currentId,
  onSelect,
  onClose,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
    <div className="w-full max-w-md bg-[#0c1324] border border-slate-700 rounded-xl p-5 shadow-2xl">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-display text-2xl font-extrabold text-white">Switch Active Striker</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close character switcher"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-col gap-2.5">
        {CHARACTER_ORDER.map((cid) => {
          const ch = CHARACTERS[cid];
          const active = cid === currentId;
          return (
            <button
              key={cid}
              type="button"
              onClick={() => {
                onSelect(cid);
                onClose();
              }}
              className={`flex items-center justify-between p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#172542] border-amber-400 text-white'
                  : 'bg-[#080d18] border-slate-800 text-slate-200 hover:border-slate-600'
              }`}
            >
              <div>
                <div className="font-display text-lg font-bold flex items-center gap-2">
                  <span>{ch.name}</span>
                  <span className="text-xs font-normal text-amber-400">{ch.title}</span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{ch.tagline}</div>
              </div>
              <span
                className="font-mono-num text-xs font-bold px-2 py-1 rounded"
                style={{ backgroundColor: `${ch.auraColor}33`, color: ch.auraGlow }}
              >
                #{ch.number}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);

interface MultiplayerModalProps {
  settings: MatchSettings;
  rankedProfile: RankedProfile;
  roomCode: string | null;
  role: 'host' | 'guest' | null;
  mySlot: number;
  roster: RoomRosterMember[];
  onlineMatchType: MultiplayerMatchType;
  peerConnected: boolean;
  errorMsg: string | null;
  onUpdateSettings: (patch: Partial<MatchSettings>) => void;
  onStartLocal2P: () => void;
  onCreateOnlineRoom: (matchType: MultiplayerMatchType) => void;
  onJoinOnlineRoom: (code: string) => void;
  onSelectSlot: (slot: number) => void;
  onSetOnlineMatchType: (mt: MultiplayerMatchType) => void;
  onStartOnlineMatch: () => void;
  onClose: () => void;
}

const SLOT_DESCRIPTIONS: Array<{ slot: number; team: 'left' | 'right'; roleLabel: string }> = [
  { slot: 0, team: 'left', roleLabel: 'Left Spiker' },
  { slot: 2, team: 'left', roleLabel: 'Left Setter' },
  { slot: 4, team: 'left', roleLabel: 'Left Libero' },
  { slot: 1, team: 'right', roleLabel: 'Right Spiker' },
  { slot: 3, team: 'right', roleLabel: 'Right Setter' },
  { slot: 5, team: 'right', roleLabel: 'Right Libero' },
];

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  settings,
  rankedProfile,
  roomCode,
  role,
  mySlot,
  roster,
  onlineMatchType,
  errorMsg,
  onUpdateSettings,
  onStartLocal2P,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onSelectSlot,
  onSetOnlineMatchType,
  onStartOnlineMatch,
  onClose,
}) => {
  const [tab, setTab] = useState<'online' | 'local'>(roomCode ? 'online' : 'online');
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (roomCode) setTab('online');
  }, [roomCode]);

  const rankTier = getRankTierForRating(rankedProfile.rating);
  const rosterBySlot = new Map(roster.map((m) => [m.slot, m]));

  const copyCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied('code');
    setTimeout(() => setCopied(null), 1800);
  };

  const copyInviteLink = () => {
    if (!roomCode) return;
    const url = CGSDK.createInviteLink(roomCode);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied('link');
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#0c1324] border border-slate-700 rounded-xl p-5 sm:p-6 shadow-2xl my-auto">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white leading-none">
              3v3 Multiplayer Arena
            </h2>
            <p className="text-[11px] text-slate-400 mt-1">
              Up to 6 players together · Performance Ranked & Casual
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close multiplayer dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Player Rank Card */}
        <div className="flex items-center justify-between gap-3 bg-[#080d18] border border-slate-800 rounded-lg px-3.5 py-2.5 mb-4">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 shrink-0" style={{ color: rankTier.color }} />
            <div>
              <div className="text-xs font-bold" style={{ color: rankTier.color }}>
                {rankTier.label} · {rankedProfile.rating} RP
              </div>
              <div className="text-[11px] text-slate-400 font-mono-num">
                {rankedProfile.rankedWins}W - {rankedProfile.rankedLosses}L · Best Grade{' '}
                {rankedProfile.bestGrade}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
            <TrendingUp className="w-3.5 h-3.5" />
            Peak {rankedProfile.peakRating}
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#080d18] p-1 rounded-lg mb-4">
          <button
            type="button"
            onClick={() => setTab('online')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'online' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Wifi className="w-4 h-4" />
            Online 3v3 (6 Players)
          </button>
          <button
            type="button"
            onClick={() => setTab('local')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'local' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            Local 2P Versus
          </button>
        </div>

        {tab === 'local' ? (
          <div className="flex flex-col gap-4">
            <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 text-xs text-slate-300 space-y-1.5">
              <div className="font-semibold text-white">Same-Screen Dual Input (3v3 Teams)</div>
              <div>
                <span className="text-sky-400 font-semibold">Player 1 (Left):</span> A/D Move · W/Space Jump · J Spike · K Slide · L First Impact
              </div>
              <div>
                <span className="text-rose-400 font-semibold">Player 2 (Right):</span> Arrow Left/Right Move · ArrowUp Jump · Enter/. Spike · / Slide · RightShift Impact
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                Player 2 Character
              </label>
              <div className="grid grid-cols-3 gap-2">
                {CHARACTER_ORDER.map((cid) => (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onUpdateSettings({ p2Character: cid })}
                    className={`py-2 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                      settings.p2Character === cid
                        ? 'bg-[#172542] border-rose-400 text-white'
                        : 'bg-[#080d18] border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {CHARACTERS[cid].name}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onStartLocal2P}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Local 2P Match
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {!roomCode ? (
              <>
                <div className="flex items-center justify-between gap-2 bg-[#080d18] border border-slate-800 rounded-lg p-2">
                  <span className="text-xs font-semibold text-slate-300 pl-1.5">Match Format</span>
                  <div className="grid grid-cols-2 gap-1">
                    {(['ranked', 'casual'] as MultiplayerMatchType[]).map((mt) => (
                      <button
                        key={mt}
                        type="button"
                        onClick={() => onUpdateSettings({ matchType: mt })}
                        className={`px-3 py-1 rounded text-xs font-bold capitalize cursor-pointer ${
                          settings.matchType === mt
                            ? mt === 'ranked'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-sky-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {mt}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onCreateOnlineRoom(settings.matchType)}
                  className="w-full py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  Create 3v3 {settings.matchType === 'ranked' ? 'Ranked' : 'Casual'} Room
                </button>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                    placeholder="Enter 5-char room code"
                    maxLength={6}
                    aria-label="Room code"
                    className="flex-1 px-3 py-2.5 rounded-lg bg-[#080d18] border border-slate-700 text-white font-mono-num text-sm uppercase tracking-wider focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => onJoinOnlineRoom(joinInput)}
                    className="px-4 py-2.5 rounded-lg bg-[#162038] hover:bg-[#1e2c4a] border border-slate-600 text-white font-semibold text-sm cursor-pointer"
                  >
                    Join
                  </button>
                </div>
              </>
            ) : (
              <div className="bg-[#080d18] border border-slate-700 rounded-lg p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-400">
                      Room Code · {roster.length || 1}/6 Players ·{' '}
                      <span className="text-amber-400 font-bold uppercase">{onlineMatchType}</span>
                    </div>
                    <div className="font-mono-num text-2xl font-bold text-sky-400 tracking-widest">
                      {roomCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={copyCode}
                      aria-label="Copy room code"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                    >
                      {copied === 'code' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copied === 'code' ? 'Copied' : 'Code'}
                    </button>
                    <button
                      type="button"
                      onClick={copyInviteLink}
                      aria-label="Copy invite link"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-sky-600/80 hover:bg-sky-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      {copied === 'link' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                      {copied === 'link' ? 'Link Copied' : 'Invite'}
                    </button>
                  </div>
                </div>

                {role === 'host' && (
                  <div className="flex items-center justify-between text-xs bg-[#0c1324] rounded px-2.5 py-1.5 border border-slate-800">
                    <span className="text-slate-400">Scoring Rules</span>
                    <div className="flex items-center gap-1">
                      {(['ranked', 'casual'] as MultiplayerMatchType[]).map((mt) => (
                        <button
                          key={mt}
                          type="button"
                          onClick={() => onSetOnlineMatchType(mt)}
                          className={`px-2 py-0.5 rounded font-bold capitalize cursor-pointer ${
                            onlineMatchType === mt
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {mt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 6-Player 3v3 Court Roster Grid */}
                <div className="grid grid-cols-2 gap-2">
                  {(['left', 'right'] as const).map((side) => (
                    <div key={side} className="space-y-1.5">
                      <div
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          side === 'left' ? 'text-sky-400' : 'text-rose-400'
                        }`}
                      >
                        {side === 'left' ? 'Blue Side (3)' : 'Crimson Side (3)'}
                      </div>
                      {SLOT_DESCRIPTIONS.filter((s) => s.team === side).map((seat) => {
                        const member = rosterBySlot.get(seat.slot);
                        const isMe = seat.slot === mySlot;
                        return (
                          <button
                            key={seat.slot}
                            type="button"
                            disabled={Boolean(member)}
                            onClick={() => !member && onSelectSlot(seat.slot)}
                            className={`w-full text-left px-2.5 py-1.5 rounded border text-[11px] transition-colors ${
                              isMe
                                ? 'bg-[#172542] border-amber-400 text-white'
                                : member
                                ? 'bg-[#0c1324] border-slate-700 text-slate-200'
                                : 'bg-[#090d16] border-slate-800 text-slate-500 hover:border-sky-500/60 hover:text-slate-300 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 font-semibold">
                              <span className="truncate">
                                {member ? `${member.name}${isMe ? ' (You)' : ''}` : 'AI Backfill'}
                              </span>
                              <span className="text-[10px] opacity-75 shrink-0">
                                {member ? CHARACTERS[member.charId]?.name : 'Join'}
                              </span>
                            </div>
                            <div className="text-[10px] opacity-70 flex items-center justify-between">
                              <span>{seat.roleLabel}</span>
                              {member && <span>{member.rankLabel}</span>}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>

                {role === 'host' ? (
                  <button
                    type="button"
                    onClick={onStartOnlineMatch}
                    className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    {roster.length >= 6
                      ? 'Launch Full 3v3 Match (6/6)'
                      : roster.length > 1
                      ? `Launch 3v3 Match (${roster.length}/6 + AI)`
                      : 'Start Now (Solo + Smart AI Backfill)'}
                  </button>
                ) : (
                  <div className="text-xs text-center text-sky-300 py-1.5 bg-[#0c1324] rounded border border-slate-800">
                    Connected in Seat {mySlot + 1} · Waiting for Host to launch match...
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="text-xs text-rose-400 bg-rose-950/50 border border-rose-800/70 rounded-lg px-3 py-2">
                {errorMsg}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface TermsModalProps {
  accepted: boolean;
  onAccept: () => void;
  onClose?: () => void;
}

export const TermsModal: React.FC<TermsModalProps> = ({ accepted, onAccept, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-title"
      className="w-full max-w-lg bg-[#0c1324] border border-slate-700 rounded-xl p-6 shadow-2xl max-h-[88dvh] flex flex-col"
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0" />
          <div>
            <h2 id="terms-title" className="font-display text-2xl font-extrabold text-white leading-none">
              Terms & Conditions
            </h2>
            <p className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold mt-1">
              GN Studios
            </p>
          </div>
        </div>
        {accepted && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close terms and conditions"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="overflow-y-auto pr-1 space-y-3 text-xs leading-relaxed text-slate-300 bg-[#080d18] border border-slate-800 rounded-lg p-4">
        <section>
          <h3 className="font-bold text-white mb-0.5">1. Original Production & License</h3>
          <p>
            Skyline Spike: First Impact is an original interactive sports production created by{' '}
            <span className="text-sky-300 font-semibold">GN Studios</span>. All characters
            (Kaelen, Soren, Mina), court visuals, procedural audio, and gameplay code are licensed
            strictly for personal, non-commercial play.
          </p>
        </section>

        <section>
          <h3 className="font-bold text-white mb-0.5">2. 3v3 Online & Ranked Multiplayer</h3>
          <p>
            Online room codes connect up to six players across two 3v3 squads via live WebSocket /
            WebRTC relays. Ranked Rating Points (RP) are calculated transparently from match outcomes
            and in-match performance telemetry. Unfilled seats automatically use smart AI backfill.
          </p>
        </section>

        <section>
          <h3 className="font-bold text-white mb-0.5">3. Save Data, Accounts & CrazyGames SDK</h3>
          <p>
            Game preferences, career peak spike speeds, ranked RP ratings, and consent status are
            saved via the CrazyGames Data SDK (or browser{' '}
            <code className="text-amber-300">localStorage</code> outside the CrazyGames portal).
            Optional midgame ads, rewarded aura boosts, banners, and CrazyGames user sign-in are
            handled solely by CrazyGames SDK v3.
          </p>
        </section>

        <section>
          <h3 className="font-bold text-white mb-0.5">4. Fair Play & Warranty Disclaimer</h3>
          <p>
            You agree not to disrupt multiplayer rooms, manipulate ranked matches, or redistribute
            game assets. This game is provided &ldquo;as is&rdquo; without warranties of
            uninterrupted availability.
          </p>
        </section>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2.5">
        {accepted && onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Close
          </button>
        ) : (
          <button
            type="button"
            onClick={onAccept}
            className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Accept & Continue to Court
          </button>
        )}
      </div>
    </div>
  </div>
);
