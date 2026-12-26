import type { Socket } from "socket.io-client";
import { WEBRTC_ICE_SERVERS } from "./constants";
import type { ClientToServerEvents, ServerToClientEvents } from "./types";

type SyncSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface ScreenShareCallbacks {
  onRemoteStream: (stream: MediaStream) => void;
  onRemoteStreamEnded: () => void;
}

/**
 * Lightweight host-to-many WebRTC peer manager for getDisplayMedia() screen-sharing.
 * Signaling runs directly over the existing Socket.io room connection.
 */
export class ScreenShareManager {
  private socket: SyncSocket;
  private callbacks: ScreenShareCallbacks;
  private localStream: MediaStream | null = null;
  private hostPeers = new Map<string, RTCPeerConnection>();
  private viewerPeer: RTCPeerConnection | null = null;

  constructor(socket: SyncSocket, callbacks: ScreenShareCallbacks) {
    this.socket = socket;
    this.callbacks = callbacks;
  }

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  setLocalStream(stream: MediaStream | null): void {
    this.localStream = stream;
    if (!stream) {
      this.closeHostPeers();
    }
  }

  async offerStreamToViewer(viewerId: string): Promise<void> {
    if (!this.localStream) return;

    const existing = this.hostPeers.get(viewerId);
    if (existing) {
      existing.close();
      this.hostPeers.delete(viewerId);
    }

    const pc = new RTCPeerConnection({ iceServers: WEBRTC_ICE_SERVERS });
    this.hostPeers.set(viewerId, pc);

    for (const track of this.localStream.getTracks()) {
      pc.addTrack(track, this.localStream);
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit("webrtc:ice-candidate", {
          targetId: viewerId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (
        pc.connectionState === "failed" ||
        pc.connectionState === "closed" ||
        pc.connectionState === "disconnected"
      ) {
        pc.close();
        if (this.hostPeers.get(viewerId) === pc) {
          this.hostPeers.delete(viewerId);
        }
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.socket.emit("webrtc:offer", {
      targetId: viewerId,
      sdp: offer,
    });
  }

  async handleOffer(fromId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    this.closeViewerPeer();

    const pc = new RTCPeerConnection({ iceServers: WEBRTC_ICE_SERVERS });
    this.viewerPeer = pc;

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        this.callbacks.onRemoteStream(stream);
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit("webrtc:ice-candidate", {
          targetId: fromId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        this.callbacks.onRemoteStreamEnded();
      }
    };

    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    this.socket.emit("webrtc:answer", {
      targetId: fromId,
      sdp: answer,
    });
  }

  async handleAnswer(fromId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.hostPeers.get(fromId);
    if (!pc) return;
    if (pc.signalingState === "have-local-offer") {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    }
  }

  async handleIceCandidate(
    fromId: string,
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    const targetPc = this.hostPeers.get(fromId) ?? this.viewerPeer;
    if (!targetPc) return;
    try {
      await targetPc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // Ignore stale ICE candidates arriving after peer teardown
    }
  }

  closeHostPeers(): void {
    for (const pc of this.hostPeers.values()) {
      pc.close();
    }
    this.hostPeers.clear();
  }

  closeViewerPeer(): void {
    if (this.viewerPeer) {
      this.viewerPeer.close();
      this.viewerPeer = null;
    }
  }

  destroy(): void {
    this.closeHostPeers();
    this.closeViewerPeer();
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
  }
}
