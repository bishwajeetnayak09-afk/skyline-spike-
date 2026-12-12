import { soundEngine } from './audio';

export interface CrazyGamesUser {
  username: string;
  profilePictureUrl: string;
}

interface CrazyGamesV3SDK {
  init: () => Promise<void>;
  environment?: string;
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    inviteLink?: (params: Record<string, string>) => string;
    showInviteButton?: (params: Record<string, string>) => string;
    hideInviteButton?: () => void;
    getInviteParam?: (key: string) => string | null;
    isInstantMultiplayer?: boolean;
    settings?: {
      muteAudio?: boolean;
      disableChat?: boolean;
    };
    addSettingsChangeListener?: (cb: (settings: { muteAudio?: boolean; disableChat?: boolean }) => void) => void;
    removeSettingsChangeListener?: (cb: (settings: { muteAudio?: boolean; disableChat?: boolean }) => void) => void;
  };
  ad?: {
    requestAd?: (
      type: 'midgame' | 'rewarded',
      callbacks?: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (error: unknown) => void;
      }
    ) => void;
    hasAdblock?: () => Promise<boolean>;
  };
  banner?: {
    requestBanner?: (opts: { id: string; width: number; height: number }) => Promise<void>;
    requestResponsiveBanner?: (containerId: string) => Promise<void>;
    clearBanner?: (containerId: string) => void;
    clearAllBanners?: () => void;
  };
  user?: {
    isUserAccountAvailable?: boolean;
    getUser?: () => Promise<CrazyGamesUser | null>;
    showAuthPrompt?: () => Promise<CrazyGamesUser | null>;
    addAuthListener?: (cb: (user: CrazyGamesUser | null) => void) => void;
    removeAuthListener?: (cb: (user: CrazyGamesUser | null) => void) => void;
    getUserToken?: () => Promise<string>;
  };
  data?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
    removeItem?: (key: string) => void;
    clear?: () => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesV3SDK;
    };
  }
}

class CrazyGamesWrapper {
  private initPromise: Promise<void> | null = null;
  private initialized = false;
  private isPlaying = false;
  private activeEnv = 'standalone';
  private adblockDetected = false;
  private portalMuteListenerAttached = false;

  public init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      try {
        // Wait briefly if deferred script is still downloading (up to 1.5s)
        let waited = 0;
        while (!window.CrazyGames?.SDK && waited < 1500) {
          await new Promise((r) => setTimeout(r, 50));
          waited += 50;
        }
        const sdk = window.CrazyGames?.SDK;
        if (!sdk) {
          this.initialized = true;
          return;
        }
        await sdk.init();
        this.activeEnv = sdk.environment || 'disabled';
        this.initialized = true;

        if (this.isSdkUsable()) {
          sdk.game?.loadingStart?.();

          // Sync CrazyGames portal audio mute setting
          if (sdk.game?.settings?.muteAudio) {
            soundEngine.setMuted(true);
          }
          if (!this.portalMuteListenerAttached && sdk.game?.addSettingsChangeListener) {
            this.portalMuteListenerAttached = true;
            sdk.game.addSettingsChangeListener((newSettings) => {
              if (typeof newSettings.muteAudio === 'boolean') {
                soundEngine.setMuted(newSettings.muteAudio);
              }
            });
          }

          // Check adblock status safely
          if (sdk.ad?.hasAdblock) {
            sdk.ad
              .hasAdblock()
              .then((blocked) => {
                this.adblockDetected = Boolean(blocked);
              })
              .catch(() => {});
          }
        }
      } catch {
        this.initialized = true;
        this.activeEnv = 'disabled';
      }
    })();
    return this.initPromise;
  }

  private isSdkUsable(): boolean {
    if (!this.initialized) return false;
    const sdk = window.CrazyGames?.SDK;
    if (!sdk) return false;
    return Boolean(sdk.environment && sdk.environment !== 'disabled');
  }

  // --- Game Module ---
  public loadingStop() {
    const run = () => {
      try {
        if (this.isSdkUsable()) {
          window.CrazyGames?.SDK?.game?.loadingStop?.();
        }
      } catch {
        // Safe no-op
      }
    };
    if (this.initialized) run();
    else this.init().then(run);
  }

  public gameplayStart() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    const run = () => {
      try {
        if (this.isPlaying && this.isSdkUsable()) {
          window.CrazyGames?.SDK?.game?.gameplayStart?.();
        }
      } catch {
        // Safe no-op
      }
    };
    if (this.initialized) run();
    else this.init().then(run);
  }

  public gameplayStop() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    const run = () => {
      try {
        if (!this.isPlaying && this.isSdkUsable()) {
          window.CrazyGames?.SDK?.game?.gameplayStop?.();
        }
      } catch {
        // Safe no-op
      }
    };
    if (this.initialized) run();
    else this.init().then(run);
  }

  public happytime() {
    const run = () => {
      try {
        if (this.isSdkUsable()) {
          window.CrazyGames?.SDK?.game?.happytime?.();
        }
      } catch {
        // Safe no-op
      }
    };
    if (this.initialized) run();
    else this.init().then(run);
  }

  public createInviteLink(roomId: string): string {
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.game?.inviteLink) {
        return sdk.game.inviteLink({ roomId });
      }
    } catch {
      // Fallback URL below
    }
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomId);
    return url.toString();
  }

  public showInviteButton(roomId: string) {
    try {
      if (this.isSdkUsable()) {
        window.CrazyGames?.SDK?.game?.showInviteButton?.({ roomId });
      }
    } catch {
      // Safe no-op
    }
  }

  public hideInviteButton() {
    try {
      if (this.isSdkUsable()) {
        window.CrazyGames?.SDK?.game?.hideInviteButton?.();
      }
    } catch {
      // Safe no-op
    }
  }

  public getInviteRoomId(): string | null {
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.game?.getInviteParam) {
        const param = sdk.game.getInviteParam('roomId');
        if (param) return param.toUpperCase();
      }
    } catch {
      // Fallback to URL query param
    }
    try {
      const urlParam = new URLSearchParams(window.location.search).get('room');
      return urlParam ? urlParam.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  }

  public isInstantMultiplayer(): boolean {
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.game?.isInstantMultiplayer === true) {
        return true;
      }
    } catch {
      // Safe fallback
    }
    try {
      return new URLSearchParams(window.location.search).get('instantMultiplayer') === 'true';
    } catch {
      return false;
    }
  }

  // --- Ad & Banner Modules ---
  public async requestAd(type: 'midgame' | 'rewarded'): Promise<boolean> {
    await this.init();
    return new Promise((resolve) => {
      try {
        const sdk = window.CrazyGames?.SDK;
        if (!this.isSdkUsable() || !sdk?.ad?.requestAd) {
          resolve(type === 'rewarded');
          return;
        }
        let settled = false;
        const finish = (rewardGranted: boolean) => {
          if (settled) return;
          settled = true;
          soundEngine.setAdMuted(false);
          resolve(rewardGranted);
        };

        sdk.ad.requestAd(type, {
          adStarted: () => {
            soundEngine.setAdMuted(true);
            this.gameplayStop();
          },
          adFinished: () => {
            finish(true);
          },
          adError: () => {
            finish(false);
          },
        });
      } catch {
        soundEngine.setAdMuted(false);
        resolve(false);
      }
    });
  }

  public async requestResponsiveBanner(containerId: string): Promise<void> {
    await this.init();
    try {
      if (this.isSdkUsable() && window.CrazyGames?.SDK?.banner?.requestResponsiveBanner) {
        await window.CrazyGames.SDK.banner.requestResponsiveBanner(containerId);
      }
    } catch {
      // Safe no-op outside CrazyGames portal
    }
  }

  public async requestFixedBanner(id: string, width: number, height: number): Promise<void> {
    await this.init();
    try {
      if (this.isSdkUsable() && window.CrazyGames?.SDK?.banner?.requestBanner) {
        await window.CrazyGames.SDK.banner.requestBanner({ id, width, height });
      }
    } catch {
      // Safe no-op outside CrazyGames portal
    }
  }

  public clearBanner(containerId: string) {
    try {
      if (this.isSdkUsable()) {
        window.CrazyGames?.SDK?.banner?.clearBanner?.(containerId);
      }
    } catch {
      // Safe no-op
    }
  }

  public clearAllBanners() {
    try {
      if (this.isSdkUsable()) {
        window.CrazyGames?.SDK?.banner?.clearAllBanners?.();
      }
    } catch {
      // Safe no-op
    }
  }

  // --- User Module ---
  public isUserAccountAvailable(): boolean {
    try {
      return Boolean(this.isSdkUsable() && window.CrazyGames?.SDK?.user?.isUserAccountAvailable);
    } catch {
      return false;
    }
  }

  public async getUser(): Promise<CrazyGamesUser | null> {
    await this.init();
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.user?.isUserAccountAvailable && sdk.user.getUser) {
        return await sdk.user.getUser();
      }
    } catch {
      // Safe no-op
    }
    return null;
  }

  public async promptLogin(): Promise<CrazyGamesUser | null> {
    await this.init();
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.user?.isUserAccountAvailable && sdk.user.showAuthPrompt) {
        return await sdk.user.showAuthPrompt();
      }
    } catch {
      // User cancelled or unavailable
    }
    return null;
  }

  public async getUserToken(): Promise<string | null> {
    await this.init();
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.user?.isUserAccountAvailable && sdk.user.getUserToken) {
        return await sdk.user.getUserToken();
      }
    } catch {
      // Safe no-op
    }
    return null;
  }

  public addAuthListener(cb: (user: CrazyGamesUser | null) => void): () => void {
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.user?.addAuthListener) {
        sdk.user.addAuthListener(cb);
        return () => {
          try {
            sdk.user?.removeAuthListener?.(cb);
          } catch {
            // Ignore cleanup failure
          }
        };
      }
    } catch {
      // Safe no-op
    }
    return () => {};
  }

  // --- Data Module (CrazyGames Cloud/Data with localStorage fallback) ---
  public getData(key: string): string | null {
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.data?.getItem) {
        return sdk.data.getItem(key);
      }
    } catch {
      // Fallback to localStorage
    }
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  public setData(key: string, value: string): void {
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.data?.setItem) {
        sdk.data.setItem(key, value);
        return;
      }
    } catch {
      // Fallback to localStorage
    }
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore quota errors
    }
  }

  public removeData(key: string): void {
    try {
      const sdk = window.CrazyGames?.SDK;
      if (this.isSdkUsable() && sdk?.data?.removeItem) {
        sdk.data.removeItem(key);
        return;
      }
    } catch {
      // Fallback to localStorage
    }
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  }

  public getEnvironment(): string {
    return this.activeEnv;
  }

  public hasAdblock(): boolean {
    return this.adblockDetected;
  }
}

export const CGSDK = new CrazyGamesWrapper();
