import React from 'react';
import { getTutorialChecklist, TutorialProgressState } from '../game/tutorial';
import { CheckCircle2, Circle, Play, Sparkles, X } from 'lucide-react';

interface TutorialCoachProps {
  progress: TutorialProgressState;
  onLaunchQuickMatch: () => void;
  onOpenFullGuide: () => void;
  onDismiss: () => void;
}

export const TutorialCoach: React.FC<TutorialCoachProps> = ({
  progress,
  onLaunchQuickMatch,
  onOpenFullGuide,
  onDismiss,
}) => {
  const { steps, completedCount, allComplete } = getTutorialChecklist(progress);
  const currentStep = steps.find((s) => !s.done) ?? steps[steps.length - 1];

  return (
    <div
      role="region"
      aria-label="Interactive Tutorial Coach"
      className="fixed top-[108px] sm:top-auto sm:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,660px)] pointer-events-auto"
    >
      <div className="bg-[#090f1d]/95 border border-sky-500/45 rounded-xl px-3.5 py-2.5 shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-bold text-white truncate">
              {allComplete
                ? 'Tutorial Complete! Ready for 3v3 Matches'
                : `Interactive Tutorial (${completedCount}/${steps.length}) · ${currentStep.title}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenFullGuide}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-sky-300 cursor-pointer"
            >
              All Controls
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss tutorial coach"
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {steps.map((step) => {
            const isActive = !allComplete && currentStep.key === step.key;
            return (
              <div
                key={step.key}
                className={`rounded-lg px-2 py-1.5 border text-[11px] transition-colors ${
                  step.done
                    ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                    : isActive
                    ? 'bg-[#13203d] border-amber-400/80 text-white'
                    : 'bg-[#070b14] border-slate-800 text-slate-400'
                }`}
              >
                <div className="flex items-center gap-1 font-bold leading-tight">
                  {step.done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                  <span className="truncate">{step.title}</span>
                </div>
                <div className="text-[10px] opacity-85 mt-0.5 leading-tight">{step.controlHint}</div>
              </div>
            );
          })}
        </div>

        {allComplete && (
          <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
            <span className="text-[11px] text-emerald-300 font-medium">
              All core skills mastered — jump into a 3v3 match anytime!
            </span>
            <button
              type="button"
              onClick={onLaunchQuickMatch}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Play Quick Match 3v3
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
