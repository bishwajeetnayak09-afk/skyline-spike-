import React from 'react';
import { CHARACTERS } from '../game/characters';
import { HUDStateSnapshot } from '../game/types';
import {
  HelpCircle,
  Pause,
  Repeat,
  RotateCcw,
  Settings,
  Timer,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';

interface GameHUDProps {
  hud: HUDStateSnapshot;
  muted: boolean;
  showFps: boolean;
  onSwitchCharacter: () => void;
  onTimeOut: () => void;
  onPause: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  onToggleMute: () => void;
  onTriggerLabToss: () => void;
  onToggleReplay: () => void;
  onTriggerFirstImpact: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  showFps,
  onSwitchCharacter,
  onTimeOut,
  onPause,
  onOpenSettings,
  onOpenTutorial,
  onToggleMute,
  onTriggerLabToss,
  onToggleReplay,
  onTriggerFirstImpact,
}) => {
  const activeChar = CHARACTERS[hud.activeCharacterId];
  const isRightSidePlayer =
    hud.mode === 'online' && typeof hud.onlineSlot === 'number' && hud.onlineSlot % 2 === 1;
  const activeMeter = isRightSidePlayer ? hud.rightSpecialMeter : hud.leftSpecialMeter;
  const isCharged = activeMeter >= 100;

  const ScoreboardBlock = (
    <div className="flex flex-col items-center">
      <div className="flex items-center bg-[#090f1d]/92 border border-slate-700/80 rounded-lg overflow-hidden shadow-xl">
        {/* Left Team */}
        <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3.5 py-1 sm:py-1.5 border-r border-slate-800">
          <span className="text-[11px] sm:text-xs font-bold text-sky-400 truncate max-w-[68px] sm:max-w-[120px]">
            {hud.leftTeamName}
          </span>
          <span className="font-display text-lg sm:text-2xl font-extrabold text-white tabular-nums leading-none">
            {hud.leftScore}
          </span>
        </div>

        {/* Sets Divider */}
        <div className="px-2 py-0.5 sm:py-1 text-center bg-[#0d162a]">
          <div className="text-[9px] uppercase tracking-wider text-slate-400 leading-none">
            {hud.mode === 'lab' ? 'LAB' : 'SETS'}
          </div>
          <div className="font-mono-num text-[11px] sm:text-xs font-bold text-amber-400 leading-tight mt-0.5">
            {hud.mode === 'lab' ? 'FREE' : `${hud.leftSets}-${hud.rightSets}`}
          </div>
        </div>

        {/* Right Team */}
        <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3.5 py-1 sm:py-1.5 border-l border-slate-800">
          <span className="font-display text-lg sm:text-2xl font-extrabold text-white tabular-nums leading-none">
            {hud.rightScore}
          </span>
          <span className="text-[11px] sm:text-xs font-bold text-rose-400 truncate max-w-[68px] sm:max-w-[120px]">
            {hud.rightTeamName}
          </span>
        </div>
      </div>

      {/* Live Telemetry Readout (Spike Speed km/h & Contact Height m) */}
      <div className="flex items-center gap-2.5 sm:gap-3 mt-1 px-2.5 sm:px-3 py-0.5 rounded bg-[#070b14]/85 text-[11px] sm:text-xs font-mono-num">
        <span className="text-amber-300 font-bold">
          {hud.spikeSpeedKmh > 0 ? `${hud.spikeSpeedKmh.toFixed(2)} km/h` : '---.-- km/h'}
        </span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="text-sky-300 font-bold">
          {hud.contactHeightM > 0 ? `${hud.contactHeightM.toFixed(2)} m` : '-.-- m'}
        </span>
      </div>

      {hud.mode === 'online' && hud.roomCode && (
        <div className="mt-1 text-[11px] font-mono-num text-slate-300 bg-[#090f1d]/85 px-2.5 py-0.5 rounded border border-slate-700/70">
          3v3 {hud.matchType === 'ranked' ? 'RANKED' : 'CASUAL'} · Room {hud.roomCode} ·{' '}
          {hud.onlineHumanCount}/6 Players
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4">
      <div className="flex flex-col gap-1.5 w-full">
        {/* Top Row: Left Info / Desktop Scoreboard / Right Utilities */}
        <div className="flex items-start justify-between gap-2 w-full">
          {/* Left: First Impact Charge + Quick Actions */}
          <div className="flex flex-col items-start gap-1.5 pointer-events-auto shrink-0">
            <div className="flex items-center gap-2 bg-[#090f1d]/90 border border-slate-700/75 rounded-lg px-2.5 py-1.5 shadow-lg">
              <Zap
                className="w-4 h-4 shrink-0"
                style={{ color: isCharged ? activeChar.auraGlow : '#64748b' }}
              />
              <div className="flex flex-col">
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  <span>{activeChar.name}</span>
                  <span
                    className="font-mono-num"
                    style={{ color: isCharged ? activeChar.auraGlow : '#94a3b8' }}
                  >
                    {activeMeter}%
                  </span>
                </div>
                <div className="w-16 sm:w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                  <div
                    className="h-full"
                    style={{
                      width: `${activeMeter}%`,
                      backgroundColor: isCharged ? activeChar.auraGlow : activeChar.auraColor,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {hud.hasReplayBuffer && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleReplay();
                  }}
                  aria-label="Toggle slow motion replay"
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer ${
                    hud.isSlowMoReplay
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : 'bg-[#090f1d]/90 text-slate-200 border-slate-700/80 hover:bg-slate-800'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{hud.isSlowMoReplay ? 'Live' : 'Replay'}</span>
                </button>
              )}

              {hud.mode === 'lab' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerLabToss();
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors cursor-pointer"
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>Toss</span>
                </button>
              )}

              {isCharged && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerFirstImpact();
                  }}
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-white border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: `${activeChar.auraColor}cc`,
                    borderColor: activeChar.auraGlow,
                  }}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Impact Ready [L]</span>
                </button>
              )}
            </div>
          </div>

          {/* Center Scoreboard on Desktop/Tablet */}
          <div className="hidden md:flex">{ScoreboardBlock}</div>

          {/* Right: Utility Buttons */}
          <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onSwitchCharacter();
              }}
              aria-label="Switch character"
              title="Switch Character [Q]"
              className="flex flex-col items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-lg bg-[#090f1d]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span className="text-[9px] font-semibold mt-0.5 leading-none">Switch</span>
            </button>

            {hud.mode !== 'lab' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTimeOut();
                }}
                aria-label="Call timeout"
                title="Time Out"
                className="hidden sm:flex flex-col items-center justify-center w-11 h-11 rounded-lg bg-[#090f1d]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Timer className="w-4 h-4" />
                <span className="text-[9px] font-semibold mt-0.5 leading-none">Timeout</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-lg bg-[#090f1d]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenTutorial();
              }}
              aria-label="Open controls and tutorial"
              title="Controls & Tutorial"
              className="flex flex-col items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-lg bg-[#090f1d]/90 border border-slate-700/80 text-sky-300 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="text-[9px] font-semibold mt-0.5 leading-none hidden sm:inline">Help</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Open settings"
              className="hidden sm:flex items-center justify-center w-11 h-11 rounded-lg bg-[#090f1d]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause match"
              title="Pause [P / Esc]"
              className="flex flex-col items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-lg bg-[#090f1d]/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
              <span className="text-[9px] font-semibold mt-0.5 leading-none">Pause</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Scoreboard Row */}
        <div className="flex md:hidden justify-center w-full">{ScoreboardBlock}</div>
      </div>

      {/* Optional FPS Counter */}
      {showFps && (
        <div className="text-[11px] font-mono-num text-slate-400 self-start">
          fps {hud.fps}
        </div>
      )}
    </div>
  );
};
