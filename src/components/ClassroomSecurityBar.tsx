import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  ActiveClassroomSessionRecord,
  ClassroomSecurityAlert,
  ClassroomSessionRole,
  SessionCheckinResponse,
} from '../types/platformGovernance';
import {
  checkinClassroomSession,
  checkoutClassroomSession,
  computeClientDeviceFingerprint,
  fetchClassroomSecurityMonitor,
  heartbeatClassroomSession,
  resolveClassroomSecurityAlert,
} from '../services/platformGovernanceService';

export interface ClassroomSecurityBarProps {
  roomId: string;
  role: ClassroomSessionRole;
  accountEmail: string;
  displayName: string;
  targetStudentEmail?: string;
  targetStudentName?: string;
  isTeacherOrAdmin: boolean;
}

export const ClassroomSecurityBar: React.FC<ClassroomSecurityBarProps> = ({
  roomId,
  role,
  accountEmail,
  displayName,
  targetStudentEmail,
  targetStudentName,
  isTeacherOrAdmin,
}) => {
  const [checkinState, setCheckinState] = useState<SessionCheckinResponse | null>(null);
  const [revokedReason, setRevokedReason] = useState<string>('');
  const [expanded, setExpanded] = useState<boolean>(false);
  const [sessions, setSessions] = useState<ActiveClassroomSessionRecord[]>([]);
  const [alerts, setAlerts] = useState<ClassroomSecurityAlert[]>([]);
  const [simNotice, setSimNotice] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const sessionIdRef = useRef<string | undefined>(undefined);

  const refreshMonitor = useCallback(async () => {
    const data = await fetchClassroomSecurityMonitor(roomId);
    setSessions(data.sessions);
    setAlerts(data.alerts);
  }, [roomId]);

  const performCheckin = useCallback(async () => {
    const { fingerprint, deviceSummary } = computeClientDeviceFingerprint();
    try {
      const resp = await checkinClassroomSession({
        roomId,
        role,
        accountEmail: accountEmail || `${role}@toankhaisang.app`,
        displayName: displayName || (role === 'parent' ? 'Phụ huynh dự thính' : 'Học sinh TKS'),
        deviceFingerprint: fingerprint,
        deviceSummary,
        targetStudentEmail:
          role === 'parent' ? targetStudentEmail || 'minhquan.tks8@gmail.com' : undefined,
        targetStudentName: role === 'parent' ? targetStudentName || 'Trần Minh Quân' : undefined,
        parentRelationshipLabel: role === 'parent' ? 'Phụ huynh dự thính' : undefined,
      });
      setCheckinState(resp);
      setRevokedReason('');
      sessionIdRef.current = resp.sessionId;
      await refreshMonitor();
    } catch {
      // Keep UI functional even if transient network drop occurs
    }
  }, [roomId, role, accountEmail, displayName, targetStudentEmail, targetStudentName, refreshMonitor]);

  useEffect(() => {
    void performCheckin();
    return () => {
      if (sessionIdRef.current) {
        void checkoutClassroomSession(sessionIdRef.current);
        sessionIdRef.current = undefined;
      }
    };
  }, [performCheckin]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (sessionIdRef.current) {
        void heartbeatClassroomSession(sessionIdRef.current).then((hb) => {
          if (!hb.active && hb.revokedReason) {
            setRevokedReason(hb.revokedReason);
          }
        });
      }
      if (expanded || isTeacherOrAdmin) {
        void refreshMonitor();
      }
    }, 25_000);
    return () => window.clearInterval(timer);
  }, [expanded, isTeacherOrAdmin, refreshMonitor]);

  // Built-in verification helpers so teacher/admin can immediately verify both security policies live
  const handleSimulateDuplicateStudent = async () => {
    setBusy(true);
    setSimNotice('');
    try {
      const studentEmail = accountEmail || 'minhquan.tks8@gmail.com';
      // Ensure first session exists
      await checkinClassroomSession({
        roomId,
        role: 'student',
        accountEmail: studentEmail,
        displayName: displayName || 'Trần Minh Quân',
        deviceFingerprint: 'dev-primary-home-laptop',
        deviceSummary: 'Laptop chính chủ (Chrome · Q.3 TP.HCM)',
        simulatedIpOverride: '113.161.42.18',
        simulatedLocationHint: 'TP.HCM (IP 113.161.*.*)',
      });
      // Attempt second login from different IP & device
      const second = await checkinClassroomSession({
        roomId,
        role: 'student',
        accountEmail: studentEmail,
        displayName: displayName || 'Trần Minh Quân',
        deviceFingerprint: `dev-second-friend-${Date.now()}`,
        deviceSummary: 'Thiết bị lạ #2 (Safari · Hà Nội)',
        simulatedIpOverride: '42.118.95.211',
        simulatedLocationHint: 'Hà Nội (IP 42.118.*.*)',
      });
      setSimNotice(second.messageVi);
      setExpanded(true);
      await refreshMonitor();
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateParentsThree = async () => {
    setBusy(true);
    setSimNotice('');
    try {
      const studentEmail = targetStudentEmail || 'minhquan.tks8@gmail.com';
      const studentName = targetStudentName || 'Trần Minh Quân';
      const p1 = await checkinClassroomSession({
        roomId,
        role: 'parent',
        accountEmail: 'cha.minhquan@gmail.com',
        displayName: 'Anh Trần Quốc Bảo (Cha)',
        deviceFingerprint: 'dev-father-office',
        deviceSummary: 'iPhone · Văn phòng Q.1',
        targetStudentEmail: studentEmail,
        targetStudentName: studentName,
        parentRelationshipLabel: 'Cha dự thính',
        simulatedIpOverride: '113.161.77.10',
      });
      const p2 = await checkinClassroomSession({
        roomId,
        role: 'parent',
        accountEmail: 'me.minhquan@gmail.com',
        displayName: 'Chị Lê Mỹ Duyên (Mẹ)',
        deviceFingerprint: 'dev-mother-home',
        deviceSummary: 'iPad · Tại nhà TP. Thủ Đức',
        targetStudentEmail: studentEmail,
        targetStudentName: studentName,
        parentRelationshipLabel: 'Mẹ dự thính',
        simulatedIpOverride: '14.241.188.54',
      });
      const p3 = await checkinClassroomSession({
        roomId,
        role: 'parent',
        accountEmail: 'khach.la@gmail.com',
        displayName: 'Thiết bị thứ 3 (Ngoài định mức)',
        deviceFingerprint: `dev-parent-3rd-${Date.now()}`,
        deviceSummary: 'Android · Thiết bị lạ',
        targetStudentEmail: studentEmail,
        targetStudentName: studentName,
        parentRelationshipLabel: 'Dự thính thứ 3',
        simulatedIpOverride: '27.72.90.14',
      });
      setSimNotice(
        `Kết quả kiểm thử 3 Phụ huynh cho ${studentName}: Cha (${p1.allowed ? 'Vào suất 1/2 ✓' : 'Chặn'}) · Mẹ (${
          p2.allowed ? 'Vào suất 2/2 khác IP ✓' : 'Chặn'
        }) · Người thứ 3 (${p3.allowed ? 'Vào' : 'Bị chặn đúng quy định 2/2 ✓'}).`
      );
      setExpanded(true);
      await refreshMonitor();
    } finally {
      setBusy(false);
    }
  };

  const handleResolveAlert = async (
    alertId: string,
    action: 'approve_device_switch' | 'keep_blocked'
  ) => {
    setBusy(true);
    try {
      const res = await resolveClassroomSecurityAlert({
        alertId,
        action,
        reviewerName: displayName || 'Giáo viên TKS',
      });
      setSimNotice(res.messageVi);
      await refreshMonitor();
    } finally {
      setBusy(false);
    }
  };

  const unresolvedAlerts = alerts.filter((a) => !a.resolved);
  const isBlocked = Boolean(revokedReason) || checkinState?.allowed === false;

  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
        isBlocked
          ? 'bg-red-50 border-red-300 text-red-900'
          : unresolvedAlerts.length > 0
          ? 'bg-amber-50 border-amber-300 text-amber-950'
          : 'bg-white border-slate-200 text-slate-800'
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          {isBlocked ? (
            <ShieldAlert className="w-4 h-4 text-[#C8102E] shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          )}
          <div className="text-xs leading-snug">
            <span className="font-bold text-[#0F2D52]">
              {role === 'student'
                ? 'Bảo mật 1 Học sinh / 1 Thiết bị:'
                : role === 'parent'
                ? 'Phụ huynh dự thính (Tối đa 2 suất Cha & Mẹ khác vị trí):'
                : 'Giám sát Bảo mật Lớp học (Chống chia sẻ TK & Suất Phụ huynh 2/2):'}
            </span>{' '}
            <span>
              {revokedReason ||
                checkinState?.messageVi ||
                'Đang xác thực dấu vân tay thiết bị & địa chỉ IP...'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isBlocked && (
            <button
              type="button"
              onClick={() => void performCheckin()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0F2D52] hover:bg-[#173d6b] text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Thử vào lại</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !expanded;
              setExpanded(next);
              if (next) void refreshMonitor();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold whitespace-nowrap cursor-pointer"
          >
            <Lock className="w-3 h-3 text-[#0F2D52]" />
            <span className="tabular-nums">
              {sessions.length} phiên · {unresolvedAlerts.length} cảnh báo
            </span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-slate-200 space-y-3">
          {/* Action / Live Verification Toolbar */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSimulateDuplicateStudent()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-red-50 hover:bg-red-100 border border-red-200 text-[#C8102E] text-[11px] font-bold cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Kiểm thử: Học sinh dùng chung TK (2 IP khác nhau)</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSimulateParentsThree()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0F2D52] text-[11px] font-bold cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Kiểm thử: Cha + Mẹ (2 IP OK) & Phụ huynh thứ 3 (Chặn)</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => void refreshMonitor()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Làm mới</span>
            </button>
          </div>

          {simNotice && (
            <div className="p-2.5 rounded-lg bg-slate-900 text-slate-100 text-xs leading-relaxed">
              {simNotice}
            </div>
          )}

          {/* Security Alerts List */}
          {alerts.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Cảnh báo bảo mật phòng học ({alerts.length})
              </h4>
              {alerts.slice(0, 5).map((al) => (
                <div
                  key={al.id}
                  className={`p-2.5 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    al.resolved
                      ? 'bg-slate-50 border-slate-200 text-slate-600'
                      : 'bg-red-50/70 border-red-200 text-slate-900'
                  }`}
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-[#0F2D52]">
                      {al.type === 'student_duplicate_login'
                        ? 'Cảnh báo trùng đăng nhập Học sinh (Chống chia sẻ TK)'
                        : 'Giới hạn 2 Phụ huynh dự thính (Cha & Mẹ)'}
                    </p>
                    <p>{al.messageVi}</p>
                    <p className="text-[11px] text-slate-500">
                      Xử lý: {al.actionTaken}
                    </p>
                  </div>
                  {!al.resolved && isTeacherOrAdmin && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {al.type === 'student_duplicate_login' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResolveAlert(al.id, 'approve_device_switch')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Chấp thuận đổi máy</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleResolveAlert(al.id, 'keep_blocked')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Giữ nguyên khóa</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Active Sessions Table */}
          {sessions.length > 0 && (
            <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase">
                  <tr>
                    <th className="py-1.5 px-2.5 text-left">Thành viên</th>
                    <th className="py-1.5 px-2.5 text-left">Vai trò / Suất</th>
                    <th className="py-1.5 px-2.5 text-left">Thiết bị & IP (ẩn phần cuối)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessions.slice(0, 8).map((s) => (
                    <tr key={s.sessionId}>
                      <td className="py-1.5 px-2.5 font-semibold text-slate-800">
                        {s.displayName}{' '}
                        <span className="text-[11px] font-normal text-slate-500">({s.accountEmail})</span>
                      </td>
                      <td className="py-1.5 px-2.5">
                        {s.role === 'parent'
                          ? `Phụ huynh · Suất ${s.parentSlot || 1}/2 (${s.targetStudentName || 'Con'})`
                          : s.role === 'student'
                          ? 'Học sinh (1/1 thiết bị)'
                          : 'Giáo viên / Điều phối'}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-600">
                        {s.maskedIp} · {s.deviceSummary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
