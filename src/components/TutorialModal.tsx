import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Gamepad2,
  Keyboard,
  Play,
  Shield,
  Smartphone,
  Target,
  Users,
  Wind,
  X,
  Zap,
} from 'lucide-react';

type TutorialTab = 'basics' | 'pc' | 'mobile_2p' | 'squad_ranked';

interface TutorialModalProps {
  inMatch: boolean;
  onStartGuidedPractice: () => void;
  onClose: () => void;
}

const KeyBadge: React.FC<{ label: string; accent?: 'amber' | 'sky' | 'fuchsia' | 'slate' }> = ({
  label,
  accent = 'slate',
}) => {
  const styles =
    accent === 'amber'
      ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
      : accent === 'sky'
      ? 'bg-sky-500/15 border-sky-400/50 text-sky-300'
      : accent === 'fuchsia'
      ? 'bg-fuchsia-500/15 border-fuchsia-400/50 text-fuchsia-300'
      : 'bg-[#11192e] border-slate-600/80 text-slate-100';

  return (
    <kbd
      className={`inline-flex items-center px-2 py-0.5 rounded border font-mono-num text-[11px] font-bold whitespace-nowrap ${styles}`}
    >
      {label}
    </kbd>
  );
};

export const TutorialModal: React.FC<TutorialModalProps> = ({
  inMatch,
  onStartGuidedPractice,
  onClose,
}) => {
  const [tab, setTab] = useState<TutorialTab>('basics');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-title"
        className="w-full max-w-2xl bg-[#0c1324] border border-slate-700 rounded-xl p-5 sm:p-6 shadow-2xl my-auto max-h-[92dvh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2
                id="tutorial-title"
                className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-none"
              >
                How to Play & Controls
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Complete rally guide, PC keyboard/mouse bindings, mobile touch pad & 3v3 rules
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tutorial"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Tutorial sections"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#080d18] p-1 rounded-lg mb-4 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'basics'}
            onClick={() => setTab('basics')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'basics' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Target className="w-3.5 h-3.5 shrink-0" />
            <span>How to Play</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pc'}
            onClick={() => setTab('pc')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'pc' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5 shrink-0" />
            <span>PC Controls</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mobile_2p'}
            onClick={() => setTab('mobile_2p')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'mobile_2p' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>Touch & 2P</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'squad_ranked'}
            onClick={() => setTab('squad_ranked')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'squad_ranked'
                ? 'bg-fuchsia-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>3v3 & Ranked</span>
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="overflow-y-auto pr-1 space-y-3 flex-1">
          {tab === 'basics' && (
            <div className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-2.5">
                <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400">
                    <Shield className="w-4 h-4" />
                    1. Serve & Receive
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    When serving, press <KeyBadge label="J" /> / <KeyBadge label="Click" /> /{' '}
                    <KeyBadge label="Spike" /> to launch the ball across the net. On defense, move
                    under the drop shadow and press <KeyBadge label="S" /> (Receive) or{' '}
                    <KeyBadge label="K" /> (Slide Dive) to bump the ball high to your Setter.
                  </p>
                </div>

                <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <Gamepad2 className="w-4 h-4" />
                    2. Chance Ball & Approach
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    When your Setter lifts a high pass near the net, a glowing{' '}
                    <span className="text-amber-300 font-semibold">Chance Ball</span> badge and
                    landing arc appear. Run toward the net with <KeyBadge label="A / D" /> and hold{' '}
                    <KeyBadge label="Space" /> or <KeyBadge label="W" /> to leap cleanly.
                  </p>
                </div>

                <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                    <Wind className="w-4 h-4" />
                    3. Peak Apex Spike & Telemetry
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Hit <KeyBadge label="J" /> / <KeyBadge label="Z" /> / <KeyBadge label="Click" />{' '}
                    at peak jump height to drive a steep spike down inside the opponent&apos;s court
                    lines. Check the top HUD for real-time{' '}
                    <span className="text-amber-300 font-semibold">Spike Speed (km/h)</span> and{' '}
                    <span className="text-sky-300 font-semibold">Contact Height (m)</span>.
                  </p>
                </div>

                <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-fuchsia-400">
                    <Zap className="w-4 h-4" />
                    4. First Impact Ultimate
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Every clean touch fills your <span className="text-fuchsia-300 font-semibold">First Impact</span>{' '}
                    meter. At <span className="font-mono-num text-white font-bold">100%</span>, jump
                    near the ball and press <KeyBadge label="L" accent="fuchsia" /> /{' '}
                    <KeyBadge label="C" accent="fuchsia" /> (or tap{' '}
                    <KeyBadge label="Impact" accent="fuchsia" />) to trigger the stadium spotlight
                    and anime cut-in finish!
                  </p>
                </div>
              </div>

              <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-white">Scoring Rule:</span> Up to{' '}
                  <span className="text-sky-300 font-semibold">3 touches per side</span> (Receive →
                  Set → Spike). Score on the target set points (5 / 11 / 15) with a 2-point lead on
                  deuce.
                </div>
              </div>
            </div>
          )}

          {tab === 'pc' && (
            <div className="space-y-2.5">
              <div className="bg-[#080d18] border border-slate-800 rounded-lg divide-y divide-slate-800/80 text-xs">
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div>
                    <div className="font-bold text-white">Move Left / Right</div>
                    <div className="text-slate-400">Sprint into defensive coverage or net approach</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <KeyBadge label="A / D" accent="sky" />
                    <span className="text-slate-500">or</span>
                    <KeyBadge label="← / →" accent="sky" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div>
                    <div className="font-bold text-white">Jump / Block</div>
                    <div className="text-slate-400">
                      Hold slightly longer for higher apex; tap near net to roof-block
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <KeyBadge label="Space" accent="amber" />
                    <KeyBadge label="W" accent="amber" />
                    <KeyBadge label="↑" accent="amber" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div>
                    <div className="font-bold text-white">Spike / Serve / Pass</div>
                    <div className="text-slate-400">
                      Mid-air swing drives a spike; grounded swing serves or passes
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <KeyBadge label="J" accent="amber" />
                    <KeyBadge label="Z" accent="amber" />
                    <KeyBadge label="Left-Click" accent="amber" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div>
                    <div className="font-bold text-white">Quick Receive (Bump)</div>
                    <div className="text-slate-400">Lifts incoming serves cleanly toward your Setter</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <KeyBadge label="S" accent="sky" />
                    <KeyBadge label="↓" accent="sky" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div>
                    <div className="font-bold text-white">Diving Slide Save</div>
                    <div className="text-slate-400">
                      Dash-dive across the floor to rescue low or far balls
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <KeyBadge label="K" />
                    <KeyBadge label="X" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div>
                    <div className="font-bold text-fuchsia-300">First Impact (Signature Cut-In)</div>
                    <div className="text-slate-400">
                      At 100% Special Meter, triggers full-screen anime strike mid-air
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <KeyBadge label="L" accent="fuchsia" />
                    <KeyBadge label="C" accent="fuchsia" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div>
                    <div className="font-bold text-white">Match Utilities</div>
                    <div className="text-slate-400">
                      Switch lead character · Slow-Mo Replay · Pause / Timeout
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <KeyBadge label="Q Switch" />
                    <KeyBadge label="R Replay" />
                    <KeyBadge label="P / Esc Pause" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'mobile_2p' && (
            <div className="space-y-3">
              <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Mobile & Touch Pad (Simultaneous Multi-Touch)
                </div>
                <div className="grid sm:grid-cols-2 gap-2 text-xs text-slate-300">
                  <div className="bg-[#0c1324] rounded p-2.5 border border-slate-800">
                    <div className="font-bold text-white mb-0.5">Left Analog Joystick</div>
                    Drag smoothly left or right to sprint, defend, and line up your net approach.
                  </div>
                  <div className="bg-[#0c1324] rounded p-2.5 border border-slate-800">
                    <div className="font-bold text-amber-300 mb-0.5">Spike Button (Jump + Hit)</div>
                    Tap/hold to leap into the air, then tap again near the ball apex to slam a
                    spike.
                  </div>
                  <div className="bg-[#0c1324] rounded p-2.5 border border-slate-800">
                    <div className="font-bold text-sky-300 mb-0.5">Slide & Receive Buttons</div>
                    Tap <span className="text-white font-semibold">Receive</span> to pass cleanly or{' '}
                    <span className="text-white font-semibold">Slide</span> to dive for wide shots.
                  </div>
                  <div className="bg-[#0c1324] rounded p-2.5 border border-slate-800">
                    <div className="font-bold text-fuchsia-300 mb-0.5">Glowing Impact Button</div>
                    Appears automatically at 100% Special Meter — tap mid-jump for First Impact!
                  </div>
                </div>
              </div>

              <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Local 2-Player Versus (Same Keyboard or Split Touch)
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="bg-[#0c1324] border border-sky-500/30 rounded p-3 space-y-1">
                    <div className="font-bold text-sky-400">Player 1 (Blue Left Squad)</div>
                    <div className="text-slate-300 leading-relaxed">
                      <KeyBadge label="A / D" accent="sky" /> Move ·{' '}
                      <KeyBadge label="W / Space" accent="sky" /> Jump ·{' '}
                      <KeyBadge label="S" accent="sky" /> Receive ·{' '}
                      <KeyBadge label="J / Z" accent="sky" /> Spike ·{' '}
                      <KeyBadge label="K / X" accent="sky" /> Slide ·{' '}
                      <KeyBadge label="L / C" accent="sky" /> First Impact
                    </div>
                  </div>
                  <div className="bg-[#0c1324] border border-rose-500/30 rounded p-3 space-y-1">
                    <div className="font-bold text-rose-400">Player 2 (Crimson Right Squad)</div>
                    <div className="text-slate-300 leading-relaxed">
                      <KeyBadge label="← / →" /> Move · <KeyBadge label="↑" /> Jump ·{' '}
                      <KeyBadge label="Enter / ." /> Spike · <KeyBadge label="↓ / /" /> Slide Dive ·{' '}
                      <KeyBadge label="Right Shift" /> First Impact
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'squad_ranked' && (
            <div className="space-y-3">
              <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  3v3 Court Roles & 6-Player Online Rooms
                </div>
                <div className="grid sm:grid-cols-3 gap-2 text-xs">
                  <div className="bg-[#0c1324] rounded p-2.5 border border-slate-800">
                    <div className="font-bold text-amber-300">Spiker</div>
                    <p className="text-slate-300 mt-1">
                      Lead frontline attacker. Attacks high Chance Balls and casts First Impact.
                    </p>
                  </div>
                  <div className="bg-[#0c1324] rounded p-2.5 border border-slate-800">
                    <div className="font-bold text-sky-300">Setter</div>
                    <p className="text-slate-300 mt-1">
                      Controls mid-court tempo and lifts second-touch balls into Chance Ball arcs.
                    </p>
                  </div>
                  <div className="bg-[#0c1324] rounded p-2.5 border border-slate-800">
                    <div className="font-bold text-emerald-300">Libero</div>
                    <p className="text-slate-300 mt-1">
                      Back-row defender built for sliding digs and keeping fast spikes alive.
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-400">
                  Up to <span className="text-white font-semibold">6 human players</span> can join one
                  room across Blue Side (3) &amp; Crimson Side (3). Empty seats use smart AI backfill.
                </p>
              </div>

              <div className="bg-[#080d18] border border-slate-800 rounded-lg p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <Award className="w-4 h-4" />
                  Performance-Based Ranked System (RP)
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Climb from <span className="text-amber-400 font-semibold">Bronze III</span> to{' '}
                  <span className="text-rose-400 font-semibold">Apex Ace</span> in Online Ranked
                  matches. Post-match RP and your Match Grade (<span className="font-mono-num text-white">S+</span>{' '}
                  to <span className="font-mono-num text-white">C</span>) scale with spikes &amp; peak
                  km/h speed, kill blocks &amp; digs, First Impacts, and win streaks — and an{' '}
                  <span className="text-sky-300 font-semibold">S / S+</span> effort reduces RP loss
                  even in close defeats.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          {!inMatch ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartGuidedPractice();
              }}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Interactive Tutorial (Practice Court)
            </button>
          ) : (
            <div className="text-xs text-slate-400">
              Press <KeyBadge label="P" /> or <KeyBadge label="Esc" /> anytime to pause or review
              controls.
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
          >
            {inMatch ? 'Resume Match' : 'Got It'}
          </button>
        </div>
      </div>
    </div>
  );
};
