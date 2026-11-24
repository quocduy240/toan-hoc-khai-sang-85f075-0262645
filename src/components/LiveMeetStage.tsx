import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  MonitorOff,
  Radio,
  Volume2,
  Eye,
  Users,
  PhoneOff,
  AlertCircle,
} from 'lucide-react';
import type { ZpdClassroomStudent } from '../data/zpdClassroomData';
import type {
  ClassroomPeer,
  ClassroomRole,
  TeacherAudioTargetScope,
  TeacherLiveBroadcastState,
  WebRtcSignalPayload,
} from '../types/zpdWhiteboard';
import type { IncomingWebRtcSignal } from '../services/zpdRealtimeService';

interface LiveMeetStageProps {
  roleView: ClassroomRole;
  displayName: string;
  peers: ClassroomPeer[];
  selfPeerId: string | null;
  students: ZpdClassroomStudent[];
  liveBroadcast: TeacherLiveBroadcastState;
  incomingSignal: IncomingWebRtcSignal | null;
  onUpdateBroadcast: (patch: Partial<TeacherLiveBroadcastState>) => void;
  onSendSignal: (payload: WebRtcSignalPayload) => void;
  onMediaStatusChange: (active: boolean) => void;
}

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

const SCOPE_LABELS: Record<TeacherAudioTargetScope, string> = {
  all: 'Phát Toàn lớp (Tất cả cấp học)',
  'board-1': 'Chỉ Bảng 1 · Lớp 5',
  'board-2': 'Chỉ Bảng 2 · Lớp 8',
  'board-3': 'Chỉ Bảng 3 · Lớp 9',
  'board-4': 'Chỉ Bảng 4 · Lớp 11',
  bridge: 'Nhóm Bảng Liên Thông Xuyên Cấp',
  private: 'Giảng riêng 1-1 với Học sinh',
};

export function LiveMeetStage({
  roleView,
  displayName,
  peers,
  selfPeerId,
  students,
  liveBroadcast,
  incomingSignal,
  onUpdateBroadcast,
  onSendSignal,
  onMediaStatusChange,
}: LiveMeetStageProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());

  const [camOn, setCamOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<
    Array<{ peerId: string; name: string; role: ClassroomRole; stream: MediaStream }>
  >([]);

  const isParentObserver = roleView === 'parent';
  const isTeacher = roleView === 'teacher';

  const stopAllTracks = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    for (const pc of peerConnectionsRef.current.values()) {
      pc.close();
    }
    peerConnectionsRef.current.clear();
    setRemoteStreams([]);
    setCamOn(false);
    setMicOn(false);
    setScreenOn(false);
    onMediaStatusChange(false);
  }, [onMediaStatusChange]);

  // Automatically lock mic/cam off if user switches to Parent Silent Observer
  useEffect(() => {
    if (isParentObserver && (camOn || micOn || screenOn)) {
      stopAllTracks();
    }
  }, [isParentObserver, camOn, micOn, screenOn, stopAllTracks]);

  useEffect(() => {
    return () => {
      stopAllTracks();
    };
  }, [stopAllTracks]);

  const getOrCreatePeerConnection = useCallback(
    (targetPeerId: string, remoteName: string, remoteRole: ClassroomRole) => {
      let pc = peerConnectionsRef.current.get(targetPeerId);
      if (pc) return pc;

      pc = new RTCPeerConnection(ICE_CONFIG);
      peerConnectionsRef.current.set(targetPeerId, pc);

      const activeStream = screenStreamRef.current || localStreamRef.current;
      if (activeStream && !isParentObserver) {
        activeStream.getTracks().forEach((track) => {
          pc?.addTrack(track, activeStream);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          onSendSignal({
            targetPeerId,
            signalType: 'ice',
            candidate: ev.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (ev) => {
        const stream = ev.streams[0];
        if (!stream) return;
        setRemoteStreams((prev) => {
          const exists = prev.some((r) => r.peerId === targetPeerId);
          if (exists) {
            return prev.map((r) => (r.peerId === targetPeerId ? { ...r, stream } : r));
          }
          return [...prev, { peerId: targetPeerId, name: remoteName, role: remoteRole, stream }];
        });
      };

      pc.onconnectionstatechange = () => {
        if (pc?.connectionState === 'failed' || pc?.connectionState === 'closed') {
          peerConnectionsRef.current.delete(targetPeerId);
          setRemoteStreams((prev) => prev.filter((r) => r.peerId !== targetPeerId));
        }
      };

      return pc;
    },
    [isParentObserver, onSendSignal]
  );

  // Handle incoming WebRTC signaling offers/answers/ICE candidates
  useEffect(() => {
    if (!incomingSignal) return;
    let cancelled = false;

    async function processSignal(sig: IncomingWebRtcSignal) {
      try {
        const pc = getOrCreatePeerConnection(sig.fromPeerId, sig.fromName, sig.fromRole);
        if (sig.signalType === 'offer' && sig.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (!cancelled) {
            onSendSignal({
              targetPeerId: sig.fromPeerId,
              signalType: 'answer',
              sdp: answer,
            });
          }
        } else if (sig.signalType === 'answer' && sig.sdp) {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          }
        } else if (sig.signalType === 'ice' && sig.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
        }
      } catch {
        // Ignore transient SDP negotiation mismatch
      }
    }

    void processSignal(incomingSignal);
    return () => {
      cancelled = true;
    };
  }, [incomingSignal, getOrCreatePeerConnection, onSendSignal]);

  async function broadcastOfferToPeers(stream: MediaStream) {
    const others = peers.filter((p) => p.peerId !== selfPeerId);
    for (const remote of others) {
      try {
        const pc = getOrCreatePeerConnection(remote.peerId, remote.displayName, remote.role);
        const existingSenders = pc.getSenders();
        stream.getTracks().forEach((track) => {
          const already = existingSenders.find((s) => s.track?.kind === track.kind);
          if (already) {
            void already.replaceTrack(track);
          } else {
            pc.addTrack(track, stream);
          }
        });
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        onSendSignal({
          targetPeerId: remote.peerId,
          signalType: 'offer',
          sdp: offer,
        });
      } catch {
        // Ignore individual peer failure
      }
    }
  }

  async function toggleCameraOrMic(kind: 'video' | 'audio') {
    if (isParentObserver) return;
    setMediaError(null);

    if (kind === 'video' && camOn) {
      localStreamRef.current?.getVideoTracks().forEach((t) => t.stop());
      setCamOn(false);
      if (isTeacher) onUpdateBroadcast({ cameraOn: false });
      if (!micOn && !screenOn) onMediaStatusChange(false);
      return;
    }
    if (kind === 'audio' && micOn) {
      localStreamRef.current?.getAudioTracks().forEach((t) => t.stop());
      setMicOn(false);
      if (isTeacher) onUpdateBroadcast({ micOn: false });
      if (!camOn && !screenOn) onMediaStatusChange(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError(
        'Trình duyệt hiện tại không hỗ trợ Camera/Mic trực tiếp. Bạn vẫn có thể sử dụng đầy đủ Bảng CAD, định tuyến 1-1 và gửi câu hỏi.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: kind === 'video' ? { width: { ideal: 640 }, height: { ideal: 360 } } : camOn,
        audio: kind === 'audio' ? true : micOn,
      });
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      const hasVid = stream.getVideoTracks().length > 0;
      const hasAud = stream.getAudioTracks().length > 0;
      setCamOn(hasVid);
      setMicOn(hasAud);
      onMediaStatusChange(true);
      if (isTeacher) onUpdateBroadcast({ cameraOn: hasVid, micOn: hasAud });
      await broadcastOfferToPeers(stream);
    } catch {
      setMediaError(
        'Không tìm thấy thiết bị Camera/Micro hoặc quyền trình duyệt đang bị chặn. Chế độ giảng dạy Bảng CAD & âm thanh mô phỏng vẫn sẵn sàng.'
      );
    }
  }

  async function toggleScreenShare() {
    if (isParentObserver) return;
    setMediaError(null);
    if (screenOn) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenOn(false);
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      if (isTeacher) onUpdateBroadcast({ screenSharing: false });
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError('Trình duyệt không hỗ trợ Chia sẻ màn hình trong khung này.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = stream;
      setScreenOn(true);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      onMediaStatusChange(true);
      if (isTeacher) onUpdateBroadcast({ screenSharing: true });
      stream.getVideoTracks()[0].onended = () => {
        setScreenOn(false);
        if (isTeacher) onUpdateBroadcast({ screenSharing: false });
      };
      await broadcastOfferToPeers(stream);
    } catch {
      setMediaError('Đã hủy hoặc chưa cấp quyền Chia sẻ màn hình.');
    }
  }

  const privateTargetStudent = students.find((s) => s.id === liveBroadcast.privateStudentId);

  return (
    <section className="rounded-xl bg-[#0F2D52] text-white border border-[#163B6B] overflow-hidden">
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-semibold">
            <Radio className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="font-display text-sm font-bold text-white">
              Phòng Trực Tuyến Zoom/Meet · Toán Học Khai Sáng
            </span>
          </div>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span className="text-xs text-slate-200 inline-flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
            <span>
              Kênh giảng hiện tại:{' '}
              <strong className="text-amber-300">
                {liveBroadcast.audioScope === 'private' && privateTargetStudent
                  ? `Giảng riêng 1-1: ${privateTargetStudent.name} (${privateTargetStudent.grade})`
                  : SCOPE_LABELS[liveBroadcast.audioScope]}
              </strong>
            </span>
          </span>
        </div>

        {/* Media Controls or Parent Silent Observer Lock */}
        {isParentObserver ? (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs font-semibold text-amber-200">
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Phụ huynh Dự thính im lặng (Tự khóa Mic & Camera — không làm gián đoạn lớp)</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleCameraOrMic('video')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                camOn
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {camOn ? (
                <Video className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VideoOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{camOn ? 'Tắt Cam' : 'Bật Cam'}</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleCameraOrMic('audio')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                micOn
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {micOn ? (
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{micOn ? 'Tắt Mic' : 'Bật Mic'}</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleScreenShare()}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                screenOn
                  ? 'bg-[#C8102E] text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {screenOn ? (
                <MonitorOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <MonitorUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{screenOn ? 'Dừng Chia sẻ' : 'Chia sẻ màn hình'}</span>
            </button>

            {(camOn || micOn || screenOn) && (
              <button
                type="button"
                onClick={stopAllTracks}
                className="h-8 px-2.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ngắt</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Teacher Audience / Multi-Class Audio Routing Controls */}
      {isTeacher && (
        <div className="px-4 py-2.5 bg-[#163B6B]/70 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-slate-200 mr-1">Chọn phạm vi giảng & âm thanh:</span>
            {(
              [
                ['all', 'Toàn lớp'],
                ['board-1', 'Bảng 1 (L5)'],
                ['board-2', 'Bảng 2 (L8)'],
                ['board-3', 'Bảng 3 (L9)'],
                ['board-4', 'Bảng 4 (L11)'],
                ['bridge', 'Bảng Liên thông'],
                ['private', 'Nói riêng 1-1'],
              ] as Array<[TeacherAudioTargetScope, string]>
            ).map(([scopeKey, label]) => (
              <button
                key={scopeKey}
                type="button"
                onClick={() =>
                  onUpdateBroadcast({
                    audioScope: scopeKey,
                    privateStudentId:
                      scopeKey === 'private'
                        ? liveBroadcast.privateStudentId || students[0]?.id || null
                        : null,
                  })
                }
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  liveBroadcast.audioScope === scopeKey
                    ? 'bg-white text-[#0F2D52]'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {liveBroadcast.audioScope === 'private' && (
            <select
              aria-label="Chọn học sinh nói riêng 1-1"
              value={liveBroadcast.privateStudentId || students[0]?.id || ''}
              onChange={(e) =>
                onUpdateBroadcast({
                  audioScope: 'private',
                  privateStudentId: e.target.value,
                })
              }
              className="h-7 px-2.5 rounded-md bg-white text-[#0F2D52] text-xs font-semibold"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  1-1: {s.name} ({s.grade})
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Video & Presence Strip */}
      <div className="px-4 py-3 flex flex-wrap items-center gap-3">
        {/* Local Video Preview Tile when camera/screen active */}
        {(camOn || screenOn) && (
          <div className="w-44 h-24 rounded-lg overflow-hidden border border-white/20 bg-slate-900 relative shrink-0">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-[10px] text-white font-medium">
              {displayName} {screenOn ? '(Màn hình)' : '(Bạn)'}
            </span>
          </div>
        )}

        {/* Remote Live Video Streams */}
        {remoteStreams.map((rs) => (
          <RemoteVideoTile key={rs.peerId} name={rs.name} stream={rs.stream} />
        ))}

        {/* Connected Participants Compact Summary */}
        <div className="flex-1 min-w-[220px] flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Trong phòng ({peers.length}):</span>
          </span>
          {peers.slice(0, 8).map((p) => (
            <span
              key={p.peerId}
              className="px-2 py-0.5 rounded bg-white/10 text-[11px] text-slate-100 whitespace-nowrap"
            >
              {p.displayName} ·{' '}
              {p.role === 'teacher'
                ? 'GV'
                : p.role === 'parent'
                  ? 'PH Dự thính'
                  : p.role === 'principal'
                    ? 'Hiệu trưởng'
                    : 'HS'}
            </span>
          ))}
        </div>
      </div>

      {mediaError && (
        <div className="px-4 py-2 bg-amber-950/60 border-t border-amber-400/30 text-amber-100 text-xs flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{mediaError}</span>
          </span>
          <button
            type="button"
            onClick={() => setMediaError(null)}
            className="underline text-[11px] cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}
    </section>
  );
}

function RemoteVideoTile({ name, stream }: { name: string; stream: MediaStream }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);

  return (
    <div className="w-44 h-24 rounded-lg overflow-hidden border border-emerald-400/40 bg-slate-900 relative shrink-0">
      <video ref={ref} autoPlay playsInline className="w-full h-full object-cover" />
      <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-[10px] text-white font-medium">
        {name}
      </span>
    </div>
  );
}
