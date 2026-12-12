import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas, GameControllerHandle, VirtualControlsState } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { IntroSplash } from './components/IntroSplash';
import {
  CharacterSwitchModal,
  GameOverModal,
  MultiplayerModal,
  PauseModal,
  SettingsModal,
  TermsModal,
} from './components/Modals';
import { CareerStats, TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { TutorialCoach } from './components/TutorialCoach';
import { TutorialModal } from './components/TutorialModal';
import {
  advanceTutorialProgress,
  createInitialTutorialProgress,
  TutorialProgressState,
} from './game/tutorial';
import { soundEngine } from './game/audio';
import { CHARACTERS } from './game/characters';
import { CGSDK, CrazyGamesUser } from './game/cgsdk';
import { multiplayer } from './game/network';
import {
  calculateRankedMatchOutcome,
  DEFAULT_RANKED_PROFILE,
  getRankTierForRating,
} from './game/ranking';
import {
  CharacterId,
  GameMode,
  GameScreenState,
  HUDStateSnapshot,
  MatchSettings,
  MultiplayerMatchType,
  RankedMatchOutcome,
  RankedProfile,
  RoomRosterMember,
  UserPreferences,
} from './game/types';

const PREFS_STORAGE_KEY = 'gn_studios_prefs_v1';
const STATS_STORAGE_KEY = 'gn_studios_stats_v1';
const RANK_STORAGE_KEY = 'gn_studios_rank_v1';
const TERMS_STORAGE_KEY = 'gn_studios_terms_v1';

const INITIAL_SETTINGS: MatchSettings = {
  mode: 'quick',
  matchType: 'ranked',
  difficulty: 'pro',
  pointsPerSet: 11,
  setsToWin: 2,
  selectedCharacter: 'kaelen',
  p2Character: 'soren',
  bonusAuraUnlocked: false,
};

const INITIAL_PREFS: UserPreferences = {
  muted: false,
  volume: 0.7,
  cameraShakeEnabled: true,
  showTouchControls: 'auto',
  showFps: false,
};

const INITIAL_STATS: CareerStats = {
  peakSpikeKmh: 0,
  matchesWon: 0,
  matchesPlayed: 0,
};

const EMPTY_PERF = {
  spikes: 0,
  firstImpacts: 0,
  killBlocks: 0,
  digs: 0,
  totalPoints: 0,
};

const INITIAL_HUD: HUDStateSnapshot = {
  screen: 'title',
  mode: 'quick',
  matchType: 'casual',
  difficulty: 'pro',
  phase: 'pre_serve',
  leftScore: 0,
  rightScore: 0,
  leftSets: 0,
  rightSets: 0,
  pointsPerSet: 11,
  setsToWin: 2,
  leftTeamName: CHARACTERS.kaelen.teamName,
  rightTeamName: 'Crimson Fang',
  leftSpecialMeter: 45,
  rightSpecialMeter: 35,
  activeCharacterId: 'kaelen',
  p2CharacterId: 'soren',
  spikeSpeedKmh: 0,
  contactHeightM: 0,
  peakSpikeSpeedKmh: 0,
  isChanceBall: false,
  lastCallout: '',
  servingTeam: 'left',
  winner: null,
  canFirstImpact: false,
  hasReplayBuffer: false,
  isSlowMoReplay: false,
  fps: 60,
  roomCode: null,
  onlineRole: null,
  onlineSlot: 0,
  onlineHumanCount: 1,
  onlinePeerConnected: false,
  leftPerf: { ...EMPTY_PERF },
  rightPerf: { ...EMPTY_PERF },
};

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = CGSDK.getData(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

const GRADE_ORDER: Array<'S+' | 'S' | 'A' | 'B' | 'C'> = ['C', 'B', 'A', 'S', 'S+'];

export default function App() {
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isAutostart = searchParams?.get('autostart') === '1';
  const urlInviteRoom = searchParams?.get('room')?.trim().toUpperCase() || null;

  const [showIntro, setShowIntro] = useState<boolean>(!isAutostart && !urlInviteRoom);
  const [termsAccepted, setTermsAccepted] = useState<boolean>(() => {
    if (isAutostart) return true;
    return CGSDK.getData(TERMS_STORAGE_KEY) === 'accepted';
  });
  const [showTermsModal, setShowTermsModal] = useState<boolean>(false);

  const [screen, setScreen] = useState<GameScreenState>(isAutostart ? 'playing' : 'title');
  const [settings, setSettings] = useState<MatchSettings>(INITIAL_SETTINGS);
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    loadStoredJson(PREFS_STORAGE_KEY, INITIAL_PREFS)
  );
  const [careerStats, setCareerStats] = useState<CareerStats>(() =>
    loadStoredJson(STATS_STORAGE_KEY, INITIAL_STATS)
  );
  const [rankedProfile, setRankedProfile] = useState<RankedProfile>(() =>
    loadStoredJson(RANK_STORAGE_KEY, DEFAULT_RANKED_PROFILE)
  );
  const [rankedOutcome, setRankedOutcome] = useState<RankedMatchOutcome | null>(null);
  const [hud, setHud] = useState<HUDStateSnapshot>(INITIAL_HUD);

  const [cgUser, setCgUser] = useState<CrazyGamesUser | null>(null);
  const [userAccountAvailable, setUserAccountAvailable] = useState(false);

  const [isTimeoutPause, setIsTimeoutPause] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCharSwitch, setShowCharSwitch] = useState(false);
  const [showMultiplayer, setShowMultiplayer] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showGuidedCoach, setShowGuidedCoach] = useState(false);
  const [tutorialProgress, setTutorialProgress] = useState<TutorialProgressState>(() =>
    createInitialTutorialProgress()
  );
  const pausedByTutorialRef = useRef(false);

  // Online 3v3 Room UI state (6-player capable)
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [onlineRole, setOnlineRole] = useState<'host' | 'guest' | null>(null);
  const [mySlot, setMySlot] = useState<number>(0);
  const [roster, setRoster] = useState<RoomRosterMember[]>([]);
  const [onlineMatchType, setOnlineMatchType] = useState<MultiplayerMatchType>('ranked');
  const [peerConnected, setPeerConnected] = useState(false);
  const [netError, setNetError] = useState<string | null>(null);
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);

  const controllerRef = useRef<GameControllerHandle | null>(null);
  const virtualControlsRef = useRef<VirtualControlsState>({
    moveX: 0,
    moveZ: 0,
    jumpHeld: false,
    jumpQueued: false,
    spikeQueued: false,
    receiveQueued: false,
    slideQueued: false,
    firstImpactQueued: false,
  });

  // Sync document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = showIntro ? 'intro' : screen;
  }, [screen, showIntro]);

  // Persist user preferences via CGSDK.setData (with localStorage fallback)
  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      CGSDK.setData(PREFS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Detect coarse pointer / touch device for auto mobile controls
  useEffect(() => {
    const checkTouch = () => {
      const coarse =
        window.matchMedia?.('(pointer: coarse)').matches ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth < 820;
      setIsCoarsePointer(coarse);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const startMatch = useCallback(
    (mode: GameMode, overrideSettings?: Partial<MatchSettings>) => {
      const merged: MatchSettings = { ...settings, ...overrideSettings, mode };
      setSettings(merged);
      setRankedOutcome(null);
      setShowMultiplayer(false);
      setShowSettings(false);
      setShowCharSwitch(false);
      setShowTutorial(false);
      if (mode !== 'lab') {
        setShowGuidedCoach(false);
      }
      setIsTimeoutPause(false);

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }

      CGSDK.clearAllBanners();
      CGSDK.hideInviteButton();
      soundEngine.unlock();
      soundEngine.play('click');
      controllerRef.current?.startMatch(merged);
      setScreen('playing');
      CGSDK.gameplayStart();
    },
    [settings]
  );

  const handleOpenTutorial = useCallback(() => {
    if (screen === 'playing') {
      pausedByTutorialRef.current = true;
      setScreen('paused');
      CGSDK.gameplayStop();
    } else {
      pausedByTutorialRef.current = false;
    }
    setShowTutorial(true);
  }, [screen]);

  const handleCloseTutorial = useCallback(() => {
    setShowTutorial(false);
    if (pausedByTutorialRef.current) {
      pausedByTutorialRef.current = false;
      setScreen('playing');
      CGSDK.gameplayStart();
    }
  }, []);

  const handleStartGuidedTutorial = useCallback(() => {
    pausedByTutorialRef.current = false;
    setTutorialProgress(createInitialTutorialProgress());
    setShowGuidedCoach(true);
    startMatch('lab');
  }, [startMatch]);

  const handleTutorialEvent = useCallback(
    (ev: {
      moved?: boolean;
      receivedOrSlid?: boolean;
      spiked?: boolean;
      firstImpactUsed?: boolean;
    }) => {
      setTutorialProgress((prev) => advanceTutorialProgress(prev, ev));
    },
    []
  );

  const buildJoinMeta = useCallback(
    (mt?: MultiplayerMatchType) => {
      const tier = getRankTierForRating(rankedProfile.rating);
      return {
        name: cgUser?.username || 'Striker',
        charId: settings.selectedCharacter,
        rankLabel: tier.label,
        rating: rankedProfile.rating,
        matchType: mt ?? settings.matchType,
      };
    },
    [cgUser, rankedProfile.rating, settings.selectedCharacter, settings.matchType]
  );

  const bindRoomListeners = useCallback(() => {
    multiplayer.setRoomCallbacks({
      onRoomCreated: (code, r, mt) => {
        setRoomCode(code);
        setOnlineRole('host');
        setMySlot(0);
        setRoster(r);
        setOnlineMatchType(mt);
        setPeerConnected(r.length > 1);
        CGSDK.showInviteButton(code);
      },
      onRoomJoined: (joinedCode, slot, r, mt) => {
        setRoomCode(joinedCode);
        setOnlineRole('guest');
        setMySlot(slot);
        setRoster(r);
        setOnlineMatchType(mt);
        setPeerConnected(true);
      },
      onRosterUpdate: (r, mt) => {
        setRoster(r);
        setOnlineMatchType(mt);
        setPeerConnected(r.length > 1);
      },
      onSlotAssigned: (slot) => {
        setMySlot(slot);
      },
      onHostMigrated: (newSlot) => {
        setOnlineRole('host');
        setMySlot(newSlot);
      },
      onStartMatch: (mt) => {
        startMatch('online', { matchType: mt });
      },
      onPeerLeft: () => {
        setPeerConnected(multiplayer.roster.length > 1);
      },
      onError: (msg) => setNetError(msg),
    });
  }, [startMatch]);

  // Room callbacks wired safely without clobbering GameCanvas simulation callbacks
  const handleJoinOnlineRoom = useCallback(
    async (code: string) => {
      setNetError(null);
      bindRoomListeners();
      await multiplayer.joinRoom(code, buildJoinMeta());
    },
    [bindRoomListeners, buildJoinMeta]
  );

  const handleJoinRef = useRef(handleJoinOnlineRoom);
  handleJoinRef.current = handleJoinOnlineRoom;
  const handleCreateRef = useRef<(mt: MultiplayerMatchType) => Promise<void>>(async () => {});
  const autoJoinedInviteRef = useRef(false);

  // Initialize CrazyGames SDK v3 (all modules) & visibilitychange audio sync
  useEffect(() => {
    let cleanupAuth = () => {};
    let cancelled = false;
    CGSDK.init().then(async () => {
      if (cancelled) return;
      CGSDK.loadingStop();

      const storedTerms = CGSDK.getData(TERMS_STORAGE_KEY);
      if (storedTerms === 'accepted') {
        setTermsAccepted(true);
      }
      setPreferences(loadStoredJson(PREFS_STORAGE_KEY, INITIAL_PREFS));
      setCareerStats(loadStoredJson(STATS_STORAGE_KEY, INITIAL_STATS));
      setRankedProfile(loadStoredJson(RANK_STORAGE_KEY, DEFAULT_RANKED_PROFILE));

      setUserAccountAvailable(CGSDK.isUserAccountAvailable());
      const user = await CGSDK.getUser();
      if (cancelled) return;
      if (user) setCgUser(user);
      cleanupAuth = CGSDK.addAuthListener((updated) => setCgUser(updated));

      if (isAutostart) {
        CGSDK.gameplayStart();
      } else if (!autoJoinedInviteRef.current) {
        const inviteRoom = CGSDK.getInviteRoomId();
        if (inviteRoom) {
          autoJoinedInviteRef.current = true;
          setShowIntro(false);
          setShowMultiplayer(true);
          handleJoinRef.current(inviteRoom);
        } else if (CGSDK.isInstantMultiplayer()) {
          autoJoinedInviteRef.current = true;
          setShowIntro(false);
          setShowMultiplayer(true);
          handleCreateRef.current('ranked');
        }
      }
    });

    const handleVisibility = () => {
      soundEngine.setHiddenMuted(document.hidden);
      if (document.hidden) {
        CGSDK.gameplayStop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      cleanupAuth();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isAutostart]);

  // Apply volume & mute preferences
  useEffect(() => {
    soundEngine.setMuted(preferences.muted);
    soundEngine.setVolume(preferences.volume);
  }, [preferences.muted, preferences.volume]);

  // Prompt first-time Terms & Conditions modal after intro finishes
  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
    if (!termsAccepted) {
      setShowTermsModal(true);
    }
  }, [termsAccepted]);

  const handleAcceptTerms = useCallback(() => {
    setTermsAccepted(true);
    setShowTermsModal(false);
    CGSDK.setData(TERMS_STORAGE_KEY, 'accepted');
    soundEngine.unlock();
    soundEngine.play('click');
  }, []);

  useEffect(() => {
    if (
      showIntro ||
      showTermsModal ||
      showTutorial ||
      screen !== 'title' ||
      showMultiplayer ||
      showSettings
    ) {
      return;
    }
    const onTitleKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        startMatch(settings.mode);
      }
    };
    window.addEventListener('keydown', onTitleKey);
    return () => window.removeEventListener('keydown', onTitleKey);
  }, [
    showIntro,
    showTermsModal,
    showTutorial,
    screen,
    showMultiplayer,
    showSettings,
    settings.mode,
    startMatch,
  ]);

  // Transition to gameover modal & persist career + ranked stats when match ends
  useEffect(() => {
    if (screen === 'playing' && hud.phase === 'match_over' && hud.winner) {
      const mySide: 'left' | 'right' =
        hud.mode === 'online' && typeof hud.onlineSlot === 'number' && hud.onlineSlot % 2 === 1
          ? 'right'
          : 'left';
      const didWin = hud.winner === mySide;
      const peak = hud.peakSpikeSpeedKmh;

      setCareerStats((prev) => {
        const next: CareerStats = {
          peakSpikeKmh: Math.max(prev.peakSpikeKmh, peak),
          matchesWon: prev.matchesWon + (didWin ? 1 : 0),
          matchesPlayed: prev.matchesPlayed + 1,
        };
        CGSDK.setData(STATS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });

      if (hud.mode === 'online' && hud.matchType === 'ranked') {
        const myPerf = mySide === 'left' ? hud.leftPerf : hud.rightPerf;
        const oppPerf = mySide === 'left' ? hud.rightPerf : hud.leftPerf;
        const oppRatings = multiplayer.roster
          .filter((m) => (m.slot % 2 === 1 ? 'right' : 'left') !== mySide)
          .map((m) => m.rating);
        const oppAvgRating =
          oppRatings.length > 0
            ? Math.round(oppRatings.reduce((a, b) => a + b, 0) / oppRatings.length)
            : rankedProfile.rating;

        const outcome = calculateRankedMatchOutcome({
          currentRating: rankedProfile.rating,
          opponentAvgRating: oppAvgRating,
          won: didWin,
          myPerf,
          oppPerf,
          peakSpikeKmh: peak,
          winStreak: rankedProfile.winStreak,
        });
        setRankedOutcome(outcome);

        setRankedProfile((prev) => {
          const bestIdx = Math.max(
            GRADE_ORDER.indexOf(prev.bestGrade),
            GRADE_ORDER.indexOf(outcome.grade)
          );
          const next: RankedProfile = {
            rating: outcome.newRating,
            peakRating: Math.max(prev.peakRating, outcome.newRating),
            rankedWins: prev.rankedWins + (didWin ? 1 : 0),
            rankedLosses: prev.rankedLosses + (didWin ? 0 : 1),
            rankedMatches: prev.rankedMatches + 1,
            winStreak: didWin ? prev.winStreak + 1 : 0,
            bestGrade: GRADE_ORDER[bestIdx] || outcome.grade,
            history: [
              {
                won: didWin,
                rpDelta: outcome.rpDelta,
                grade: outcome.grade,
                peakSpikeKmh: peak,
                timestamp: Date.now(),
              },
              ...prev.history,
            ].slice(0, 8),
          };
          CGSDK.setData(RANK_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
      } else {
        setRankedOutcome(null);
      }

      const t = window.setTimeout(() => {
        setScreen('gameover');
        CGSDK.gameplayStop();
      }, 650);
      return () => window.clearTimeout(t);
    }
  }, [
    screen,
    hud.phase,
    hud.winner,
    hud.mode,
    hud.matchType,
    hud.onlineSlot,
    hud.leftPerf,
    hud.rightPerf,
    hud.peakSpikeSpeedKmh,
    rankedProfile.rating,
    rankedProfile.winStreak,
  ]);

  const handlePauseToggle = useCallback(() => {
    setScreen((prev) => {
      if (prev === 'playing') {
        setIsTimeoutPause(false);
        CGSDK.gameplayStop();
        return 'paused';
      }
      if (prev === 'paused') {
        CGSDK.gameplayStart();
        return 'playing';
      }
      return prev;
    });
  }, []);

  const handleTimeOut = useCallback(() => {
    setIsTimeoutPause(true);
    setScreen('paused');
    CGSDK.gameplayStop();
    soundEngine.play('whistle', 0.8);
  }, []);

  const handleReturnToTitle = useCallback(() => {
    multiplayer.disconnect();
    setRoomCode(null);
    setOnlineRole(null);
    setMySlot(0);
    setRoster([]);
    setPeerConnected(false);
    setShowGuidedCoach(false);
    setShowTutorial(false);
    CGSDK.hideInviteButton();
    CGSDK.clearAllBanners();
    CGSDK.gameplayStop();
    controllerRef.current?.setScreen('title');
    setScreen('title');
  }, []);

  const handlePlayAgain = useCallback(async () => {
    await CGSDK.requestAd('midgame');
    startMatch(settings.mode);
  }, [settings.mode, startMatch]);

  const handleRewardedAura = useCallback(async () => {
    const granted = await CGSDK.requestAd('rewarded');
    if (granted) {
      startMatch(settings.mode, { bonusAuraUnlocked: true });
    } else {
      startMatch(settings.mode);
    }
  }, [settings.mode, startMatch]);

  const handleCreateOnlineRoom = async (mt: MultiplayerMatchType) => {
    setNetError(null);
    setOnlineMatchType(mt);
    bindRoomListeners();
    await multiplayer.createRoom(buildJoinMeta(mt));
  };
  handleCreateRef.current = handleCreateOnlineRoom;

  const handleStartOnlineMatch = () => {
    if (onlineRole === 'host') {
      multiplayer.sendStartMatch();
    }
    startMatch('online', { matchType: onlineMatchType });
  };

  const handleLoginUser = async () => {
    const user = await CGSDK.promptLogin();
    if (user) {
      setCgUser(user);
    }
  };

  const touchControlsVisible =
    screen === 'playing' &&
    !showIntro &&
    (preferences.showTouchControls === 'always' ||
      (preferences.showTouchControls === 'auto' && isCoarsePointer));

  const activeChar = CHARACTERS[hud.activeCharacterId];
  const isRightSidePlayer =
    hud.mode === 'online' && typeof hud.onlineSlot === 'number' && hud.onlineSlot % 2 === 1;
  const activeMeter = isRightSidePlayer ? hud.rightSpecialMeter : hud.leftSpecialMeter;

  return (
    <main className="relative w-full h-dvh overflow-hidden bg-[#090d16]">
      {/* Isolated 60FPS Canvas Layer */}
      <GameCanvas
        screen={screen}
        pauseBackground={
          showIntro || showTermsModal || showSettings || showMultiplayer || showTutorial
        }
        settings={settings}
        preferences={preferences}
        virtualControlsRef={virtualControlsRef}
        controllerRef={controllerRef}
        onHudUpdate={setHud}
        onPauseToggle={handlePauseToggle}
        onTutorialEvent={handleTutorialEvent}
      />

      {/* GN Studios Intro Splash */}
      {showIntro && <IntroSplash onComplete={handleIntroComplete} />}

      {/* Title Screen */}
      {!showIntro && screen === 'title' && (
        <TitleScreen
          settings={settings}
          muted={preferences.muted}
          careerStats={careerStats}
          rankedProfile={rankedProfile}
          cgUser={cgUser}
          userAccountAvailable={userAccountAvailable}
          onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onStartMode={(mode) => startMatch(mode)}
          onOpenMultiplayer={() => setShowMultiplayer(true)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenTutorial={handleOpenTutorial}
          onOpenTerms={() => setShowTermsModal(true)}
          onLoginUser={handleLoginUser}
          onToggleMute={() => updatePreferences({ muted: !preferences.muted })}
        />
      )}

      {/* Active Gameplay HUD */}
      {!showIntro && (screen === 'playing' || screen === 'paused') && (
        <GameHUD
          hud={hud}
          muted={preferences.muted}
          showFps={preferences.showFps}
          onSwitchCharacter={() => setShowCharSwitch(true)}
          onTimeOut={handleTimeOut}
          onPause={handlePauseToggle}
          onOpenSettings={() => setShowSettings(true)}
          onOpenTutorial={handleOpenTutorial}
          onToggleMute={() => updatePreferences({ muted: !preferences.muted })}
          onTriggerLabToss={() => controllerRef.current?.triggerLabToss()}
          onToggleReplay={() => controllerRef.current?.toggleReplaySlowMo()}
          onTriggerFirstImpact={() => controllerRef.current?.triggerFirstImpactNow()}
        />
      )}

      {/* Interactive Guided Tutorial Coach Overlay */}
      {!showIntro &&
        screen === 'playing' &&
        showGuidedCoach &&
        !showTutorial &&
        !showSettings &&
        !showCharSwitch && (
          <TutorialCoach
            progress={tutorialProgress}
            onLaunchQuickMatch={() => startMatch('quick')}
            onOpenFullGuide={handleOpenTutorial}
            onDismiss={() => setShowGuidedCoach(false)}
          />
        )}

      {/* Mobile / Touch Controls */}
      <TouchControls
        visible={touchControlsVisible}
        mode={hud.mode}
        specialReady={activeMeter >= 100}
        auraColor={activeChar.auraColor}
        virtualControlsRef={virtualControlsRef}
      />

      {/* Modals */}
      {screen === 'paused' &&
        !showSettings &&
        !showCharSwitch &&
        !showTermsModal &&
        !showTutorial && (
          <PauseModal
            isTimeout={isTimeoutPause}
            onResume={() => {
              setScreen('playing');
              CGSDK.gameplayStart();
            }}
            onRestart={() => startMatch(settings.mode)}
            onReturnTitle={handleReturnToTitle}
            onOpenSettings={() => setShowSettings(true)}
            onOpenTutorial={handleOpenTutorial}
          />
        )}

      {screen === 'gameover' && (
        <GameOverModal
          hud={hud}
          rankedOutcome={rankedOutcome}
          onPlayAgain={handlePlayAgain}
          onRewardedAura={handleRewardedAura}
          onReturnTitle={handleReturnToTitle}
        />
      )}

      {showCharSwitch && (
        <CharacterSwitchModal
          currentId={hud.activeCharacterId}
          onSelect={(cid: CharacterId) => {
            setSettings((prev) => ({ ...prev, selectedCharacter: cid }));
            controllerRef.current?.switchCharacter(cid);
          }}
          onClose={() => setShowCharSwitch(false)}
        />
      )}

      {showMultiplayer && (
        <MultiplayerModal
          settings={settings}
          rankedProfile={rankedProfile}
          roomCode={roomCode}
          role={onlineRole}
          mySlot={mySlot}
          roster={roster}
          onlineMatchType={onlineMatchType}
          peerConnected={peerConnected}
          errorMsg={netError}
          onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onStartLocal2P={() => startMatch('local_2p', { matchType: 'casual' })}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onSelectSlot={(slot) => multiplayer.selectSlot(slot)}
          onSetOnlineMatchType={(mt) => {
            setOnlineMatchType(mt);
            setSettings((prev) => ({ ...prev, matchType: mt }));
            multiplayer.setMatchType(mt);
          }}
          onStartOnlineMatch={handleStartOnlineMatch}
          onClose={() => {
            setShowMultiplayer(false);
            CGSDK.hideInviteButton();
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          preferences={preferences}
          onUpdate={updatePreferences}
          onOpenTerms={() => setShowTermsModal(true)}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showTermsModal && (
        <TermsModal
          accepted={termsAccepted}
          onAccept={handleAcceptTerms}
          onClose={() => setShowTermsModal(false)}
        />
      )}

      {showTutorial && (
        <TutorialModal
          inMatch={screen === 'playing' || screen === 'paused'}
          onStartGuidedPractice={handleStartGuidedTutorial}
          onClose={handleCloseTutorial}
        />
      )}
    </main>
  );
}
