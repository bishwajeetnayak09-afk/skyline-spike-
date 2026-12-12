import {
  CharacterId,
  MultiplayerMatchType,
  PlayerInput,
  RoomRosterMember,
  SimState,
} from './types';

export interface NetworkCallbacks {
  onRoomCreated?: (roomCode: string, roster: RoomRosterMember[], matchType: MultiplayerMatchType) => void;
  onRoomJoined?: (roomCode: string, slot: number, roster: RoomRosterMember[], matchType: MultiplayerMatchType) => void;
  onRosterUpdate?: (roster: RoomRosterMember[], matchType: MultiplayerMatchType) => void;
  onSlotAssigned?: (slot: number) => void;
  onHostMigrated?: (newHostSlot: number) => void;
  onPeerJoined?: (slot?: number) => void;
  onPeerLeft?: (slot?: number) => void;
  onRemoteInput?: (slot: number, input: PlayerInput, charId?: CharacterId) => void;
  onRemoteState?: (snapshot: Partial<SimState>) => void;
  onStartMatch?: (matchType: MultiplayerMatchType, roster: RoomRosterMember[]) => void;
  onError?: (msg: string) => void;
}

export interface RoomJoinMeta {
  name: string;
  charId: CharacterId;
  rankLabel: string;
  rating: number;
  matchType?: MultiplayerMatchType;
}

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private wsConnectingPromise: Promise<boolean> | null = null;
  private bc: BroadcastChannel | null = null;
  private rtcPeer: RTCPeerConnection | null = null;
  private rtcChannel: RTCDataChannel | null = null;
  private gameCallbacks: NetworkCallbacks = {};
  private roomCallbacks: NetworkCallbacks = {};

  public peerId: string = Math.random().toString(36).slice(2, 10);
  public roomCode: string | null = null;
  public role: 'host' | 'guest' | null = null;
  public mySlot = 0;
  public matchType: MultiplayerMatchType = 'ranked';
  public roster: RoomRosterMember[] = [];
  public peerConnected = false;
  public transport: 'ws' | 'webrtc' | 'broadcast' | 'none' = 'none';

  public setGameCallbacks(cb: NetworkCallbacks) {
    this.gameCallbacks = cb;
  }

  public setRoomCallbacks(cb: NetworkCallbacks) {
    this.roomCallbacks = cb;
  }

  public getHumanCount(): number {
    return Math.max(1, this.roster.length);
  }

  private setupBroadcastFallback(code: string, role: 'host' | 'guest', meta: RoomJoinMeta) {
    if (typeof BroadcastChannel === 'undefined') return;
    this.bc?.close();
    this.bc = new BroadcastChannel(`skyline_spike_${code}`);
    this.transport = 'broadcast';
    this.bc.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg._senderPeerId === this.peerId) return;
      if (role === 'host' && msg.type === 'bc:hello') {
        const used = new Set(this.roster.map((r) => r.slot));
        const openSlot = [1, 2, 3, 4, 5].find((s) => !used.has(s));
        if (openSlot !== undefined) {
          const joinedMember: RoomRosterMember = {
            slot: openSlot,
            peerId: String(msg.peerId),
            name: String(msg.name || `Player ${openSlot + 1}`),
            charId: (msg.charId as CharacterId) || 'soren',
            rankLabel: String(msg.rankLabel || 'Silver II'),
            rating: Number(msg.rating || 1000),
            isHost: false,
          };
          this.roster = [...this.roster.filter((r) => r.peerId !== joinedMember.peerId), joinedMember];
          this.peerConnected = this.roster.length > 1;
          this.bc?.postMessage({
            type: 'bc:welcome',
            targetPeerId: joinedMember.peerId,
            slot: openSlot,
            matchType: this.matchType,
            roster: this.roster,
            _senderPeerId: this.peerId,
          });
          this.handleMessage({
            type: 'room:roster',
            matchType: this.matchType,
            roster: this.roster,
          });
          this.gameCallbacks.onPeerJoined?.(openSlot);
          this.roomCallbacks.onPeerJoined?.(openSlot);
        }
        return;
      }
      if (role === 'guest' && msg.type === 'bc:welcome' && msg.targetPeerId === this.peerId) {
        this.mySlot = Number(msg.slot || 1);
        this.matchType = (msg.matchType as MultiplayerMatchType) || 'ranked';
        this.roster = (msg.roster as RoomRosterMember[]) || [];
        this.peerConnected = true;
        this.roomCallbacks.onRoomJoined?.(code, this.mySlot, this.roster, this.matchType);
        this.gameCallbacks.onRoomJoined?.(code, this.mySlot, this.roster, this.matchType);
        return;
      }
      this.handleMessage(msg);
    };
    if (role === 'guest') {
      this.bc.postMessage({
        type: 'bc:hello',
        peerId: this.peerId,
        name: meta.name,
        charId: meta.charId,
        rankLabel: meta.rankLabel,
        rating: meta.rating,
        _senderPeerId: this.peerId,
      });
    }
  }

  private connectWs(): Promise<boolean> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
    }
    if (this.wsConnectingPromise) {
      return this.wsConnectingPromise;
    }
    this.wsConnectingPromise = new Promise((resolve) => {
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          this.wsConnectingPromise = null;
          resolve(ok);
        };
        const timer = window.setTimeout(() => {
          ws.close();
          finish(false);
        }, 1800);

        ws.onopen = () => {
          window.clearTimeout(timer);
          this.ws = ws;
          this.transport = 'ws';
          finish(true);
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data));
            this.handleMessage(msg);
          } catch {
            // Ignore malformed packets
          }
        };

        ws.onerror = () => {
          window.clearTimeout(timer);
          finish(false);
        };

        ws.onclose = () => {
          if (this.ws === ws) {
            this.ws = null;
            if (this.peerConnected) {
              this.peerConnected = false;
              this.gameCallbacks.onPeerLeft?.();
              this.roomCallbacks.onPeerLeft?.();
            }
          }
        };
      } catch {
        this.wsConnectingPromise = null;
        resolve(false);
      }
    });
    return this.wsConnectingPromise;
  }

  private async startWebRtcHandshake() {
    if (typeof RTCPeerConnection === 'undefined' || !this.role) return;
    // WebRTC 1:1 data channel shortcut when room has 2 players; 3-6 player rooms use WebSocket hub cleanly
    if (this.roster.length > 2) return;
    try {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      this.rtcPeer = pc;

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          this.sendSignal({ type: 'rtc:signal', candidate: ev.candidate });
        }
      };

      if (this.role === 'host') {
        const dc = pc.createDataChannel('volley-sync', { ordered: false, maxRetransmits: 0 });
        this.bindDataChannel(dc);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        this.sendSignal({ type: 'rtc:signal', sdp: pc.localDescription });
      } else {
        pc.ondatachannel = (ev) => {
          this.bindDataChannel(ev.channel);
        };
      }
    } catch {
      // Keep WebSocket relay active seamlessly
    }
  }

  private bindDataChannel(dc: RTCDataChannel) {
    this.rtcChannel = dc;
    dc.onopen = () => {
      this.transport = 'webrtc';
    };
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        this.handleMessage(msg);
      } catch {
        // Ignore
      }
    };
  }

  private async handleRtcSignal(msg: Record<string, unknown>) {
    if (this.roster.length > 2) return;
    if (!this.rtcPeer) {
      await this.startWebRtcHandshake();
    }
    const pc = this.rtcPeer;
    if (!pc) return;

    try {
      if (msg.sdp) {
        const desc = msg.sdp as RTCSessionDescriptionInit;
        await pc.setRemoteDescription(new RTCSessionDescription(desc));
        if (desc.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          this.sendSignal({ type: 'rtc:signal', sdp: pc.localDescription });
        }
      } else if (msg.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(msg.candidate as RTCIceCandidateInit));
      }
    } catch {
      // Ignore WebRTC signaling failures; WebSocket relay handles traffic
    }
  }

  private handleMessage(msg: Record<string, unknown>) {
    const type = String(msg.type || '');
    switch (type) {
      case 'room:created':
        this.roomCode = String(msg.roomCode || '');
        this.role = 'host';
        this.mySlot = Number(msg.slot ?? 0);
        this.peerId = String(msg.peerId || this.peerId);
        this.matchType = msg.matchType === 'casual' ? 'casual' : 'ranked';
        this.roster = Array.isArray(msg.roster) ? (msg.roster as RoomRosterMember[]) : [];
        this.peerConnected = this.roster.length > 1;
        this.gameCallbacks.onRoomCreated?.(this.roomCode, this.roster, this.matchType);
        this.roomCallbacks.onRoomCreated?.(this.roomCode, this.roster, this.matchType);
        break;
      case 'room:joined':
        this.roomCode = String(msg.roomCode || '');
        this.role = 'guest';
        this.mySlot = Number(msg.slot ?? 1);
        this.peerId = String(msg.peerId || this.peerId);
        this.matchType = msg.matchType === 'casual' ? 'casual' : 'ranked';
        this.roster = Array.isArray(msg.roster) ? (msg.roster as RoomRosterMember[]) : [];
        this.peerConnected = true;
        this.gameCallbacks.onRoomJoined?.(this.roomCode, this.mySlot, this.roster, this.matchType);
        this.roomCallbacks.onRoomJoined?.(this.roomCode, this.mySlot, this.roster, this.matchType);
        break;
      case 'room:roster':
        this.roster = Array.isArray(msg.roster) ? (msg.roster as RoomRosterMember[]) : [];
        if (msg.matchType === 'casual' || msg.matchType === 'ranked') {
          this.matchType = msg.matchType;
        }
        this.peerConnected = this.roster.length > 1;
        if (this.roster.length > 2 && this.rtcChannel) {
          this.rtcChannel.close();
          this.rtcChannel = null;
          this.rtcPeer?.close();
          this.rtcPeer = null;
          this.transport = 'ws';
        }
        this.gameCallbacks.onRosterUpdate?.(this.roster, this.matchType);
        this.roomCallbacks.onRosterUpdate?.(this.roster, this.matchType);
        break;
      case 'room:slot_assigned':
        this.mySlot = Number(msg.slot ?? this.mySlot);
        this.gameCallbacks.onSlotAssigned?.(this.mySlot);
        this.roomCallbacks.onSlotAssigned?.(this.mySlot);
        break;
      case 'room:host_migrated':
        this.role = 'host';
        this.mySlot = Number(msg.slot ?? this.mySlot);
        this.gameCallbacks.onHostMigrated?.(this.mySlot);
        this.roomCallbacks.onHostMigrated?.(this.mySlot);
        break;
      case 'room:peer_joined': {
        const joinedSlot = typeof msg.slot === 'number' ? msg.slot : undefined;
        this.peerConnected = true;
        this.gameCallbacks.onPeerJoined?.(joinedSlot);
        this.roomCallbacks.onPeerJoined?.(joinedSlot);
        if (this.role === 'host' && this.roster.length <= 2) {
          this.startWebRtcHandshake();
        }
        break;
      }
      case 'room:peer_left': {
        const leftSlot = typeof msg.slot === 'number' ? msg.slot : undefined;
        this.gameCallbacks.onPeerLeft?.(leftSlot);
        this.roomCallbacks.onPeerLeft?.(leftSlot);
        break;
      }
      case 'room:error':
        this.gameCallbacks.onError?.(String(msg.message || 'Connection error'));
        this.roomCallbacks.onError?.(String(msg.message || 'Connection error'));
        break;
      case 'room:start': {
        const mt = msg.matchType === 'casual' ? 'casual' : 'ranked';
        const r = Array.isArray(msg.roster) ? (msg.roster as RoomRosterMember[]) : this.roster;
        this.matchType = mt;
        this.roster = r;
        this.gameCallbacks.onStartMatch?.(mt, r);
        this.roomCallbacks.onStartMatch?.(mt, r);
        break;
      }
      case 'game:input': {
        const slot = typeof msg.slot === 'number' ? msg.slot : 1;
        this.gameCallbacks.onRemoteInput?.(
          slot,
          msg.input as PlayerInput,
          msg.charId as CharacterId | undefined
        );
        break;
      }
      case 'game:state':
        this.gameCallbacks.onRemoteState?.(msg.state as Partial<SimState>);
        break;
      case 'rtc:signal':
        this.handleRtcSignal(msg);
        break;
    }
  }

  private sendSignal(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else if (this.bc) {
      this.bc.postMessage({ ...payload, _senderPeerId: this.peerId });
    }
  }

  private sendFast(payload: Record<string, unknown>) {
    if (this.roster.length <= 2 && this.rtcChannel && this.rtcChannel.readyState === 'open') {
      this.rtcChannel.send(JSON.stringify(payload));
    } else {
      this.sendSignal(payload);
    }
  }

  public async createRoom(meta: RoomJoinMeta): Promise<string> {
    const wsOk = await this.connectWs();
    if (wsOk && this.ws) {
      this.ws.send(
        JSON.stringify({
          type: 'room:create',
          name: meta.name,
          charId: meta.charId,
          rankLabel: meta.rankLabel,
          rating: meta.rating,
          matchType: meta.matchType || 'ranked',
        })
      );
      return new Promise((resolve) => {
        const prev = this.roomCallbacks.onRoomCreated;
        this.roomCallbacks.onRoomCreated = (code, roster, mt) => {
          prev?.(code, roster, mt);
          resolve(code);
        };
      });
    }
    // Static / BroadcastChannel fallback
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    this.roomCode = code;
    this.role = 'host';
    this.mySlot = 0;
    this.matchType = meta.matchType || 'ranked';
    this.roster = [
      {
        slot: 0,
        peerId: this.peerId,
        name: meta.name,
        charId: meta.charId,
        rankLabel: meta.rankLabel,
        rating: meta.rating,
        isHost: true,
      },
    ];
    this.peerConnected = false;
    this.setupBroadcastFallback(code, 'host', meta);
    this.roomCallbacks.onRoomCreated?.(code, this.roster, this.matchType);
    return code;
  }

  public async joinRoom(rawCode: string, meta: RoomJoinMeta): Promise<void> {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      this.roomCallbacks.onError?.('Please enter a room code.');
      return;
    }
    const wsOk = await this.connectWs();
    if (wsOk && this.ws) {
      this.ws.send(
        JSON.stringify({
          type: 'room:join',
          roomCode: code,
          name: meta.name,
          charId: meta.charId,
          rankLabel: meta.rankLabel,
          rating: meta.rating,
        })
      );
      return;
    }
    // Static / BroadcastChannel fallback
    this.roomCode = code;
    this.role = 'guest';
    this.mySlot = 1;
    this.peerConnected = true;
    this.setupBroadcastFallback(code, 'guest', meta);
    this.roomCallbacks.onRoomJoined?.(code, 1, this.roster, this.matchType);
  }

  public selectSlot(slot: number) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:select_slot', slot }));
    }
  }

  public setMatchType(matchType: MultiplayerMatchType) {
    this.matchType = matchType;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:set_match_type', matchType }));
    } else if (this.bc) {
      this.bc.postMessage({
        type: 'room:roster',
        matchType,
        roster: this.roster,
        _senderPeerId: this.peerId,
      });
    }
  }

  public updateMemberChar(charId: CharacterId) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:update_member', charId }));
    }
  }

  public sendStartMatch() {
    this.sendSignal({
      type: 'room:start',
      matchType: this.matchType,
      roster: this.roster,
    });
  }

  public sendGuestInput(input: PlayerInput, charId?: CharacterId) {
    if (!this.peerConnected && this.role !== 'guest') return;
    this.sendFast({
      type: 'game:input',
      slot: this.mySlot,
      input,
      charId,
    });
  }

  public sendHostState(state: SimState) {
    if (!this.peerConnected) return;
    this.sendFast({
      type: 'game:state',
      state: {
        phase: state.phase,
        matchType: state.matchType,
        leftScore: state.leftScore,
        rightScore: state.rightScore,
        leftSets: state.leftSets,
        rightSets: state.rightSets,
        leftSpecialMeter: state.leftSpecialMeter,
        rightSpecialMeter: state.rightSpecialMeter,
        servingTeam: state.servingTeam,
        winner: state.winner,
        ball: {
          ...state.ball,
          trail: state.ball.trail.slice(-6),
        },
        players: state.players.map((p) => ({
          ...p,
          hairChain: p.hairChain,
        })),
        telemetry: state.telemetry,
        cutIn: state.cutIn,
        spotlightAlpha: state.spotlightAlpha,
        netRippleTimer: state.netRippleTimer,
        cameraShake: state.cameraShake,
        callouts: state.callouts.slice(-4),
      },
    });
  }

  public disconnect() {
    this.ws?.close();
    this.ws = null;
    this.bc?.close();
    this.bc = null;
    this.rtcChannel?.close();
    this.rtcChannel = null;
    this.rtcPeer?.close();
    this.rtcPeer = null;
    this.roomCode = null;
    this.role = null;
    this.mySlot = 0;
    this.roster = [];
    this.peerConnected = false;
    this.transport = 'none';
  }
}

export const multiplayer = new MultiplayerClient();
