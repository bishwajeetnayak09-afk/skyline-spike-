import React, { useEffect, useState } from 'react';
import { FastForward } from 'lucide-react';

interface IntroSplashProps {
  onComplete: () => void;
}

export const IntroSplash: React.FC<IntroSplashProps> = ({ onComplete }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const finishTimer = window.setTimeout(() => {
      setExiting(true);
    }, 1550);
    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 1850);

    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(finishTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onComplete]);

  return (
    <div
      role="region"
      aria-label="GN Studios Intro"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060913] px-6 transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle diagonal anime speed-slash accent */}
      <div
        className="absolute inset-0 pointer-events-none opacity-30"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(56,189,248,0.22) 0%, rgba(168,85,247,0.10) 40%, rgba(6,9,19,1) 75%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-md">
        {/* Bespoke GN Studios Monogram SVG */}
        <svg
          viewBox="0 0 120 120"
          className="w-24 h-24 sm:w-28 sm:h-28 mb-5"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="gn-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          <polygon
            points="60,6 110,33 110,87 60,114 10,87 10,33"
            fill="#0b1224"
            stroke="url(#gn-grad)"
            strokeWidth="3.5"
          />
          {/* Stylized G */}
          <path
            d="M52 38 H32 V82 H54 V61 H42"
            fill="none"
            stroke="#f8fafc"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Stylized N */}
          <path
            d="M64 82 V38 L88 82 V38"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Impact spark dot */}
          <circle cx="96" cy="26" r="4.5" fill="#38bdf8" />
        </svg>

        <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-widest text-white leading-none">
          GN STUDIOS
        </div>
        <div className="mt-2 text-xs sm:text-sm font-semibold tracking-[0.28em] uppercase text-sky-400">
          Interactive Arcade Division
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Original 2.5D Anime Sports Production
        </p>

        {/* Progress indicator */}
        <div className="w-48 h-1 bg-slate-800 rounded-full overflow-hidden mt-6">
          <div
            className="h-full bg-gradient-to-r from-sky-400 via-amber-400 to-fuchsia-500 animate-[pulse_1.2s_ease-in-out_infinite]"
            style={{ width: '100%' }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onComplete}
        className="relative z-10 mt-10 flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0d1424] hover:bg-slate-800 border border-slate-700/80 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
      >
        <FastForward className="w-3.5 h-3.5" />
        Skip Intro
      </button>
    </div>
  );
};
