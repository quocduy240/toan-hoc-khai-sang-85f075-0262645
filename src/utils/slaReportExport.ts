import type { Lang } from '../types/app';
import type {
  KnowledgeProposalRecord,
  OpsRole,
  ProposalCategory,
  ProposalOwnerRole,
  ProposalPriority,
  ProposalStatus,
} from '../types/operations';

export type SlaBucket = 'overdue' | 'approaching' | 'on_track' | 'closed';

export interface SlaExportRow {
  proposal: KnowledgeProposalRecord;
  bucket: SlaBucket;
  hoursDelta: number;
  elapsedPercent: number;
  slaTargetHours: number;
}

export interface SlaExportTierStat {
  tier: ProposalPriority;
  slaHours: number;
  total: number;
  overdue: number;
  approaching: number;
  closed: number;
  compliance: number;
}

export interface SlaExportPayload {
  lang: Lang;
  exportedBy: string;
  filterSummary: string;
  summary: {
    total: number;
    overdue: number;
    approaching: number;
    onTrack: number;
    closed: number;
    complianceRate: number;
  };
  tierStats: SlaExportTierStat[];
  rows: SlaExportRow[];
}

export interface SlaJsonExportRow extends SlaExportRow {
  elapsedHours: number;
  totalWindowHours: number;
  isClosed: boolean;
  closedOnTime: boolean;
  turnaroundPercent: number | null;
}

export interface SlaJsonExportPayload {
  lang: Lang;
  exportedBy: string;
  activeFilterSummary: string;
  matchedProposalCodes: string[];
  summary: SlaExportPayload['summary'];
  tierStats: SlaExportTierStat[];
  allRows: SlaJsonExportRow[];
}

const PRIORITY_LEVEL_TEXT: Record<ProposalPriority, { vi: string; en: string }> = {
  P1: { vi: 'Cao', en: 'High' },
  P2: { vi: 'Trung bình', en: 'Medium' },
  P3: { vi: 'Thấp', en: 'Low' },
};

const ROLE_TEXT: Record<OpsRole, { vi: string; en: string }> = {
  admin: { vi: 'Quản trị Web', en: 'Web Admin' },
  teacher: { vi: 'Giáo viên', en: 'Teacher' },
  parent: { vi: 'Phụ huynh', en: 'Parent' },
  student: { vi: 'Người học', en: 'Student' },
  applicant: { vi: 'Người đăng ký', en: 'Applicant' },
};

const CATEGORY_TEXT: Record<ProposalCategory, { vi: string; en: string }> = {
  webapp: { vi: 'Cải tiến Webapp', en: 'Webapp' },
  pedagogy: { vi: 'Phương pháp & Bài giảng', en: 'Pedagogy' },
  schedule_tuition: { vi: 'Lịch học & Học phí', en: 'Schedule & Tuition' },
  care_ops: { vi: 'Vận hành & Chăm sóc', en: 'Care Ops' },
};

const OWNER_TEXT: Record<ProposalOwnerRole, { vi: string; en: string }> = {
  admin: { vi: 'Quản trị Web', en: 'Web Admin' },
  teacher: { vi: 'Giáo viên', en: 'Teacher' },
  coordinator: { vi: 'Giáo vụ & Điều phối', en: 'Coordinator' },
};

const STATUS_TEXT: Record<ProposalStatus, { vi: string; en: string }> = {
  new: { vi: 'Mới gửi', en: 'New' },
  triaged: { vi: 'Đã phân luồng', en: 'Routed' },
  in_progress: { vi: 'Đang xử lý', en: 'In Progress' },
  resolved: { vi: 'Đã xử lý', en: 'Resolved' },
  verified: { vi: 'Đã nghiệm thu', en: 'Verified' },
};

const BUCKET_TEXT: Record<SlaBucket, { vi: string; en: string }> = {
  overdue: { vi: 'Quá hạn SLA', en: 'Overdue' },
  approaching: { vi: 'Sắp đến hạn', en: 'Approaching' },
  on_track: { vi: 'Trong hạn', en: 'On Track' },
  closed: { vi: 'Hoàn tất SLA', en: 'SLA Closed' },
};

function formatDateTime(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDurationLabel(bucket: SlaBucket, hoursDelta: number, lang: Lang): string {
  if (bucket === 'closed') {
    return lang === 'vi' ? 'Đạt SLA' : 'Completed';
  }
  const abs = Math.abs(hoursDelta);
  const mag =
    abs < 1
      ? lang === 'vi'
        ? `${Math.max(1, Math.round(abs * 60))} phút`
        : `${Math.max(1, Math.round(abs * 60))}m`
      : abs < 24
        ? `${abs.toFixed(1)}h`
        : lang === 'vi'
          ? `${Math.floor(abs / 24)} ngày ${Math.round(abs % 24)}h`
          : `${Math.floor(abs / 24)}d ${Math.round(abs % 24)}h`;
  if (bucket === 'overdue') {
    return lang === 'vi' ? `Quá hạn ${mag}` : `Overdue ${mag}`;
  }
  return lang === 'vi' ? `Còn ${mag}` : `${mag} left`;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and applies RFC 4180 quoting.
 */
function escapeCsvCell(raw: unknown): string {
  let str = String(raw ?? '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ============================================================================
// 1. CSV EXPORT (UTF-8 WITH BOM FOR EXCEL / GOOGLE SHEETS)
// ============================================================================

export function downloadSlaReportCsv(payload: SlaExportPayload): void {
  if (typeof document === 'undefined') return;
  const { lang, rows, summary, exportedBy, filterSummary } = payload;

  const metaLines: string[][] =
    lang === 'vi'
      ? [
          ['BÁO CÁO SLA XỬ LÝ ĐỀ XUẤT — TOÁN HỌC KHAI SÁNG'],
          ['Ngày xuất', formatDateTime(new Date().toISOString(), lang), 'Người xuất', exportedBy],
          [
            'Phạm vi lọc',
            filterSummary,
            'Tỷ lệ tuân thủ SLA',
            `${summary.complianceRate}% (${summary.total - summary.overdue}/${summary.total})`,
          ],
          [
            'Quá hạn SLA',
            String(summary.overdue),
            'Sắp đến hạn (<=6h)',
            String(summary.approaching),
            'Trong hạn',
            String(summary.onTrack),
            'Hoàn tất',
            String(summary.closed),
          ],
          [],
        ]
      : [
          ['PROPOSAL SLA COMPLIANCE REPORT — TOÁN HỌC KHAI SÁNG'],
          ['Issued At', formatDateTime(new Date().toISOString(), lang), 'Exported By', exportedBy],
          [
            'Filter Scope',
            filterSummary,
            'SLA Compliance Rate',
            `${summary.complianceRate}% (${summary.total - summary.overdue}/${summary.total})`,
          ],
          [
            'Overdue',
            String(summary.overdue),
            'Approaching (<=6h)',
            String(summary.approaching),
            'On Track',
            String(summary.onTrack),
            'Closed',
            String(summary.closed),
          ],
          [],
        ];

  const headers =
    lang === 'vi'
      ? [
          'Mã đề xuất',
          'Mức ưu tiên',
          'Định mức SLA (giờ)',
          'Chủ đề',
          'Tiêu đề đề xuất',
          'Người gửi',
          'Vai trò người gửi',
          'Người phụ trách',
          'Đơn vị xử lý',
          'Trạng thái quy trình',
          'Trạng thái SLA',
          'Chênh lệch SLA (giờ)',
          'Tiêu hao SLA (%)',
          'Hạn SLA',
          'Ngày tạo',
          'Hài lòng (1-5)',
          'Kết quả xử lý',
        ]
      : [
          'Proposal Code',
          'Priority',
          'SLA Target (h)',
          'Category',
          'Title',
          'Submitter',
          'Submitter Role',
          'Assignee',
          'Owner Unit',
          'Workflow Status',
          'SLA Status',
          'SLA Delta (h)',
          'SLA Elapsed (%)',
          'SLA Deadline',
          'Created At',
          'Satisfaction (1-5)',
          'Resolution Note',
        ];

  const dataRows = rows.map((item) => {
    const p = item.proposal;
    return [
      p.proposalCode,
      p.priority,
      item.slaTargetHours,
      CATEGORY_TEXT[p.category][lang],
      p.title,
      p.submitterName,
      ROLE_TEXT[p.submitterRole][lang],
      p.assigneeName,
      OWNER_TEXT[p.ownerRole][lang],
      STATUS_TEXT[p.status][lang],
      BUCKET_TEXT[item.bucket][lang],
      item.bucket === 'closed' ? '0' : item.hoursDelta.toFixed(1),
      `${item.elapsedPercent}%`,
      formatDateTime(p.slaDueAtIso, lang),
      formatDateTime(p.createdAtIso, lang),
      p.satisfactionRating > 0 ? p.satisfactionRating : '',
      p.resolutionNote || '',
    ];
  });

  const csvBody = [...metaLines, headers, ...dataRows]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\r\n');

  // Prepend UTF-8 BOM so Microsoft Excel preserves Vietnamese diacritics
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const dateStamp = formatDateStamp();
  const filename =
    lang === 'vi'
      ? `toan-hoc-khai-sang-bao-cao-sla-${dateStamp}.csv`
      : `toan-hoc-khai-sang-sla-report-${dateStamp}.csv`;

  triggerFileDownload(blob, filename);
}

// ============================================================================
// 1B. FULL SYSTEM ARCHIVE & ANALYTICS JSON EXPORT
// ============================================================================

export function downloadSlaReportJson(payload: SlaJsonExportPayload): void {
  if (typeof document === 'undefined') return;
  const { lang, exportedBy, activeFilterSummary, matchedProposalCodes, summary, tierStats, allRows } =
    payload;

  const exportedAtIso = new Date().toISOString();
  const archiveDocument = {
    schemaVersion: '1.0.0',
    system: 'Toán Học Khai Sáng — Operations & SLA Control Portal',
    domain: 'toankhaisang.app',
    slogan: 'Trao Trí Thức - Gửi Yêu Thương',
    exportedAtIso,
    exportedBy,
    scope: 'all_sla_tickets',
    activeViewFilter: {
      summary: activeFilterSummary,
      matchedCount: matchedProposalCodes.length,
      totalCount: allRows.length,
      matchedProposalCodes,
    },
    summary: {
      total: summary.total,
      overdue: summary.overdue,
      approaching: summary.approaching,
      onTrack: summary.onTrack,
      closed: summary.closed,
      complianceRatePercent: summary.complianceRate,
    },
    tierStats: tierStats.map((t) => ({
      tier: t.tier,
      priorityLevel: PRIORITY_LEVEL_TEXT[t.tier][lang],
      slaTargetHours: t.slaHours,
      total: t.total,
      overdue: t.overdue,
      approaching: t.approaching,
      closed: t.closed,
      complianceRatePercent: t.compliance,
    })),
    tickets: allRows.map((item) => {
      const p = item.proposal;
      return {
        id: p.id,
        proposalCode: p.proposalCode,
        title: p.title,
        description: p.description,
        category: p.category,
        categoryLabel: CATEGORY_TEXT[p.category][lang],
        priority: p.priority,
        priorityLevel: PRIORITY_LEVEL_TEXT[p.priority][lang],
        ownerRole: p.ownerRole,
        ownerRoleLabel: OWNER_TEXT[p.ownerRole][lang],
        assigneeUid: p.assigneeUid,
        assigneeName: p.assigneeName,
        submitterUid: p.submitterUid,
        submitterName: p.submitterName,
        submitterRole: p.submitterRole,
        submitterRoleLabel: ROLE_TEXT[p.submitterRole][lang],
        workflowStatus: p.status,
        workflowStatusLabel: STATUS_TEXT[p.status][lang],
        sla: {
          bucket: item.bucket,
          bucketLabel: BUCKET_TEXT[item.bucket][lang],
          targetHours: item.slaTargetHours,
          totalWindowHours: Number(item.totalWindowHours.toFixed(2)),
          elapsedHours: Number(item.elapsedHours.toFixed(2)),
          hoursDelta: item.isClosed ? 0 : Number(item.hoursDelta.toFixed(2)),
          elapsedPercent: item.elapsedPercent,
          isClosed: item.isClosed,
          closedOnTime: item.isClosed ? item.closedOnTime : null,
          turnaroundPercent: item.turnaroundPercent,
          dueAtIso: p.slaDueAtIso,
        },
        aiRationale: p.aiRationale,
        resolutionNote: p.resolutionNote,
        satisfactionRating: p.satisfactionRating,
        commentsCount: p.comments.length,
        comments: p.comments,
        createdAtIso: p.createdAtIso,
        updatedAtIso: p.updatedAtIso,
      };
    }),
  };

  const jsonBody = JSON.stringify(archiveDocument, null, 2);
  const blob = new Blob([jsonBody], { type: 'application/json;charset=utf-8;' });
  const dateStamp = formatDateStamp();
  const filename =
    lang === 'vi'
      ? `toan-hoc-khai-sang-du-lieu-sla-${dateStamp}.json`
      : `toan-hoc-khai-sang-sla-archive-${dateStamp}.json`;

  triggerFileDownload(blob, filename);
}

// ============================================================================
// 2. MULTI-PAGE A4 PDF 1.4 EXPORT (HIGH-DPI UNICODE CANVAS RASTERIZATION)
// ============================================================================

function asciiToBytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    out[i] = text.charCodeAt(i) & 0xff;
  }
  return out;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binaryStr = window.atob(base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

function buildMultiPageA4PdfFromJpegs(
  pages: Array<{ jpegBytes: Uint8Array; width: number; height: number }>
): Uint8Array<ArrayBuffer> {
  const pageWidthPt = 595.28;
  const pageHeightPt = 841.89;

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  function pushBytes(arr: Uint8Array) {
    chunks.push(arr);
    cursor += arr.length;
  }

  function pushAscii(str: string) {
    pushBytes(asciiToBytes(str));
  }

  pushAscii('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Object 1: Catalog
  offsets.push(cursor);
  pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Object 2: Pages Tree — each page uses 3 objects: Page (3 + 3*i), Image (4 + 3*i), Content (5 + 3*i)
  const kidRefs = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  offsets.push(cursor);
  pushAscii(`2 0 obj\n<< /Type /Pages /Kids [${kidRefs}] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((page, i) => {
    const pageObjNum = 3 + i * 3;
    const imgObjNum = 4 + i * 3;
    const contentObjNum = 5 + i * 3;

    offsets.push(cursor);
    pushAscii(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt.toFixed(2)} ${pageHeightPt.toFixed(2)}] /Resources << /XObject << /Im0 ${imgObjNum} 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );

    offsets.push(cursor);
    pushAscii(
      `${imgObjNum} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushAscii('\nendstream\nendobj\n');

    const contentStream = `q\n${pageWidthPt.toFixed(2)} 0 0 ${pageHeightPt.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
    offsets.push(cursor);
    pushAscii(
      `${contentObjNum} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
    );
  });

  const xrefStart = cursor;
  pushAscii(`xref\n0 ${offsets.length + 1}\n`);
  pushAscii('0000000000 65535 f \n');
  for (const offset of offsets) {
    pushAscii(`${String(offset).padStart(10, '0')} 00000 n \n`);
  }
  pushAscii(
    `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  const totalBytes = new Uint8Array(new ArrayBuffer(cursor));
  let pos = 0;
  for (const chunk of chunks) {
    totalBytes.set(chunk, pos);
    pos += chunk.length;
  }
  return totalBytes;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

export async function downloadSlaReportPdf(payload: SlaExportPayload): Promise<void> {
  if (typeof document === 'undefined') return;
  if (document.fonts && typeof document.fonts.ready?.then === 'function') {
    await document.fonts.ready;
  }

  const { lang, summary, tierStats, rows, exportedBy, filterSummary } = payload;
  const width = 1240;
  const height = 1754;
  const marginX = 76;
  const contentWidth = width - marginX * 2;

  const displayFont = '"Plus Jakarta Sans", "Be Vietnam Pro", system-ui, sans-serif';
  const bodyFont = '"Be Vietnam Pro", system-ui, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, monospace';

  const issuedAt = formatDateTime(new Date().toISOString(), lang);
  const reportCode = `SLA-${formatDateStamp().replace(/-/g, '')}`;

  // Paginate rows: 8 rows on page 1 (which includes KPI summary + Tier stats), 13 rows on subsequent pages
  const pageChunks: SlaExportRow[][] = [];
  if (rows.length === 0) {
    pageChunks.push([]);
  } else {
    pageChunks.push(rows.slice(0, 8));
    for (let i = 8; i < rows.length; i += 13) {
      pageChunks.push(rows.slice(i, i + 13));
    }
  }

  const renderedPages: Array<{ jpegBytes: Uint8Array; width: number; height: number }> = [];

  pageChunks.forEach((chunk, pageIndex) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to initialize canvas context for SLA PDF export.');
    }

    // White background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    const isFirstPage = pageIndex === 0;
    const headerHeight = isFirstPage ? 196 : 112;

    // Top Navy Header Band
    ctx.fillStyle = '#0B192C';
    ctx.fillRect(0, 0, width, headerHeight);
    ctx.fillStyle = '#C8102E';
    ctx.fillRect(0, headerHeight, width, 5);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${isFirstPage ? 34 : 24}px ${displayFont}`;
    ctx.fillText(
      lang === 'vi'
        ? 'Toán Học Khai Sáng · Báo cáo SLA Đề xuất'
        : 'Toán Học Khai Sáng · Proposal SLA Report',
      marginX,
      isFirstPage ? 74 : 58
    );

    if (isFirstPage) {
      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 19px ${bodyFont}`;
      ctx.fillText(
        lang === 'vi'
          ? `Phạm vi: ${filterSummary} · Người xuất: ${exportedBy}`
          : `Scope: ${filterSummary} · Exported by: ${exportedBy}`,
        marginX,
        118
      );
      ctx.fillStyle = '#94A3B8';
      ctx.font = `500 17px ${bodyFont}`;
      ctx.fillText(
        lang === 'vi'
          ? 'Cổng Vận Hành 5 Vai Trò · Theo dõi định mức SLA (P1: 4h · P2: 24h · P3: 72h)'
          : '5-Role Operations Portal · SLA Monitoring (P1: 4h · P2: 24h · P3: 72h)',
        marginX,
        158
      );
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FF6B81';
    ctx.font = `600 18px ${monoFont}`;
    ctx.fillText(reportCode, width - marginX, isFirstPage ? 72 : 52);
    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 16px ${monoFont}`;
    ctx.fillText(
      `${issuedAt} · ${pageIndex + 1}/${pageChunks.length}`,
      width - marginX,
      isFirstPage ? 106 : 82
    );
    ctx.textAlign = 'left';

    let y = headerHeight + 44;

    if (isFirstPage) {
      // Section 01: 4-Column SLA Health KPIs
      const gap = 20;
      const cardW = (contentWidth - gap * 3) / 4;
      const cardH = 128;

      const kpis = [
        {
          label: lang === 'vi' ? 'Tỷ lệ tuân thủ SLA' : 'SLA Compliance',
          value: `${summary.complianceRate}%`,
          sub: `${summary.total - summary.overdue}/${summary.total} ${lang === 'vi' ? 'đạt chuẩn' : 'on target'}`,
          color:
            summary.complianceRate >= 85
              ? '#15803D'
              : summary.complianceRate >= 65
                ? '#B45309'
                : '#C8102E',
        },
        {
          label: lang === 'vi' ? 'Quá hạn SLA' : 'Overdue SLA',
          value: String(summary.overdue),
          sub: lang === 'vi' ? 'Cần can thiệp ngay' : 'Immediate action',
          color: '#C8102E',
        },
        {
          label: lang === 'vi' ? 'Sắp đến hạn (<=6h)' : 'Approaching (<=6h)',
          value: String(summary.approaching),
          sub: lang === 'vi' ? 'Ưu tiên xử lý sớm' : 'Prioritize turnaround',
          color: '#B45309',
        },
        {
          label: lang === 'vi' ? 'Hoàn tất / Đúng hạn' : 'Closed / On Track',
          value: `${summary.closed}/${summary.total}`,
          sub: `${summary.onTrack} ${lang === 'vi' ? 'đang xử lý đúng hạn' : 'in progress'}`,
          color: '#0B192C',
        },
      ];

      kpis.forEach((kpi, idx) => {
        const cx = marginX + idx * (cardW + gap);
        drawRoundedRect(ctx, cx, y, cardW, cardH, 10);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#64748B';
        ctx.font = `600 16px ${bodyFont}`;
        ctx.fillText(kpi.label, cx + 20, y + 34);

        ctx.fillStyle = kpi.color;
        ctx.font = `700 34px ${monoFont}`;
        ctx.fillText(kpi.value, cx + 20, y + 82);

        ctx.fillStyle = '#475569';
        ctx.font = `500 14px ${bodyFont}`;
        ctx.fillText(kpi.sub, cx + 20, y + 110);
      });

      y += cardH + 28;

      // Section 02: P1 / P2 / P3 Tier Breakdown Strip
      const tierGap = 20;
      const tierW = (contentWidth - tierGap * 2) / 3;
      const tierH = 92;

      tierStats.forEach((tier, idx) => {
        const tx = marginX + idx * (tierW + tierGap);
        drawRoundedRect(ctx, tx, y, tierW, tierH, 10);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#0B192C';
        ctx.font = `700 18px ${monoFont}`;
        ctx.fillText(`${tier.tier} · SLA ${tier.slaHours}h`, tx + 18, y + 32);

        ctx.textAlign = 'right';
        ctx.fillStyle = tier.overdue > 0 ? '#C8102E' : '#15803D';
        ctx.font = `700 16px ${monoFont}`;
        ctx.fillText(`${tier.compliance}%`, tx + tierW - 18, y + 32);
        ctx.textAlign = 'left';

        // Progress bar
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(tx + 18, y + 44, tierW - 36, 8);
        ctx.fillStyle =
          tier.overdue > 0 ? '#C8102E' : tier.approaching > 0 ? '#D97706' : '#16A34A';
        ctx.fillRect(tx + 18, y + 44, ((tierW - 36) * tier.compliance) / 100, 8);

        ctx.fillStyle = '#475569';
        ctx.font = `500 14px ${monoFont}`;
        ctx.fillText(
          `${tier.total} ${lang === 'vi' ? 'mục' : 'items'} · ${tier.overdue} ${
            lang === 'vi' ? 'quá hạn' : 'overdue'
          } · ${tier.closed} ${lang === 'vi' ? 'xong' : 'done'}`,
          tx + 18,
          y + 76
        );
      });

      y += tierH + 42;
    }

    // Section Title for Proposal SLA Ledger
    ctx.fillStyle = '#0B192C';
    ctx.font = `700 22px ${displayFont}`;
    ctx.fillText(
      lang === 'vi'
        ? `Danh sách chi tiết đề xuất & trạng thái SLA (${rows.length} mục)`
        : `Detailed Proposal SLA Ledger (${rows.length} items)`,
      marginX,
      y
    );
    y += 22;

    // Table Container
    const headerRowH = 48;
    const rowH = 104;
    const tableH = headerRowH + Math.max(1, chunk.length) * rowH;

    drawRoundedRect(ctx, marginX, y, contentWidth, tableH, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Table Header
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(marginX + 1, y + 1, contentWidth - 2, headerRowH - 1);

    const col1X = marginX + 18; // Code + Title + Owner
    const col2X = marginX + 570; // Stage
    const col3X = marginX + 740; // SLA Progress & Bar
    const col4X = width - marginX - 18; // Deadline right aligned

    ctx.fillStyle = '#0B192C';
    ctx.font = `700 15px ${bodyFont}`;
    ctx.fillText(lang === 'vi' ? 'Đề xuất & Người phụ trách' : 'Proposal & Assignee', col1X, y + 30);
    ctx.fillText(lang === 'vi' ? 'Trạng thái' : 'Status', col2X, y + 30);
    ctx.fillText(lang === 'vi' ? 'Tiến độ & Cảnh báo SLA' : 'SLA Progress', col3X, y + 30);
    ctx.textAlign = 'right';
    ctx.fillText(lang === 'vi' ? 'Hạn SLA' : 'Deadline', col4X, y + 30);
    ctx.textAlign = 'left';

    if (chunk.length === 0) {
      ctx.fillStyle = '#64748B';
      ctx.font = `500 16px ${bodyFont}`;
      ctx.fillText(
        lang === 'vi' ? 'Không có đề xuất nào trong phạm vi lọc.' : 'No proposals in selected scope.',
        col1X,
        y + headerRowH + 56
      );
    } else {
      chunk.forEach((item, idx) => {
        const ry = y + headerRowH + idx * rowH;
        const p = item.proposal;

        // Subtle semantic highlight for overdue / approaching rows
        if (item.bucket === 'overdue') {
          ctx.fillStyle = '#FEF2F2';
          ctx.fillRect(marginX + 1, ry, contentWidth - 2, rowH);
        } else if (item.bucket === 'approaching') {
          ctx.fillStyle = '#FFFBEB';
          ctx.fillRect(marginX + 1, ry, contentWidth - 2, rowH);
        }

        // Row divider
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(marginX, ry);
        ctx.lineTo(width - marginX, ry);
        ctx.stroke();

        // Col 1: Metadata + Title + Assignee
        ctx.fillStyle = '#C8102E';
        ctx.font = `700 14px ${monoFont}`;
        const metaPrefix = `${p.proposalCode} · ${p.priority} (${item.slaTargetHours}h) · ${CATEGORY_TEXT[p.category][lang]}`;
        ctx.fillText(truncateText(ctx, metaPrefix, 530), col1X, ry + 28);

        ctx.fillStyle = '#0B192C';
        ctx.font = `700 16px ${bodyFont}`;
        ctx.fillText(truncateText(ctx, p.title, 530), col1X, ry + 56);

        ctx.fillStyle = '#475569';
        ctx.font = `400 14px ${bodyFont}`;
        const peopleLine = `${p.assigneeName} (${OWNER_TEXT[p.ownerRole][lang]}) · ${
          lang === 'vi' ? 'Từ: ' : 'By: '
        }${p.submitterName}`;
        ctx.fillText(truncateText(ctx, peopleLine, 530), col1X, ry + 82);

        // Col 2: Workflow Status
        ctx.fillStyle = '#0B192C';
        ctx.font = `600 14px ${bodyFont}`;
        ctx.fillText(STATUS_TEXT[p.status][lang], col2X, ry + 48);
        if (p.satisfactionRating > 0) {
          ctx.fillStyle = '#B45309';
          ctx.font = `600 13px ${monoFont}`;
          ctx.fillText(`${p.satisfactionRating}/5 ★`, col2X, ry + 72);
        }

        // Col 3: Visual SLA Progress Bar + Label
        const slaColor =
          item.bucket === 'overdue'
            ? '#C8102E'
            : item.bucket === 'approaching'
              ? '#B45309'
              : '#15803D';

        ctx.fillStyle = slaColor;
        ctx.font = `700 14px ${monoFont}`;
        ctx.fillText(
          formatDurationLabel(item.bucket, item.hoursDelta, lang),
          col3X,
          ry + 44
        );

        const barW = 190;
        const clampedPct = Math.min(100, Math.max(0, item.elapsedPercent));
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(col3X, ry + 58, barW, 10);
        ctx.fillStyle = slaColor;
        ctx.fillRect(col3X, ry + 58, Math.round((barW * clampedPct) / 100), 10);

        ctx.fillStyle = item.bucket === 'overdue' ? '#C8102E' : '#475569';
        ctx.font = `600 13px ${monoFont}`;
        ctx.fillText(`${item.elapsedPercent}%`, col3X + barW + 10, ry + 68);

        // Col 4: Deadline right-aligned
        ctx.textAlign = 'right';
        ctx.fillStyle = '#334155';
        ctx.font = `500 14px ${monoFont}`;
        ctx.fillText(formatDateTime(p.slaDueAtIso, lang), col4X, ry + 52);
        ctx.textAlign = 'left';
      });
    }

    // Footer
    const footerY = height - 88;
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, footerY);
    ctx.lineTo(width - marginX, footerY);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = `500 15px ${bodyFont}`;
    ctx.fillText(
      lang === 'vi'
        ? 'Toán Học Khai Sáng (toankhaisang.app) · Trao Trí Thức - Gửi Yêu Thương · Báo cáo SLA'
        : 'Toán Học Khai Sáng (toankhaisang.app) · Trao Trí Thức - Gửi Yêu Thương · SLA Report',
      marginX,
      footerY + 34
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748B';
    ctx.font = `600 15px ${monoFont}`;
    ctx.fillText(
      `Page ${pageIndex + 1} / ${pageChunks.length}`,
      width - marginX,
      footerY + 34
    );
    ctx.textAlign = 'left';

    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.93);
    renderedPages.push({
      jpegBytes: dataUrlToUint8Array(jpegDataUrl),
      width,
      height,
    });
  });

  const pdfBytes = buildMultiPageA4PdfFromJpegs(renderedPages);
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const dateStamp = formatDateStamp();
  const filename =
    lang === 'vi'
      ? `toan-hoc-khai-sang-bao-cao-sla-${dateStamp}.pdf`
      : `toan-hoc-khai-sang-sla-report-${dateStamp}.pdf`;

  triggerFileDownload(blob, filename);
}
