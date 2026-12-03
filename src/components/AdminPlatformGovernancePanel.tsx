import React, { useCallback, useEffect, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Eye,
  Loader2,
  Mic,
  Plus,
  RefreshCw,
  Save,
  Share2,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  EXAM_STUDIO_FEATURE_META,
  createInitialPlatformGovernanceConfig,
  resolveExamStudioFeaturePolicy,
  type ActiveClassroomSessionRecord,
  type ClassroomSecurityAlert,
  type ExamStudioFeatureKey,
  type MoetCalculatorEngineProfile,
  type MoetCalculatorModel,
  type PlatformGovernanceConfig,
} from '../types/platformGovernance';
import {
  fetchClassroomSecurityMonitor,
  fetchPlatformGovernanceConfig,
  resolveClassroomSecurityAlert,
  savePlatformGovernanceConfig,
} from '../services/platformGovernanceService';
import { MoetCalculatorWidget } from './MoetCalculatorWidget';

export const AdminPlatformGovernancePanel: React.FC = () => {
  const [config, setConfig] = useState<PlatformGovernanceConfig>(
    createInitialPlatformGovernanceConfig
  );
  const [hashtagsDraft, setHashtagsDraft] = useState<string>(
    createInitialPlatformGovernanceConfig().socialSharePolicy.defaultHashtags.join(' ')
  );
  const [sessions, setSessions] = useState<ActiveClassroomSessionRecord[]>([]);
  const [alerts, setAlerts] = useState<ClassroomSecurityAlert[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string>('');
  const [previewCalcOpen, setPreviewCalcOpen] = useState(false);

  // Add / Upgrade MOET Calculator form
  const [newCalcName, setNewCalcName] = useState('');
  const [newCalcBrand, setNewCalcBrand] = useState('');
  const [newCalcCircular, setNewCalcCircular] = useState(
    'Công văn cập nhật danh mục máy tính Bộ GD&ĐT 2026'
  );
  const [newCalcProfile, setNewCalcProfile] =
    useState<MoetCalculatorEngineProfile>('casio_880btg');
  const [newCalcBadge, setNewCalcBadge] = useState('Mẫu mới cập nhật');
  const [newCalcVersion, setNewCalcVersion] = useState('v2.5-MOET');

  const loadAll = useCallback(async () => {
    const [cfg, mon] = await Promise.all([
      fetchPlatformGovernanceConfig(),
      fetchClassroomSecurityMonitor(),
    ]);
    setConfig(cfg);
    setHashtagsDraft(cfg.socialSharePolicy.defaultHashtags.join(' '));
    setSessions(mon.sessions);
    setAlerts(mon.alerts);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async (overrideCfg?: PlatformGovernanceConfig) => {
    setSaving(true);
    setNotice('');
    try {
      const target = overrideCfg || {
        ...config,
        socialSharePolicy: {
          ...config.socialSharePolicy,
          defaultHashtags: hashtagsDraft
            .split(/[\s,]+/)
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t) => (t.startsWith('#') ? t : `#${t}`)),
        },
      };
      const saved = await savePlatformGovernanceConfig(target);
      setConfig(saved);
      setNotice('Đã lưu cấu hình Quản trị Máy tính Bộ GD&ĐT, Bảo mật Lớp học & Chia sẻ MXH thành công!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Lỗi khi lưu cấu hình.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCalcField = (
    calcId: string,
    field: 'enabledOnFrontend' | 'allowedInExamMode'
  ) => {
    setConfig((prev) => ({
      ...prev,
      calculators: prev.calculators.map((c) =>
        c.id === calcId ? { ...c, [field]: !c[field] } : c
      ),
    }));
  };

  const handleUpgradeVersion = (calcId: string) => {
    const nextTag = `v${(2.5 + Math.random() * 0.4).toFixed(1)}-MOET-2026`;
    setConfig((prev) => ({
      ...prev,
      calculators: prev.calculators.map((c) =>
        c.id === calcId
          ? {
              ...c,
              versionTag: nextTag,
              updatedAt: new Date().toISOString(),
            }
          : c
      ),
    }));
    setNotice(`Đã đánh dấu nâng cấp firmware giả lập lên ${nextTag}. Nhấn "Lưu cấu hình" để áp dụng ra Frontend.`);
  };

  const handleAddCalculatorModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCalcName.trim()) return;
    const item: MoetCalculatorModel = {
      id: `calc-custom-${Date.now()}`,
      name: newCalcName.trim(),
      brand: newCalcBrand.trim() || 'Chuẩn Bộ GD&ĐT',
      engineProfile: newCalcProfile,
      moetCircularRef: newCalcCircular.trim() || config.moetRegulationRef,
      approvedForExams: 'THCS & THPT Quốc gia',
      enabledOnFrontend: true,
      allowedInExamMode: true,
      themeAccent: '#0F2D52',
      badgeLabel: newCalcBadge.trim() || 'Mới cập nhật',
      features: [
        'Hiển thị sách giáo khoa Natural KaTeX & Phân số S⇔D',
        'Giải PT bậc 2/3, Hệ PT, TABLE f(x), Đạo hàm & Tích phân',
      ],
      notes: 'Được quản trị viên bổ sung theo quy định mới của Bộ GD&ĐT.',
      versionTag: newCalcVersion.trim() || 'v2.5-MOET',
      updatedAt: new Date().toISOString(),
    };
    setConfig((prev) => ({
      ...prev,
      calculators: [...prev.calculators, item],
    }));
    setNewCalcName('');
    setNewCalcBrand('');
    setNotice(`Đã thêm mẫu "${item.name}" vào danh sách. Bấm "Lưu & Áp dụng ra Frontend" để kích hoạt.`);
  };

  const handleRemoveCalculatorModel = (calcId: string) => {
    if (config.calculators.length <= 1) return;
    setConfig((prev) => ({
      ...prev,
      calculators: prev.calculators.filter((c) => c.id !== calcId),
    }));
  };

  const handleResolveAlert = async (
    alertId: string,
    action: 'approve_device_switch' | 'keep_blocked'
  ) => {
    const res = await resolveClassroomSecurityAlert({
      alertId,
      action,
      reviewerName: 'Ban Quản Trị TKS',
    });
    setNotice(res.messageVi);
    await loadAll();
  };

  const handleRevokeSession = async (sessionId: string) => {
    const res = await resolveClassroomSecurityAlert({
      alertId: 'manual',
      action: 'revoke_session',
      sessionId,
      reviewerName: 'Ban Quản Trị TKS',
    });
    setNotice(res.messageVi);
    await loadAll();
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2D52]">
            Quản trị Máy tính Bộ GD&ĐT · Bảo mật Chống chia sẻ TK · Chia sẻ MXH
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Điều khiển tập trung từ Backend: bật/tắt hoặc nâng cấp dòng máy tính chuẩn Bộ GD&ĐT, giám sát chống chia sẻ tài khoản học sinh & 2 suất Phụ huynh Cha–Mẹ, và kiểm soát nút chia sẻ MXH.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewCalcOpen(true)}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0F2D52] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Xem thử Máy tính</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveConfig()}
            className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Lưu & Áp dụng ra Frontend</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* SECTION 1: MOET SCIENTIFIC CALCULATORS GOVERNANCE */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#0F2D52]" />
            <h3 className="font-display text-base font-bold text-[#0F2D52]">
              1. Danh mục Máy tính cầm tay Chuẩn Bộ GD&ĐT (Bật/Tắt & Nâng cấp theo quy định mới)
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={config.examModeLockEnabled}
              onChange={(e) =>
                setConfig({ ...config, examModeLockEnabled: e.target.checked })
              }
            />
            <span>Khóa toàn hệ thống theo Chế độ Phòng thi (chỉ cho máy được duyệt thi)</span>
          </label>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Căn cứ Văn bản / Thông tư Bộ GD&ĐT hiện hành
          </label>
          <input
            type="text"
            value={config.moetRegulationRef}
            onChange={(e) => setConfig({ ...config, moetRegulationRef: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {config.calculators.map((calc) => (
            <div
              key={calc.id}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#0F2D52]">{calc.name}</p>
                  <p className="text-[11px] text-slate-600">
                    {calc.brand} · <span className="font-mono">{calc.versionTag}</span> · {calc.approvedForExams}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleUpgradeVersion(calc.id)}
                    className="px-2 py-1 rounded bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-semibold text-[#0F2D52] cursor-pointer"
                    title="Đánh dấu nâng cấp phiên bản theo công văn mới"
                  >
                    Nâng cấp
                  </button>
                  {config.calculators.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCalculatorModel(calc.id)}
                      className="p-1.5 rounded hover:bg-red-100 text-slate-400 hover:text-[#C8102E] cursor-pointer"
                      title="Gỡ dòng máy này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-slate-600">{calc.moetCircularRef}</p>

              <div className="flex items-center gap-4 pt-1 border-t border-slate-200 text-xs">
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={calc.enabledOnFrontend}
                    onChange={() => handleToggleCalcField(calc.id, 'enabledOnFrontend')}
                  />
                  <span>Cho dùng ngoài Frontend</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={calc.allowedInExamMode}
                    onChange={() => handleToggleCalcField(calc.id, 'allowedInExamMode')}
                  />
                  <span>Cho phép khi Làm bài kiểm tra</span>
                </label>
              </div>
            </div>
          ))}
        </div>

        {/* Add / Upgrade New MOET Model Form */}
        <form
          onSubmit={handleAddCalculatorModel}
          className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3"
        >
          <p className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#C8102E]" />
            <span>Bổ sung dòng Máy tính mới theo Quy định cập nhật của Bộ GD&ĐT</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <input
              type="text"
              value={newCalcName}
              onChange={(e) => setNewCalcName(e.target.value)}
              placeholder="Tên dòng máy mới (VD: Casio fx-880BTG Pro)"
              className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
            />
            <input
              type="text"
              value={newCalcBrand}
              onChange={(e) => setNewCalcBrand(e.target.value)}
              placeholder="Hãng sản xuất (Casio / Vinacal / Flexio)"
              className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
            />
            <select
              value={newCalcProfile}
              onChange={(e) => setNewCalcProfile(e.target.value as MoetCalculatorEngineProfile)}
              className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="casio_580vnx">Nhân giả lập Casio fx-580VN X</option>
              <option value="casio_880btg">Nhân giả lập Casio fx-880BTG</option>
              <option value="vinacal_680ex">Nhân giả lập Vinacal 680EX Plus (Lim/Parabol)</option>
              <option value="flexio_fx799vn">Nhân giả lập Flexio Fx799VN (Oxyz)</option>
            </select>
            <input
              type="text"
              value={newCalcCircular}
              onChange={(e) => setNewCalcCircular(e.target.value)}
              placeholder="Số Công văn / Quy chế Bộ GD&ĐT"
              className="px-3 py-2 border border-slate-300 rounded-lg bg-white sm:col-span-2"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newCalcBadge}
                onChange={(e) => setNewCalcBadge(e.target.value)}
                placeholder="Nhãn nổi bật"
                className="w-1/2 px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                value={newCalcVersion}
                onChange={(e) => setNewCalcVersion(e.target.value)}
                placeholder="v2.5"
                className="w-1/2 px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-mono"
              />
            </div>
          </div>
          <button
            type="submit"
            className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#173d6b] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm dòng máy vào danh mục</span>
          </button>
        </form>
      </section>

      {/* SECTION 2: ANTI-ACCOUNT-SHARING & PARENT 2-SLOT CONCURRENCY */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <h3 className="font-display text-base font-bold text-[#0F2D52]">
              2. Bảo mật Chống dùng chung Tài khoản Học sinh & Định mức 2 Phụ huynh Dự thính (Cha & Mẹ)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Làm mới giám sát</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <label className="font-bold text-slate-700 block">
              Xử lý khi phát hiện Học sinh đăng nhập từ 2 vị trí / IP khác nhau
            </label>
            <select
              value={config.securityPolicy.studentDuplicateAction}
              onChange={(e) =>
                setConfig({
                  ...config,
                  securityPolicy: {
                    ...config.securityPolicy,
                    studentDuplicateAction:
                      e.target.value === 'kick_previous' ? 'kick_previous' : 'block_second',
                  },
                })
              }
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
            >
              <option value="block_second">Chặn ngay thiết bị thứ 2 (Khuyên dùng · Chống chia sẻ TK)</option>
              <option value="kick_previous">Đẩy thiết bị cũ ra & báo cảnh báo Giáo viên</option>
            </select>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <label className="font-bold text-slate-700 block">
              Số Phụ huynh dự thính tối đa / 1 Học sinh (khác IP / vị trí)
            </label>
            <input
              type="number"
              min={1}
              max={4}
              value={config.securityPolicy.parentMaxConcurrentPerStudent}
              onChange={(e) =>
                setConfig({
                  ...config,
                  securityPolicy: {
                    ...config.securityPolicy,
                    parentMaxConcurrentPerStudent: Math.max(1, Math.min(4, Number(e.target.value) || 2)),
                  },
                })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono font-bold tabular-nums"
            />
            <p className="text-[11px] text-slate-500">
              Mặc định <strong>2 người</strong> (Cha và Mẹ dự thính đồng thời ở 2 nơi khác nhau).
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <p className="font-bold text-slate-700">Lớp nhận diện thông minh</p>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.securityPolicy.detectIpAndDeviceFingerprint}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    securityPolicy: {
                      ...config.securityPolicy,
                      detectIpAndDeviceFingerprint: e.target.checked,
                    },
                  })
                }
              />
              <span>Kết hợp IP + Dấu vân tay thiết bị + Heartbeat</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.securityPolicy.allowTeacherDeviceOverride}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    securityPolicy: {
                      ...config.securityPolicy,
                      allowTeacherDeviceOverride: e.target.checked,
                    },
                  })
                }
              />
              <span>Cho phép Giáo viên duyệt đổi máy 1 chạm</span>
            </label>
          </div>
        </div>

        {/* Live Alerts & Active Sessions Monitor */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
            <h4 className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-700" />
              <span>Phiên đang trực tuyến trong phòng học ({sessions.length})</span>
            </h4>
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-500">
                Chưa có phiên học trực tuyến nào đang mở. Mở Lớp học ZPD (#zpd) để theo dõi trực tiếp.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {sessions.map((s) => (
                  <div
                    key={s.sessionId}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">
                        {s.displayName}{' '}
                        <span className="font-normal text-slate-500">({s.role})</span>
                      </p>
                      <p className="text-[11px] text-slate-600 font-mono truncate">
                        {s.maskedIp} · {s.deviceSummary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRevokeSession(s.sessionId)}
                      className="px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-[#C8102E] text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      Thu hồi
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
            <h4 className="text-xs font-bold text-[#C8102E]">
              Nhật ký Cảnh báo Chia sẻ TK & Vượt suất Phụ huynh ({alerts.length})
            </h4>
            {alerts.length === 0 ? (
              <p className="text-xs text-slate-500">
                Chưa phát hiện bất thường nào. Mọi phiên đăng nhập đều hợp lệ.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {alerts.slice(0, 8).map((al) => (
                  <div
                    key={al.id}
                    className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                      al.resolved
                        ? 'bg-slate-50 border-slate-200 text-slate-600'
                        : 'bg-red-50 border-red-200 text-slate-900'
                    }`}
                  >
                    <p className="font-bold">{al.messageVi}</p>
                    <p className="text-[11px] text-slate-600">{al.actionTaken}</p>
                    {!al.resolved && (
                      <div className="flex items-center gap-2 pt-1">
                        {al.type === 'student_duplicate_login' && (
                          <button
                            type="button"
                            onClick={() => void handleResolveAlert(al.id, 'approve_device_switch')}
                            className="px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserCheck className="w-3 h-3" />
                            <span>Chấp thuận đổi máy</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleResolveAlert(al.id, 'keep_blocked')}
                          className="px-2.5 py-1 rounded bg-slate-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Giữ khóa
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 3: CONTROLLED SOCIAL SHARING & VIRAL GROWTH */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <Share2 className="w-5 h-5 text-[#C8102E]" />
          <h3 className="font-display text-base font-bold text-[#0F2D52]">
            3. Kiểm soát Chia sẻ Mạng xã hội & Lan tỏa Thương hiệu Miễn phí (Facebook / Zalo / PNG Card)
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-2.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.socialSharePolicy.enabled}
              onChange={(e) =>
                setConfig({
                  ...config,
                  socialSharePolicy: { ...config.socialSharePolicy, enabled: e.target.checked },
                })
              }
            />
            <span>Kích hoạt Hệ thống Chia sẻ MXH toàn nền tảng</span>
          </label>
          <label className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-2.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.socialSharePolicy.allowResourceShare}
              onChange={(e) =>
                setConfig({
                  ...config,
                  socialSharePolicy: {
                    ...config.socialSharePolicy,
                    allowResourceShare: e.target.checked,
                  },
                })
              }
            />
            <span>Cho phép chia sẻ Tài liệu / Đề thi (các mục Admin đã mở khóa)</span>
          </label>
          <label className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-2.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.socialSharePolicy.allowAchievementCards}
              onChange={(e) =>
                setConfig({
                  ...config,
                  socialSharePolicy: {
                    ...config.socialSharePolicy,
                    allowAchievementCards: e.target.checked,
                  },
                })
              }
            />
            <span>Cho phép Học sinh / Phụ huynh tải & chia sẻ Thẻ Thành tích PNG</span>
          </label>
          <label className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-2.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.socialSharePolicy.allowCenterActivitiesShare}
              onChange={(e) =>
                setConfig({
                  ...config,
                  socialSharePolicy: {
                    ...config.socialSharePolicy,
                    allowCenterActivitiesShare: e.target.checked,
                  },
                })
              }
            />
            <span>Cho phép chia sẻ Hoạt động & Thành quả nổi bật của Trung tâm</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Hashtag mặc định kèm bài chia sẻ (cách nhau bởi dấu cách)
            </label>
            <input
              type="text"
              value={hashtagsDraft}
              onChange={(e) => setHashtagsDraft(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Mã chiến dịch UTM theo dõi nguồn lan tỏa tự nhiên
            </label>
            <input
              type="text"
              value={config.socialSharePolicy.referralUtmSource}
              onChange={(e) =>
                setConfig({
                  ...config,
                  socialSharePolicy: {
                    ...config.socialSharePolicy,
                    referralUtmSource: e.target.value,
                  },
                })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">
              Thông điệp thương hiệu in trên Thẻ ảnh Thành tích PNG
            </label>
            <input
              type="text"
              value={config.socialSharePolicy.centerShareTagline}
              onChange={(e) =>
                setConfig({
                  ...config,
                  socialSharePolicy: {
                    ...config.socialSharePolicy,
                    centerShareTagline: e.target.value,
                  },
                })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </section>

      {/* SECTION 4: SYNCHRONIZED CLASSROOM WHITEBOARD, PERSONAL DRIVE & ACTIVE MIC GOVERNANCE */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Mic className="w-5 h-5 text-[#0F2D52]" />
            <h3 className="font-display text-base font-bold text-[#0F2D52]">
              4. Đồng bộ Bảng vẽ Toán, Google Drive cá nhân &amp; Quản trị Micro Chủ động (Ưu tiên Khẩn cấp)
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-emerald-800">
            Đồng bộ tức thì tới tất cả lớp học #zpd đang mở
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {/* Whiteboard Default Mode */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <label className="font-bold text-slate-700 block">
              Chế độ công cụ Bảng vẽ Toán mặc định
            </label>
            <select
              value={config.classroomControlPolicy.defaultWhiteboardMode}
              onChange={(e) =>
                setConfig({
                  ...config,
                  classroomControlPolicy: {
                    ...config.classroomControlPolicy,
                    defaultWhiteboardMode: e.target.value === 'advanced' ? 'advanced' : 'simple',
                  },
                })
              }
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
            >
              <option value="simple">Đơn giản (Gọn nhẹ, ít xao nhãng — HS tự bật Nâng cao khi cần)</option>
              <option value="advanced">Nâng cao (Hiện sẵn Nắn hình AI, Thước, Mindmap, Bảng biến thiên)</option>
            </select>
          </div>

          {/* Calculator Dock Corner */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <label className="font-bold text-slate-700 block">
              Góc thu gọn mặc định của Máy tính GD&amp;ĐT
            </label>
            <select
              value={config.classroomControlPolicy.calculatorDefaultDockCorner}
              onChange={(e) =>
                setConfig({
                  ...config,
                  classroomControlPolicy: {
                    ...config.classroomControlPolicy,
                    calculatorDefaultDockCorner:
                      e.target.value === 'bottom-left' ? 'bottom-left' : 'bottom-right',
                  },
                })
              }
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
            >
              <option value="bottom-right">Góc dưới bên phải (Khuyên dùng)</option>
              <option value="bottom-left">Góc dưới bên trái</option>
            </select>
          </div>

          {/* Drive & AI OCR toggles */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <p className="font-bold text-slate-700">Tiện ích mở rộng trên Bảng cá nhân</p>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.classroomControlPolicy.allowPersonalGoogleDrive}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    classroomControlPolicy: {
                      ...config.classroomControlPolicy,
                      allowPersonalGoogleDrive: e.target.checked,
                    },
                  })
                }
              />
              <span>Cho phép Thầy &amp; Trò chọn ảnh/PDF từ Google Drive cá nhân</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.classroomControlPolicy.allowAiHandwritingToLatex}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    classroomControlPolicy: {
                      ...config.classroomControlPolicy,
                      allowAiHandwritingToLatex: e.target.checked,
                    },
                  })
                }
              />
              <span>Bật nút AI chuyển Nét vẽ tay → Công thức LaTeX chuẩn</span>
            </label>
          </div>
        </div>

        {/* Active Mic Governance Controls */}
        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3 text-xs">
          <p className="font-bold text-[#0F2D52]">
            Chính sách Quản trị Micro Chủ động (Giáo viên nắm quyền tối cao · Giành mic khẩn cấp 1 lần)
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Thời gian chờ hồi quyền &quot;Nói ưu tiên khẩn cấp&quot; (Cooldown)
              </label>
              <select
                value={config.classroomControlPolicy.emergencyMicCooldownMinutes}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    classroomControlPolicy: {
                      ...config.classroomControlPolicy,
                      emergencyMicCooldownMinutes: Number(e.target.value),
                    },
                  })
                }
                className="w-full px-2.5 py-2 border border-amber-300 rounded-lg bg-white font-semibold"
              >
                <option value={0}>Chỉ Giáo viên bấm mở lại mới có lượt 2</option>
                <option value={3}>3 phút tự hồi quyền</option>
                <option value={5}>5 phút tự hồi quyền (Khuyên dùng)</option>
                <option value={10}>10 phút tự hồi quyền</option>
                <option value={15}>15 phút tự hồi quyền</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Thời lượng tối đa mỗi lần nói ưu tiên khẩn cấp
              </label>
              <select
                value={config.classroomControlPolicy.emergencyMicMaxDurationSec}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    classroomControlPolicy: {
                      ...config.classroomControlPolicy,
                      emergencyMicMaxDurationSec: Number(e.target.value),
                    },
                  })
                }
                className="w-full px-2.5 py-2 border border-amber-300 rounded-lg bg-white font-semibold"
              >
                <option value={15}>15 giây (Tự trả mic về Thầy)</option>
                <option value={20}>20 giây (Khuyên dùng · Tự trả mic)</option>
                <option value={30}>30 giây (Tự trả mic về Thầy)</option>
                <option value={45}>45 giây (Tự trả mic về Thầy)</option>
              </select>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={config.classroomControlPolicy.masterMuteStudentsByDefault}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      classroomControlPolicy: {
                        ...config.classroomControlPolicy,
                        masterMuteStudentsByDefault: e.target.checked,
                      },
                    })
                  }
                />
                <span>Khóa Mic học sinh mặc định (Giơ tay chờ Thầy cấp)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={config.classroomControlPolicy.emergencyMicEnabled}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      classroomControlPolicy: {
                        ...config.classroomControlPolicy,
                        emergencyMicEnabled: e.target.checked,
                      },
                    })
                  }
                />
                <span>Cho phép nút &quot;Nói ưu tiên khẩn cấp (1 lần)&quot;</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={config.classroomControlPolicy.allowTeacherOverrideMicPolicy}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      classroomControlPolicy: {
                        ...config.classroomControlPolicy,
                        allowTeacherOverrideMicPolicy: e.target.checked,
                      },
                    })
                  }
                />
                <span>Cho phép Giáo viên tùy chỉnh thời gian hồi ngay trong lớp</span>
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: EXAM STUDIO (#exam-studio) FREE vs PAID / AI PRO FEATURE MATRIX */}
      {(() => {
        const examPolicy = resolveExamStudioFeaturePolicy(config.examStudioFeaturePolicy);
        const toggleFeature = (key: ExamStudioFeatureKey, tier: 'free' | 'pro', value: boolean) => {
          setConfig({
            ...config,
            examStudioFeaturePolicy: {
              ...examPolicy,
              features: {
                ...examPolicy.features,
                [key]: {
                  ...examPolicy.features[key],
                  ...(tier === 'free' ? { enabledForFree: value } : { enabledForPro: value }),
                },
              },
            },
          });
        };

        return (
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F2D52]">
                  Phân Quyền Trình Soạn Thảo Đề Thi (#exam-studio) — Miễn Phí vs Trả Phí / AI Pro
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Admin quyết định bật/tắt độc lập từng công cụ minh họa (3D, Đồ thị 2D, Bảng biến thiên/Vẽ tay, Mã QR Meet), mẫu trang in nâng cao, phiếu tô OMR và xuất file cho tài khoản Thường và gói Trả phí / AI Pro.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-[#0F2D52] bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                  <span>Giới hạn Mẫu In (Tài khoản Thường):</span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={examPolicy.freeMaxSavedPrintTemplates}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        examStudioFeaturePolicy: {
                          ...examPolicy,
                          freeMaxSavedPrintTemplates: Math.max(
                            0,
                            Math.min(20, Number(e.target.value) || 0)
                          ),
                        },
                      })
                    }
                    className="w-14 h-7 px-2 rounded border border-slate-300 bg-white font-mono text-center text-xs"
                  />
                  <span>mẫu</span>
                </label>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[#0F2D52]">
                    <th className="py-2.5 px-3.5 font-bold">Tính năng &amp; Công cụ Soạn Đề</th>
                    <th className="py-2.5 px-3 font-bold text-center w-36">
                      Tài khoản Thường (Miễn phí)
                    </th>
                    <th className="py-2.5 px-3 font-bold text-center w-40">
                      Gói Trả phí / AI Pro
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {EXAM_STUDIO_FEATURE_META.map((item) => {
                    const row = examPolicy.features[item.key];
                    return (
                      <tr key={item.key} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3.5">
                          <p className="font-semibold text-[#0F2D52]">{item.label}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.description}</p>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                            <input
                              type="checkbox"
                              checked={row.enabledForFree}
                              onChange={(e) => toggleFeature(item.key, 'free', e.target.checked)}
                              className="w-4 h-4 accent-[#0F2D52]"
                            />
                            <span>{row.enabledForFree ? 'Cho dùng' : 'Khóa'}</span>
                          </label>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[#C8102E]">
                            <input
                              type="checkbox"
                              checked={row.enabledForPro}
                              onChange={(e) => toggleFeature(item.key, 'pro', e.target.checked)}
                              className="w-4 h-4 accent-[#C8102E]"
                            />
                            <span>{row.enabledForPro ? 'Mở Pro' : 'Tắt'}</span>
                          </label>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}

      <MoetCalculatorWidget
        isOpen={previewCalcOpen}
        onClose={() => setPreviewCalcOpen(false)}
        governanceConfig={config}
        contextLabel="Xem trước cấu hình Backend (Trực tiếp)"
      />
    </div>
  );
};
