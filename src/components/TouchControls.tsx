import React, { useRef, useState } from 'react';
import { VirtualControlsState } from './GameCanvas';
import { GameMode } from '../game/types';
import { ArrowLeft, ArrowRight, ArrowUp, Shield, Wind, Zap } from 'lucide-react';

interface TouchControlsProps {
  visible: boolean;
  mode: GameMode;
  specialReady: boolean;
  auraColor: string;
  virtualControlsRef: React.MutableRefObject<VirtualControlsState>;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  mode,
  specialReady,
  auraColor,
  virtualControlsRef,
}) => {
  const stickRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  if (!visible) return null;

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = dist > maxR ? maxR / dist : 1;
    const ox = dx * clamped;
    const oy = dy * clamped;
    setKnobOffset({ x: ox, y: oy });

    virtualControlsRef.current.moveX = Math.max(-1, Math.min(1, ox / maxR));
    virtualControlsRef.current.moveZ = Math.max(-1, Math.min(1, oy / maxR));
  };

  const resetJoystick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    virtualControlsRef.current.moveX = 0;
    virtualControlsRef.current.moveZ = 0;
  };

  // Compact split touch pads when playing Local 2P on a touch screen
  if (mode === 'local_2p') {
    return (
      <div
        className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between px-3 pb-3 sm:px-6 sm:pb-5"
        style={{ touchAction: 'none' }}
      >
        {/* P1 Split Pad (Left) */}
        <div className="pointer-events-auto flex items-center gap-1.5 bg-[#090f1d]/80 border border-sky-500/40 rounded-xl p-1.5 touch-none">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              virtualControlsRef.current.moveX = -1;
            }}
            onPointerUp={() => {
              virtualControlsRef.current.moveX = 0;
            }}
            onPointerCancel={() => {
              virtualControlsRef.current.moveX = 0;
            }}
            aria-label="Player 1 move left"
            className="w-11 h-11 rounded-lg bg-slate-800/90 text-white flex items-center justify-center active:bg-sky-500 active:text-slate-950"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              virtualControlsRef.current.moveX = 1;
            }}
            onPointerUp={() => {
              virtualControlsRef.current.moveX = 0;
            }}
            onPointerCancel={() => {
              virtualControlsRef.current.moveX = 0;
            }}
            aria-label="Player 1 move right"
            className="w-11 h-11 rounded-lg bg-slate-800/90 text-white flex items-center justify-center active:bg-sky-500 active:text-slate-950"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              virtualControlsRef.current.slideQueued = true;
            }}
            aria-label="Player 1 slide"
            className="w-11 h-11 rounded-lg bg-slate-800/90 text-sky-300 text-[10px] font-bold flex items-center justify-center"
          >
            Slide
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              virtualControlsRef.current.jumpHeld = true;
              virtualControlsRef.current.jumpQueued = true;
              virtualControlsRef.current.spikeQueued = true;
            }}
            onPointerUp={() => {
              virtualControlsRef.current.jumpHeld = false;
            }}
            onPointerCancel={() => {
              virtualControlsRef.current.jumpHeld = false;
            }}
            aria-label="Player 1 spike"
            className="w-12 h-11 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-extrabold flex items-center justify-center"
          >
            P1 Hit
          </button>
        </div>

        {/* P2 Split Pad (Right) */}
        <div className="pointer-events-auto flex items-center gap-1.5 bg-[#090f1d]/80 border border-rose-500/40 rounded-xl p-1.5 touch-none">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              virtualControlsRef.current.p2JumpQueued = true;
              virtualControlsRef.current.p2SpikeQueued = true;
            }}
            aria-label="Player 2 spike"
            className="w-12 h-11 rounded-lg bg-rose-500 text-white text-[11px] font-extrabold flex items-center justify-center"
          >
            P2 Hit
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              virtualControlsRef.current.p2SlideQueued = true;
            }}
            aria-label="Player 2 slide"
            className="w-11 h-11 rounded-lg bg-slate-800/90 text-rose-300 text-[10px] font-bold flex items-center justify-center"
          >
            Slide
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              virtualControlsRef.current.p2MoveX = -1;
            }}
            onPointerUp={() => {
              virtualControlsRef.current.p2MoveX = 0;
            }}
            onPointerCancel={() => {
              virtualControlsRef.current.p2MoveX = 0;
            }}
            aria-label="Player 2 move left"
            className="w-11 h-11 rounded-lg bg-slate-800/90 text-white flex items-center justify-center active:bg-rose-500"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              virtualControlsRef.current.p2MoveX = 1;
            }}
            onPointerUp={() => {
              virtualControlsRef.current.p2MoveX = 0;
            }}
            onPointerCancel={() => {
              virtualControlsRef.current.p2MoveX = 0;
            }}
            aria-label="Player 2 move right"
            className="w-11 h-11 rounded-lg bg-slate-800/90 text-white flex items-center justify-center active:bg-rose-500"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between px-4 pb-4 sm:px-7 sm:pb-6"
      style={{ touchAction: 'none' }}
    >
      {/* Left: Virtual Analog Joystick */}
      <div
        ref={stickRef}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          activePointerId.current = e.pointerId;
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          e.preventDefault();
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          resetJoystick();
        }}
        onPointerCancel={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          resetJoystick();
        }}
        aria-label="Movement joystick"
        className="pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0b1222]/65 border-2 border-slate-400/45 flex items-center justify-center touch-none"
      >
        <div
          className="w-12 h-12 rounded-full bg-slate-100/90 border-2 border-sky-400 shadow-lg transition-transform duration-75"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right: Circular Action Buttons (Slide, Receive, Jump/Spike, First Impact) */}
      <div className="pointer-events-auto flex items-end gap-2.5 sm:gap-3.5 touch-none">
        {specialReady && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              virtualControlsRef.current.firstImpactQueued = true;
              virtualControlsRef.current.jumpQueued = true;
              virtualControlsRef.current.spikeQueued = true;
            }}
            aria-label="Activate First Impact"
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex flex-col items-center justify-center text-white font-bold shadow-xl active:scale-95 transition-transform"
            style={{
              backgroundColor: auraColor,
              borderColor: '#fde047',
            }}
          >
            <Zap className="w-5 h-5" />
            <span className="text-[10px] leading-none mt-0.5">Impact</span>
          </button>
        )}

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            virtualControlsRef.current.slideQueued = true;
          }}
          aria-label="Slide dive"
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#0b1222]/80 border-2 border-slate-300/60 text-white flex flex-col items-center justify-center active:scale-95 transition-transform"
        >
          <Wind className="w-5 h-5 text-sky-300" />
          <span className="text-[10px] font-semibold mt-0.5 leading-none">Slide</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            virtualControlsRef.current.receiveQueued = true;
          }}
          aria-label="Receive pass"
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#0b1222]/80 border-2 border-slate-300/60 text-white flex flex-col items-center justify-center active:scale-95 transition-transform"
        >
          <Shield className="w-5 h-5 text-emerald-300" />
          <span className="text-[10px] font-semibold mt-0.5 leading-none">Receive</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            virtualControlsRef.current.jumpHeld = true;
            virtualControlsRef.current.jumpQueued = true;
            virtualControlsRef.current.spikeQueued = true;
          }}
          onPointerUp={() => {
            virtualControlsRef.current.jumpHeld = false;
          }}
          onPointerCancel={() => {
            virtualControlsRef.current.jumpHeld = false;
          }}
          aria-label="Jump and spike"
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-amber-500/90 border-2 border-amber-200 text-slate-950 font-bold flex flex-col items-center justify-center shadow-xl active:scale-95 transition-transform"
        >
          <ArrowUp className="w-6 h-6" />
          <span className="text-[11px] font-extrabold leading-none mt-0.5">Spike</span>
        </button>
      </div>
    </div>
  );
};
