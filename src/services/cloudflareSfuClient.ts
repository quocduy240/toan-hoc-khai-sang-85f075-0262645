/**
 * Cloudflare Realtime SFU (Calls) Browser WebRTC Pub/Sub Client
 * Works seamlessly against both Cloudflare Workers (/src/worker.ts) and Express dev server (/server.ts).
 */

import type { SfuPublishedTrackEntry } from '../types/zpdWhiteboard';

export interface SfuPublishResult {
  ok: boolean;
  configured?: boolean;
  sessionId?: string;
  pc?: RTCPeerConnection;
  publishedTracks?: Array<{ trackName: string; kind: 'audio' | 'video' }>;
  error?: string;
}

export interface SfuPullResult {
  ok: boolean;
  sessionId?: string;
  pc?: RTCPeerConnection;
  error?: string;
}

export async function publishStreamToCloudflareSfu(
  stream: MediaStream,
  iceServers: RTCIceServer[],
  existingSessionId?: string | null
): Promise<SfuPublishResult> {
  try {
    let sessionId = existingSessionId || '';
    if (!sessionId) {
      const sessRes = await fetch('/api/cloudflare/sfu/session', { method: 'POST' });
      const sessData = (await sessRes.json().catch(() => ({}))) as {
        ok?: boolean;
        configured?: boolean;
        sessionId?: string;
        error?: string;
      };
      if (!sessRes.ok || !sessData.ok || !sessData.sessionId) {
        return {
          ok: false,
          configured: Boolean(sessData.configured),
          error: sessData.error || 'Cloudflare Realtime SFU chưa sẵn sàng.',
        };
      }
      sessionId = sessData.sessionId;
    }

    const pc = new RTCPeerConnection({
      iceServers,
      bundlePolicy: 'max-bundle',
    });

    const tracksPayload: Array<{ location: 'local'; mid: string; trackName: string }> = [];
    const publishedTracks: Array<{ trackName: string; kind: 'audio' | 'video' }> = [];

    stream.getTracks().forEach((track, idx) => {
      const transceiver = pc.addTransceiver(track, { direction: 'sendonly' });
      const kind: 'audio' | 'video' = track.kind === 'video' ? 'video' : 'audio';
      const trackName = `tks-${kind}-${idx}-${Date.now().toString(36)}`;
      // mid is populated right after setLocalDescription
      (transceiver as unknown as { __tksTrackName: string; __tksKind: 'audio' | 'video' }).__tksTrackName = trackName;
      (transceiver as unknown as { __tksTrackName: string; __tksKind: 'audio' | 'video' }).__tksKind = kind;
    });

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    for (const transceiver of pc.getTransceivers()) {
      const meta = transceiver as unknown as { __tksTrackName?: string; __tksKind?: 'audio' | 'video' };
      if (transceiver.mid && meta.__tksTrackName && meta.__tksKind) {
        tracksPayload.push({
          location: 'local',
          mid: transceiver.mid,
          trackName: meta.__tksTrackName,
        });
        publishedTracks.push({
          trackName: meta.__tksTrackName,
          kind: meta.__tksKind,
        });
      }
    }

    const tracksRes = await fetch('/api/cloudflare/sfu/tracks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        action: 'tracks',
        payload: {
          sessionDescription: {
            type: 'offer',
            sdp: pc.localDescription?.sdp || offer.sdp,
          },
          tracks: tracksPayload,
        },
      }),
    });

    const tracksData = (await tracksRes.json().catch(() => ({}))) as {
      ok?: boolean;
      sessionDescription?: RTCSessionDescriptionInit;
      error?: string;
    };

    if (!tracksRes.ok || !tracksData.sessionDescription?.sdp) {
      pc.close();
      return {
        ok: false,
        configured: true,
        error: tracksData.error || 'Không thể đẩy luồng media lên Cloudflare Realtime SFU.',
      };
    }

    await pc.setRemoteDescription(new RTCSessionDescription(tracksData.sessionDescription));
    return {
      ok: true,
      configured: true,
      sessionId,
      pc,
      publishedTracks,
    };
  } catch {
    return {
      ok: false,
      error: 'Lỗi mạng khi thiết lập phiên Cloudflare Realtime SFU.',
    };
  }
}

export async function pullRemoteTracksFromCloudflareSfu(
  remoteTracks: SfuPublishedTrackEntry[],
  iceServers: RTCIceServer[],
  onRemoteStream: (peerId: string, displayName: string, role: SfuPublishedTrackEntry['role'], stream: MediaStream) => void
): Promise<SfuPullResult> {
  if (remoteTracks.length === 0) {
    return { ok: true };
  }

  try {
    const sessRes = await fetch('/api/cloudflare/sfu/session', { method: 'POST' });
    const sessData = (await sessRes.json().catch(() => ({}))) as {
      ok?: boolean;
      sessionId?: string;
      error?: string;
    };
    if (!sessRes.ok || !sessData.ok || !sessData.sessionId) {
      return { ok: false, error: sessData.error || 'Không thể tạo phiên nhận SFU.' };
    }
    const sessionId = sessData.sessionId;

    const pc = new RTCPeerConnection({
      iceServers,
      bundlePolicy: 'max-bundle',
    });

    const flattenedTracks = remoteTracks.flatMap((entry) =>
      (entry.trackNames || []).map((trackName) => ({
        entry,
        trackName,
      }))
    );
    if (flattenedTracks.length === 0) {
      pc.close();
      return { ok: true };
    }

    const pullRes = await fetch('/api/cloudflare/sfu/tracks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        action: 'tracks',
        payload: {
          tracks: flattenedTracks.map(({ entry, trackName }) => ({
            location: 'remote',
            sessionId: entry.sessionId,
            trackName,
          })),
        },
      }),
    });

    const pullData = (await pullRes.json().catch(() => ({}))) as {
      ok?: boolean;
      sessionDescription?: RTCSessionDescriptionInit;
      tracks?: Array<{ mid?: string; trackName?: string; sessionId?: string }>;
      error?: string;
    };

    if (!pullRes.ok || !pullData.sessionDescription?.sdp) {
      pc.close();
      return { ok: false, error: pullData.error || 'Không nhận được SDP Offer từ Cloudflare SFU.' };
    }

    const midToMeta = new Map<string, SfuPublishedTrackEntry>();
    if (Array.isArray(pullData.tracks)) {
      for (const returned of pullData.tracks) {
        if (!returned.mid) continue;
        const matched = flattenedTracks.find(
          (item) =>
            item.trackName === returned.trackName &&
            item.entry.sessionId === returned.sessionId
        );
        if (matched) midToMeta.set(returned.mid, matched.entry);
      }
    }

    const streamsByPeer = new Map<string, MediaStream>();
    pc.ontrack = (ev) => {
      const mid = ev.transceiver?.mid || '';
      const meta = midToMeta.get(mid) || remoteTracks[0];
      if (!meta) return;
      let stream = streamsByPeer.get(meta.peerId);
      if (!stream) {
        stream = new MediaStream();
        streamsByPeer.set(meta.peerId, stream);
      }
      if (!stream.getTracks().some((t) => t.id === ev.track.id)) {
        stream.addTrack(ev.track);
      }
      onRemoteStream(meta.peerId, meta.displayName, meta.role, stream);
    };

    await pc.setRemoteDescription(new RTCSessionDescription(pullData.sessionDescription));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    const renegRes = await fetch('/api/cloudflare/sfu/tracks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        action: 'renegotiate',
        payload: {
          sessionDescription: {
            type: 'answer',
            sdp: pc.localDescription?.sdp || answer.sdp,
          },
        },
      }),
    });

    if (!renegRes.ok) {
      pc.close();
      return { ok: false, error: 'Lỗi renegotiate phiên nhận Cloudflare SFU.' };
    }

    return { ok: true, sessionId, pc };
  } catch {
    return { ok: false, error: 'Lỗi mạng khi kéo luồng Cloudflare SFU.' };
  }
}
