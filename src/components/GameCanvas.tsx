import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../game/audio';
import { CHARACTERS } from '../game/characters';
import { CHARACTER_ORDER } from '../game/characters';
import { CGSDK } from '../game/cgsdk';
import { multiplayer } from '../game/network';
import {
  launchLabChanceBall,
  stepSimulation,
  switchActiveCharacter,
} from '../game/physics';
import { VolleyballRenderer } from '../game/renderer';
import { createInitialSimState } from '../game/rules';
import {
  CharacterId,
  Difficulty,
  GameMode,
  GameScreenState,
  HUDStateSnapshot,
  MatchSettings,
  PlayerInput,
  SimState,
  UserPreferences,
} from '../game/types';

export interface VirtualControlsState {
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpQueued: boolean;
  spikeQueued: boolean;
  receiveQueued: boolean;
  slideQueued: boolean;
  firstImpactQueued: boolean;
  p2MoveX?: number;
  p2JumpQueued?: boolean;
  p2SpikeQueued?: boolean;
  p2SlideQueued?: boolean;
}

export interface GameControllerHandle {
  startMatch: (settings: MatchSettings) => void;
  setScreen: (screen: GameScreenState) => void;
  switchCharacter: (charId: CharacterId) => void;
  cycleCharacter: () => void;
  triggerLabToss: () => void;
  triggerFirstImpactNow: () => void;
  toggleReplaySlowMo: () => void;
  grantRewardedAura: () => void;
}

interface GameCanvasProps {
  screen: GameScreenState;
  pauseBackground?: boolean;
  settings: MatchSettings;
  preferences: UserPreferences;
  virtualControlsRef: React.MutableRefObject<VirtualControlsState>;
  controllerRef: React.MutableRefObject<GameControllerHandle | null>;
  onHudUpdate: (snapshot: HUDStateSnapshot) => void;
  onPauseToggle: () => void;
  onTutorialEvent?: (ev: {
    moved?: boolean;
    receivedOrSlid?: boolean;
    spiked?: boolean;
    firstImpactUsed?: boolean;
  }) => void;
}

function emptyInput(): PlayerInput {
  return {
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    jumpHeld: false,
    spikePressed: false,
    receivePressed: false,
    slidePressed: false,
    firstImpactPressed: false,
  };
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  screen,
  pauseBackground = false,
  settings,
  preferences,
  virtualControlsRef,
  controllerRef,
  onHudUpdate,
  onPauseToggle,
  onTutorialEvent,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const screenRef = useRef<GameScreenState>(screen);
  const pauseBgRef = useRef<boolean>(pauseBackground);
  const prefsRef = useRef<UserPreferences>(preferences);
  const settingsRef = useRef<MatchSettings>(settings);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onPauseToggleRef = useRef(onPauseToggle);
  const onTutorialEventRef = useRef(onTutorialEvent);

  screenRef.current = screen;
  pauseBgRef.current = pauseBackground;
  prefsRef.current = preferences;
  settingsRef.current = settings;
  onHudUpdateRef.current = onHudUpdate;
  onPauseToggleRef.current = onPauseToggle;
  onTutorialEventRef.current = onTutorialEvent;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderer = new VolleyballRenderer();
    let sim: SimState = createInitialSimState(
      settingsRef.current.mode,
      settingsRef.current.difficulty,
      settingsRef.current.selectedCharacter,
      settingsRef.current.p2Character,
      settingsRef.current.pointsPerSet,
      settingsRef.current.setsToWin
    );
    // Title screen runs live AI vs AI demo
    if (screenRef.current === 'title') {
      sim.players.forEach((p) => {
        p.isHuman = false;
      });
    }

    const keysDown = new Set<string>();
    const edgeQueue = {
      p1Jump: false,
      p1Spike: false,
      p1Receive: false,
      p1Slide: false,
      p1FirstImpact: false,
      p2Jump: false,
      p2Spike: false,
      p2Receive: false,
      p2Slide: false,
      p2FirstImpact: false,
    };

    const remoteInputs: Record<number, PlayerInput> = {};
    let isSlowMoReplay = false;
    let replayFrames: SimState[] = [];
    let replayCursor = 0;
    let netSyncAccum = 0;
    const tutEmitted = {
      moved: false,
      receivedOrSlid: false,
      spiked: false,
      firstImpactUsed: false,
    };

    const SLOT_INDEX_TO_PLAYER_ID = [
      'p1-spiker',
      'p2-spiker',
      'p1-setter',
      'p2-setter',
      'p1-libero',
      'p2-libero',
    ];

    const applyRosterToSim = (targetSim: SimState) => {
      if (targetSim.mode !== 'online') return;
      const rosterBySlot = new Map(multiplayer.roster.map((m) => [m.slot, m]));
      for (let slot = 0; slot < 6; slot++) {
        const pid = SLOT_INDEX_TO_PLAYER_ID[slot];
        const pl = targetSim.players.find((p) => p.id === pid);
        if (!pl) continue;
        const member = rosterBySlot.get(slot);
        if (member) {
          pl.isHuman = true;
          pl.humanSlot = slot as 0 | 1 | 2 | 3 | 4 | 5;
          pl.characterId = member.charId;
          pl.jerseyNumber = CHARACTERS[member.charId].number;
        } else if (multiplayer.roster.length === 0 && slot === multiplayer.mySlot) {
          pl.isHuman = true;
          pl.humanSlot = slot as 0 | 1 | 2 | 3 | 4 | 5;
        } else {
          pl.isHuman = false;
          pl.humanSlot = null;
        }
      }
    };

    // ResizeObserver with devicePixelRatio
    let viewW = container.clientWidth || 1280;
    let viewH = container.clientHeight || 720;

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      viewW = Math.max(300, rect.width);
      viewH = Math.max(240, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateCanvasSize();
    const ro = new ResizeObserver(updateCanvasSize);
    ro.observe(container);

    // Expose imperative game controls without tearing down loop
    controllerRef.current = {
      startMatch: (nextSettings: MatchSettings) => {
        sim = createInitialSimState(
          nextSettings.mode,
          nextSettings.difficulty,
          nextSettings.selectedCharacter,
          nextSettings.p2Character,
          nextSettings.pointsPerSet,
          nextSettings.setsToWin,
          nextSettings.matchType
        );
        if (nextSettings.bonusAuraUnlocked) {
          sim.leftSpecialMeter = 100;
        }
        if (nextSettings.mode === 'lab') {
          launchLabChanceBall(sim);
        }
        if (nextSettings.mode === 'online') {
          applyRosterToSim(sim);
        }
        tutEmitted.moved = false;
        tutEmitted.receivedOrSlid = false;
        tutEmitted.spiked = false;
        tutEmitted.firstImpactUsed = false;
        isSlowMoReplay = false;
        replayFrames = [];
        keysDown.clear();
      },
      setScreen: (nextScreen: GameScreenState) => {
        if (nextScreen === 'title') {
          sim = createInitialSimState(
            'quick',
            'pro',
            settingsRef.current.selectedCharacter,
            settingsRef.current.p2Character
          );
          sim.players.forEach((p) => {
            p.isHuman = false;
          });
          isSlowMoReplay = false;
        }
      },
      switchCharacter: (charId: CharacterId) => {
        const mySlot =
          sim.mode === 'online'
            ? ((multiplayer.mySlot as 0 | 1 | 2 | 3 | 4 | 5) ?? 0)
            : 0;
        switchActiveCharacter(sim, charId, mySlot);
        if (sim.mode === 'online') {
          multiplayer.updateMemberChar(charId);
        }
      },
      cycleCharacter: () => {
        const mySlot =
          sim.mode === 'online'
            ? ((multiplayer.mySlot as 0 | 1 | 2 | 3 | 4 | 5) ?? 0)
            : 0;
        const human = sim.players.find((p) => p.humanSlot === mySlot);
        const curr = human ? human.characterId : settingsRef.current.selectedCharacter;
        const idx = CHARACTER_ORDER.indexOf(curr);
        const next = CHARACTER_ORDER[(idx + 1) % CHARACTER_ORDER.length];
        switchActiveCharacter(sim, next, mySlot);
        if (sim.mode === 'online') {
          multiplayer.updateMemberChar(next);
        }
      },
      triggerLabToss: () => {
        if (sim.mode === 'lab') {
          launchLabChanceBall(sim);
        }
      },
      triggerFirstImpactNow: () => {
        edgeQueue.p1FirstImpact = true;
        edgeQueue.p1Jump = true;
      },
      toggleReplaySlowMo: () => {
        if (replayFrames.length > 20) {
          isSlowMoReplay = !isSlowMoReplay;
          replayCursor = 0;
        } else {
          isSlowMoReplay = false;
        }
      },
      grantRewardedAura: () => {
        sim.leftSpecialMeter = 100;
      },
    };

    // Multiplayer callbacks wiring (all 6 slots supported)
    multiplayer.setGameCallbacks({
      onRemoteInput: (slot, inp, charId) => {
        remoteInputs[slot] = inp;
        const pid = SLOT_INDEX_TO_PLAYER_ID[slot];
        const pl = pid ? sim.players.find((p) => p.id === pid) : undefined;
        if (pl) {
          pl.isHuman = true;
          pl.humanSlot = slot as 0 | 1 | 2 | 3 | 4 | 5;
          if (charId && pl.characterId !== charId) {
            pl.characterId = charId;
            pl.jerseyNumber = CHARACTERS[charId].number;
          }
        }
      },
      onRosterUpdate: (_roster, mt) => {
        sim.matchType = mt;
        applyRosterToSim(sim);
      },
      onRemoteState: (snap) => {
        if (sim.mode === 'online' && multiplayer.role === 'guest') {
          if (snap.ball) sim.ball = snap.ball as SimState['ball'];
          if (snap.players) sim.players = snap.players as SimState['players'];
          if (snap.matchType) sim.matchType = snap.matchType;
          if (typeof snap.leftScore === 'number') sim.leftScore = snap.leftScore;
          if (typeof snap.rightScore === 'number') sim.rightScore = snap.rightScore;
          if (typeof snap.leftSets === 'number') sim.leftSets = snap.leftSets;
          if (typeof snap.rightSets === 'number') sim.rightSets = snap.rightSets;
          if (typeof snap.leftSpecialMeter === 'number') sim.leftSpecialMeter = snap.leftSpecialMeter;
          if (typeof snap.rightSpecialMeter === 'number') sim.rightSpecialMeter = snap.rightSpecialMeter;
          if (snap.phase) sim.phase = snap.phase;
          if (snap.cutIn) sim.cutIn = snap.cutIn;
          if (snap.telemetry) sim.telemetry = snap.telemetry;
          if (typeof snap.spotlightAlpha === 'number') sim.spotlightAlpha = snap.spotlightAlpha;
          if (typeof snap.netRippleTimer === 'number') sim.netRippleTimer = snap.netRippleTimer;
          if (typeof snap.cameraShake === 'number') sim.cameraShake = snap.cameraShake;
          if (Array.isArray(snap.callouts)) sim.callouts = snap.callouts;
          if (snap.winner !== undefined) sim.winner = snap.winner;
        }
      },
      onPeerLeft: (leftSlot) => {
        if (typeof leftSlot === 'number') {
          delete remoteInputs[leftSlot];
          const pid = SLOT_INDEX_TO_PLAYER_ID[leftSlot];
          const pl = pid ? sim.players.find((p) => p.id === pid) : undefined;
          if (pl) {
            pl.isHuman = false;
            pl.humanSlot = null;
          }
        } else {
          // Disconnect fallback to AI backfill for all remote slots
          for (const pl of sim.players) {
            if (pl.humanSlot !== null && pl.humanSlot !== multiplayer.mySlot) {
              pl.isHuman = false;
              pl.humanSlot = null;
            }
          }
        }
      },
      onPeerJoined: () => {
        applyRosterToSim(sim);
      },
    });

    // Keyboard & Mouse Listeners (with preventDefault on game keys + wheel)
    const GAME_KEYS = new Set([
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyJ',
      'KeyK',
      'KeyL',
      'KeyZ',
      'KeyX',
      'KeyC',
      'KeyQ',
      'KeyP',
      'Escape',
      'Enter',
      'Slash',
      'Period',
    ]);

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (GAME_KEYS.has(e.code)) {
        e.preventDefault();
      }

      soundEngine.unlock();

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat && (screenRef.current === 'playing' || screenRef.current === 'paused')) {
          onPauseToggleRef.current();
        }
        return;
      }

      if (screenRef.current !== 'playing') return;

      if (!e.repeat) {
        // P1 edges
        if (e.code === 'Space' || e.code === 'KeyW' || (sim.mode !== 'local_2p' && e.code === 'ArrowUp')) {
          edgeQueue.p1Jump = true;
        }
        if (e.code === 'KeyJ' || e.code === 'KeyZ') edgeQueue.p1Spike = true;
        if (e.code === 'KeyK' || e.code === 'KeyX') edgeQueue.p1Slide = true;
        if (e.code === 'KeyL' || e.code === 'KeyC') {
          edgeQueue.p1FirstImpact = true;
          edgeQueue.p1Spike = true;
        }
        if (e.code === 'KeyS' || (sim.mode !== 'local_2p' && e.code === 'ArrowDown')) {
          edgeQueue.p1Receive = true;
        }
        if (e.code === 'KeyQ') {
          controllerRef.current?.cycleCharacter();
        }
        if (e.code === 'KeyR') {
          controllerRef.current?.toggleReplaySlowMo();
        }

        // P2 edges (Local 2P)
        if (sim.mode === 'local_2p') {
          if (e.code === 'ArrowUp') edgeQueue.p2Jump = true;
          if (e.code === 'Enter' || e.code === 'Period') edgeQueue.p2Spike = true;
          if (e.code === 'Slash' || e.code === 'ArrowDown') edgeQueue.p2Slide = true;
          if (e.code === 'ShiftRight') {
            edgeQueue.p2FirstImpact = true;
            edgeQueue.p2Spike = true;
          }
        }
      }

      keysDown.add(e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };

    const handleBlur = () => {
      keysDown.clear();
    };

    const handleWheel = (e: WheelEvent) => {
      if (screenRef.current === 'playing') {
        e.preventDefault();
      }
    };

    const handleCanvasMouseDown = (e: MouseEvent) => {
      if (screenRef.current !== 'playing') return;
      if (e.button === 0) {
        soundEngine.unlock();
        edgeQueue.p1Spike = true;
        edgeQueue.p1Receive = true;
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    canvas.addEventListener('mousedown', handleCanvasMouseDown);
    window.addEventListener('wheel', handleWheel, { passive: false });

    // Main 60Hz Loop
    let rafId = 0;
    let lastTime = performance.now();
    let hudEmitTimer = 0;
    let fpsCounter = 60;
    let frameSamples = 0;
    let fpsTimer = 0;

    const simCallbacks = {
      onSound: (type: Parameters<typeof soundEngine.play>[0], intensity?: number) => {
        if (screenRef.current === 'playing') {
          soundEngine.play(type, intensity);
        }
      },
      onSuperSpike: (kmh: number) => {
        if (kmh >= 200) {
          CGSDK.happytime();
        }
      },
      onMatchVictory: () => {
        CGSDK.happytime();
        CGSDK.gameplayStop();
      },
    };

    const gatherP1Input = (): PlayerInput => {
      const vc = virtualControlsRef.current;
      let moveX = vc.moveX;
      if (keysDown.has('KeyA') || (sim.mode !== 'local_2p' && keysDown.has('ArrowLeft'))) moveX -= 1;
      if (keysDown.has('KeyD') || (sim.mode !== 'local_2p' && keysDown.has('ArrowRight'))) moveX += 1;
      moveX = Math.max(-1, Math.min(1, moveX));

      const jumpHeld =
        vc.jumpHeld ||
        keysDown.has('Space') ||
        keysDown.has('KeyW') ||
        (sim.mode !== 'local_2p' && keysDown.has('ArrowUp'));

      const inp: PlayerInput = {
        moveX,
        moveZ: vc.moveZ,
        jumpPressed: edgeQueue.p1Jump || vc.jumpQueued,
        jumpHeld,
        spikePressed: edgeQueue.p1Spike || vc.spikeQueued,
        receivePressed: edgeQueue.p1Receive || vc.receiveQueued,
        slidePressed: edgeQueue.p1Slide || vc.slideQueued,
        firstImpactPressed: edgeQueue.p1FirstImpact || vc.firstImpactQueued,
      };

      edgeQueue.p1Jump = false;
      edgeQueue.p1Spike = false;
      edgeQueue.p1Receive = false;
      edgeQueue.p1Slide = false;
      edgeQueue.p1FirstImpact = false;
      vc.jumpQueued = false;
      vc.spikeQueued = false;
      vc.receiveQueued = false;
      vc.slideQueued = false;
      vc.firstImpactQueued = false;

      return inp;
    };

    const gatherP2Input = (): PlayerInput => {
      const vc = virtualControlsRef.current;
      let moveX = vc.p2MoveX || 0;
      if (keysDown.has('ArrowLeft')) moveX -= 1;
      if (keysDown.has('ArrowRight')) moveX += 1;
      moveX = Math.max(-1, Math.min(1, moveX));

      const inp: PlayerInput = {
        moveX,
        moveZ: 0,
        jumpPressed: edgeQueue.p2Jump || Boolean(vc.p2JumpQueued),
        jumpHeld: keysDown.has('ArrowUp'),
        spikePressed: edgeQueue.p2Spike || Boolean(vc.p2SpikeQueued),
        receivePressed: edgeQueue.p2Receive,
        slidePressed: edgeQueue.p2Slide || Boolean(vc.p2SlideQueued),
        firstImpactPressed: edgeQueue.p2FirstImpact,
      };

      edgeQueue.p2Jump = false;
      edgeQueue.p2Spike = false;
      edgeQueue.p2Receive = false;
      edgeQueue.p2Slide = false;
      edgeQueue.p2FirstImpact = false;
      vc.p2JumpQueued = false;
      vc.p2SpikeQueued = false;
      vc.p2SlideQueued = false;

      return inp;
    };

    let lastHudSig = '';
    let lastStaticRenderedScreen: GameScreenState | null = null;

    const loop = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      frameSamples += 1;
      fpsTimer += rawDt;
      if (fpsTimer >= 0.5) {
        fpsCounter = Math.round(frameSamples / fpsTimer);
        frameSamples = 0;
        fpsTimer = 0;
      }

      if (pauseBgRef.current) {
        if (lastStaticRenderedScreen !== 'paused') {
          lastStaticRenderedScreen = 'paused';
          renderer.render(ctx, sim, viewW, viewH, 0, false);
        }
      } else if (screenRef.current === 'title') {
        lastStaticRenderedScreen = null;
        stepSimulation(sim, dt, { p1: emptyInput() });
        renderer.render(ctx, sim, viewW, viewH, dt, false);
      } else if (screenRef.current === 'playing') {
        lastStaticRenderedScreen = null;
        if (isSlowMoReplay && replayFrames.length > 0) {
          const frame = replayFrames[Math.floor(replayCursor)];
          replayCursor += 0.36;
          if (replayCursor >= replayFrames.length) {
            isSlowMoReplay = false;
          }
          renderer.render(ctx, frame, viewW, viewH, dt * 0.36, prefsRef.current.cameraShakeEnabled);
        } else {
          const p1Inp = gatherP1Input();
          if (sim.mode === 'online' && multiplayer.role === 'guest') {
            multiplayer.sendGuestInput(p1Inp, settingsRef.current.selectedCharacter);
            const guestSlots: Record<number, PlayerInput> = {
              [multiplayer.mySlot]: p1Inp,
            };
            stepSimulation(sim, dt * 0.4, { p1: emptyInput(), slots: guestSlots });
          } else {
            const p2Inp = sim.mode === 'local_2p' ? gatherP2Input() : undefined;
            const slots: Record<number, PlayerInput> =
              sim.mode === 'online'
                ? { ...remoteInputs, [multiplayer.mySlot]: p1Inp }
                : { 0: p1Inp };
            if (sim.mode !== 'online' && p2Inp) {
              slots[1] = p2Inp;
            }

            stepSimulation(sim, dt, { p1: p1Inp, p2: p2Inp, slots }, simCallbacks);

            // Emit edge-triggered tutorial step progress without 60Hz re-renders
            if (onTutorialEventRef.current) {
              const movedNow = !tutEmitted.moved && Math.abs(p1Inp.moveX) > 0.15;
              const recNow =
                !tutEmitted.receivedOrSlid && (p1Inp.receivePressed || p1Inp.slidePressed);
              const spikeNow =
                !tutEmitted.spiked &&
                (p1Inp.spikePressed || sim.telemetry.leftPerf.spikes > 0);
              const impactNow =
                !tutEmitted.firstImpactUsed &&
                (sim.phase === 'cut_in' ||
                  sim.telemetry.leftPerf.firstImpacts > 0 ||
                  p1Inp.firstImpactPressed);
              if (movedNow || recNow || spikeNow || impactNow) {
                if (movedNow) tutEmitted.moved = true;
                if (recNow) tutEmitted.receivedOrSlid = true;
                if (spikeNow) tutEmitted.spiked = true;
                if (impactNow) tutEmitted.firstImpactUsed = true;
                onTutorialEventRef.current({
                  moved: movedNow,
                  receivedOrSlid: recNow,
                  spiked: spikeNow,
                  firstImpactUsed: impactNow,
                });
              }
            }

            if (sim.tickCount % 3 === 0 && sim.phase === 'live_rally') {
              replayFrames.push({
                ...sim,
                players: sim.players.map((p) => ({ ...p, hairChain: p.hairChain.map((h) => ({ ...h })) })),
                ball: { ...sim.ball, trail: [...sim.ball.trail] },
                shockwaves: [...sim.shockwaves],
                floorScorches: [...sim.floorScorches],
                callouts: [...sim.callouts],
                cutIn: { ...sim.cutIn },
                telemetry: { ...sim.telemetry },
              });
              if (replayFrames.length > 75) replayFrames.shift();
            }

            if (sim.mode === 'online' && multiplayer.role === 'host') {
              netSyncAccum += dt;
              if (netSyncAccum >= 0.045) {
                netSyncAccum = 0;
                multiplayer.sendHostState(sim);
              }
            }
          }

          renderer.render(ctx, sim, viewW, viewH, dt, prefsRef.current.cameraShakeEnabled);
        }
      } else {
        if (lastStaticRenderedScreen !== screenRef.current) {
          lastStaticRenderedScreen = screenRef.current;
          renderer.render(ctx, sim, viewW, viewH, 0, false);
        }
      }

      // Emit HUD updates only when discrete displayed values change
      hudEmitTimer += dt;
      if (hudEmitTimer >= 0.08) {
        hudEmitTimer = 0;
        const mySlot =
          sim.mode === 'online' ? multiplayer.mySlot : 0;
        const activeP1 =
          sim.players.find((p) => p.humanSlot === mySlot) ||
          sim.players.find((p) => p.team === 'left' && p.humanSlot === 0);
        const activeP2 = sim.players.find((p) => p.team === 'right' && p.role === 'spiker');
        const myTeam = activeP1?.team || 'left';
        const myMeter = myTeam === 'left' ? sim.leftSpecialMeter : sim.rightSpecialMeter;
        const canFirstImpact =
          myMeter >= 100 &&
          Boolean(activeP1 && activeP1.y > 0.35 && sim.phase === 'live_rally');

        const latestCallout =
          sim.callouts.length > 0 ? sim.callouts[sim.callouts.length - 1].text : '';

        const leftMeterInt = Math.round(sim.leftSpecialMeter);
        const rightMeterInt = Math.round(sim.rightSpecialMeter);
        const charId = activeP1?.characterId || settingsRef.current.selectedCharacter;
        const p2CharId = activeP2?.characterId || settingsRef.current.p2Character;
        const hasReplay = replayFrames.length > 20;
        const onlineHumanCount =
          sim.mode === 'online' ? multiplayer.getHumanCount() : sim.mode === 'local_2p' ? 2 : 1;

        const sig = `${screenRef.current}|${sim.mode}|${sim.matchType}|${sim.phase}|${sim.leftScore}-${sim.rightScore}|${sim.leftSets}-${sim.rightSets}|${leftMeterInt}|${rightMeterInt}|${charId}|${sim.telemetry.lastSpikeSpeedKmh}|${sim.telemetry.lastContactHeightM}|${sim.ball.isChanceBall}|${canFirstImpact}|${hasReplay}|${isSlowMoReplay}|${prefsRef.current.showFps ? fpsCounter : 0}|${multiplayer.roomCode}|${multiplayer.mySlot}|${onlineHumanCount}|${multiplayer.peerConnected}`;

        if (sig !== lastHudSig) {
          lastHudSig = sig;
          onHudUpdateRef.current({
            screen: screenRef.current,
            mode: sim.mode,
            matchType: sim.matchType,
            difficulty: sim.difficulty,
            phase: sim.phase,
            leftScore: sim.leftScore,
            rightScore: sim.rightScore,
            leftSets: sim.leftSets,
            rightSets: sim.rightSets,
            pointsPerSet: sim.pointsPerSet,
            setsToWin: sim.setsToWin,
            leftTeamName: sim.leftTeamName,
            rightTeamName: sim.rightTeamName,
            leftSpecialMeter: leftMeterInt,
            rightSpecialMeter: rightMeterInt,
            activeCharacterId: charId,
            p2CharacterId: p2CharId,
            spikeSpeedKmh: sim.telemetry.lastSpikeSpeedKmh,
            contactHeightM: sim.telemetry.lastContactHeightM,
            peakSpikeSpeedKmh: sim.telemetry.peakSpikeSpeedKmh,
            isChanceBall: sim.ball.isChanceBall,
            lastCallout: latestCallout,
            servingTeam: sim.servingTeam,
            winner: sim.winner,
            canFirstImpact,
            hasReplayBuffer: hasReplay,
            isSlowMoReplay,
            fps: fpsCounter,
            roomCode: multiplayer.roomCode,
            onlineRole: multiplayer.role,
            onlineSlot: sim.mode === 'online' ? multiplayer.mySlot : 0,
            onlineHumanCount,
            onlinePeerConnected: multiplayer.peerConnected,
            leftPerf: { ...sim.telemetry.leftPerf },
            rightPerf: { ...sim.telemetry.rightPerf },
          });
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      canvas.removeEventListener('mousedown', handleCanvasMouseDown);
      window.removeEventListener('wheel', handleWheel);
    };
  }, [controllerRef, virtualControlsRef]);

  return (
    <div ref={containerRef} className="fixed inset-0 w-full h-full overflow-hidden bg-[#090d16]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full cursor-crosshair"
      />
    </div>
  );
};
