export interface TutorialProgressState {
  moved: boolean;
  receivedOrSlid: boolean;
  spiked: boolean;
  firstImpactUsed: boolean;
}

export interface TutorialStepDef {
  key: keyof TutorialProgressState;
  title: string;
  controlHint: string;
  done: boolean;
}

export function createInitialTutorialProgress(): TutorialProgressState {
  return {
    moved: false,
    receivedOrSlid: false,
    spiked: false,
    firstImpactUsed: false,
  };
}

export function advanceTutorialProgress(
  prev: TutorialProgressState,
  event: {
    moved?: boolean;
    receivedOrSlid?: boolean;
    spiked?: boolean;
    firstImpactUsed?: boolean;
  }
): TutorialProgressState {
  const next: TutorialProgressState = {
    moved: prev.moved || Boolean(event.moved),
    receivedOrSlid: prev.receivedOrSlid || Boolean(event.receivedOrSlid),
    spiked: prev.spiked || Boolean(event.spiked),
    firstImpactUsed: prev.firstImpactUsed || Boolean(event.firstImpactUsed),
  };

  if (
    next.moved === prev.moved &&
    next.receivedOrSlid === prev.receivedOrSlid &&
    next.spiked === prev.spiked &&
    next.firstImpactUsed === prev.firstImpactUsed
  ) {
    return prev;
  }
  return next;
}

export function getTutorialChecklist(state: TutorialProgressState): {
  steps: TutorialStepDef[];
  completedCount: number;
  allComplete: boolean;
} {
  const steps: TutorialStepDef[] = [
    {
      key: 'moved',
      title: '1. Position on Court',
      controlHint: 'A/D, Arrows, or Left Joystick',
      done: state.moved,
    },
    {
      key: 'receivedOrSlid',
      title: '2. Dig / Slide Save',
      controlHint: 'Press S, K, X, or Slide / Receive',
      done: state.receivedOrSlid,
    },
    {
      key: 'spiked',
      title: '3. Jump & Spike Ball',
      controlHint: 'Space/W Jump + J/Z/Click Spike',
      done: state.spiked,
    },
    {
      key: 'firstImpactUsed',
      title: '4. Unleash First Impact',
      controlHint: 'At 100% meter: Jump + L, C, or Impact',
      done: state.firstImpactUsed,
    },
  ];
  const completedCount = steps.filter((s) => s.done).length;
  return {
    steps,
    completedCount,
    allComplete: completedCount === steps.length,
  };
}
