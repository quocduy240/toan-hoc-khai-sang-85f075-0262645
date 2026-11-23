import type { Lang } from '../types/app';

export interface WeeklyReportMetric {
  labelVi: string;
  labelEn: string;
  value: string;
  delta: string;
}

export interface WeeklyReportData {
  weekLabelVi: string;
  weekLabelEn: string;
  studentLabelVi: string;
  studentLabelEn: string;
  metrics: WeeklyReportMetric[];
  strengthVi: string;
  strengthEn: string;
  focusNextVi: string;
  focusNextEn: string;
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

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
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

function asciiToBytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    out[i] = text.charCodeAt(i) & 0xff;
  }
  return out;
}

/**
 * Wraps a JPEG byte array into a spec-compliant single-page A4 PDF 1.4 document.
 * Ensures exact xref byte offsets and full Unicode rendering via high-DPI canvas rasterization.
 */
function buildSinglePageA4PdfFromJpeg(
  jpegBytes: Uint8Array,
  imgWidth: number,
  imgHeight: number
): Uint8Array<ArrayBuffer> {
  // Standard A4 dimensions in PDF points (72 pt/in)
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

  // PDF Header + binary marker bytes
  pushAscii('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Object 1: Document Catalog
  offsets.push(cursor);
  pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Object 2: Pages Tree
  offsets.push(cursor);
  pushAscii('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // Object 3: A4 Page
  offsets.push(cursor);
  pushAscii(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt.toFixed(2)} ${pageHeightPt.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // Object 4: Embedded High-DPI JPEG Image XObject
  offsets.push(cursor);
  pushAscii(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushAscii('\nendstream\nendobj\n');

  // Object 5: Page Drawing Content Stream
  const contentStream = `q\n${pageWidthPt.toFixed(2)} 0 0 ${pageHeightPt.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(cursor);
  pushAscii(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // Cross-Reference Table
  const xrefStart = cursor;
  pushAscii(`xref\n0 ${offsets.length + 1}\n`);
  pushAscii('0000000000 65535 f \n');
  for (const offset of offsets) {
    pushAscii(`${String(offset).padStart(10, '0')} 00000 n \n`);
  }

  // Trailer
  pushAscii(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  // Concatenate chunks into a single ArrayBuffer-backed Uint8Array
  const totalBytes = new Uint8Array(new ArrayBuffer(cursor));
  let pos = 0;
  for (const chunk of chunks) {
    totalBytes.set(chunk, pos);
    pos += chunk.length;
  }
  return totalBytes;
}

export async function downloadWeeklyReportPdf(
  report: WeeklyReportData,
  lang: Lang
): Promise<void> {
  if (typeof document === 'undefined') return;

  if (document.fonts && typeof document.fonts.ready?.then === 'function') {
    await document.fonts.ready;
  }

  // A4 portrait at ~150 DPI for crisp screen viewing and home printing
  const width = 1240;
  const height = 1754;
  const marginX = 88;
  const contentWidth = width - marginX * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas context for PDF generation.');
  }

  const displayFont = '"Plus Jakarta Sans", "Be Vietnam Pro", system-ui, sans-serif';
  const bodyFont = '"Be Vietnam Pro", system-ui, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, monospace';

  // Crisp alabaster page background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Top Deep Navy Academic Header Band
  const headerHeight = 236;
  ctx.fillStyle = '#0B192C';
  ctx.fillRect(0, 0, width, headerHeight);

  // Crimson editorial accent bar beneath header
  ctx.fillStyle = '#C8102E';
  ctx.fillRect(0, headerHeight, width, 6);

  // Header Typography
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 40px ${displayFont}`;
  ctx.fillText('Toán Học Khai Sáng', marginX, 98);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 22px ${bodyFont}`;
  ctx.fillText(
    lang === 'vi'
      ? 'Báo cáo Tiến độ Học tập Hàng tuần · Bản lưu dành cho Phụ huynh'
      : 'Weekly Student Progress Summary · Parent Archive Edition',
    marginX,
    144
  );

  // Right-aligned reference metadata
  const today = new Date();
  const formattedDate = `${String(today.getDate()).padStart(2, '0')}/${String(
    today.getMonth() + 1
  ).padStart(2, '0')}/${today.getFullYear()}`;

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FF6B81';
  ctx.font = `600 20px ${monoFont}`;
  ctx.fillText('THKS-RPT-W08-2026', width - marginX, 96);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 18px ${monoFont}`;
  ctx.fillText(
    lang === 'vi' ? `Ngày xuất: ${formattedDate}` : `Issued: ${formattedDate}`,
    width - marginX,
    134
  );
  ctx.textAlign = 'left';

  // Subtitle strip inside header
  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 18px ${bodyFont}`;
  ctx.fillText(
    lang === 'vi'
      ? 'Dạy học, dạy kỹ năng, khai sáng trí tuệ thông qua việc giải Toán · Đồng hành AI 24/7'
      : 'Teaching concepts, building skills, and illuminating intellect through mathematics',
    marginX,
    194
  );

  let y = headerHeight + 68;

  // Student & Week Summary Banner Box
  drawRoundedRect(ctx, marginX, y, contentWidth, 126, 14);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `600 18px ${monoFont}`;
  ctx.fillText(lang === 'vi' ? 'THÔNG TIN HỌC SINH & KỲ BÁO CÁO' : 'STUDENT & REPORTING PERIOD', marginX + 32, y + 40);

  ctx.fillStyle = '#0B192C';
  ctx.font = `700 26px ${displayFont}`;
  ctx.fillText(
    lang === 'vi' ? report.studentLabelVi : report.studentLabelEn,
    marginX + 32,
    y + 82
  );

  ctx.fillStyle = '#475569';
  ctx.font = `500 19px ${monoFont}`;
  ctx.fillText(
    lang === 'vi' ? report.weekLabelVi : report.weekLabelEn,
    marginX + 32,
    y + 112
  );

  y += 174;

  // Section 01: Key Performance Metrics
  ctx.fillStyle = '#C8102E';
  ctx.font = `700 18px ${monoFont}`;
  ctx.fillText('01.', marginX, y);

  ctx.fillStyle = '#0B192C';
  ctx.font = `700 26px ${displayFont}`;
  ctx.fillText(
    lang === 'vi' ? 'Chỉ số tư duy & thói quen tự học trong tuần' : 'Weekly Reasoning & Study Metrics',
    marginX + 46,
    y
  );

  y += 32;
  const cardGap = 24;
  const cardWidth = (contentWidth - cardGap * 2) / 3;
  const cardHeight = 172;

  report.metrics.slice(0, 3).forEach((metric, idx) => {
    const cx = marginX + idx * (cardWidth + cardGap);
    drawRoundedRect(ctx, cx, y, cardWidth, cardHeight, 12);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = `600 18px ${bodyFont}`;
    ctx.fillText(lang === 'vi' ? metric.labelVi : metric.labelEn, cx + 26, y + 46);

    ctx.fillStyle = '#0B192C';
    ctx.font = `700 40px ${monoFont}`;
    ctx.fillText(metric.value, cx + 26, y + 104);

    ctx.fillStyle = '#C8102E';
    ctx.font = `600 19px ${monoFont}`;
    ctx.fillText(metric.delta, cx + 26, y + 144);
  });

  y += cardHeight + 68;

  // Section 02: Mentor Qualitative Evaluation (Breakthrough + Next Week Focus)
  ctx.fillStyle = '#C8102E';
  ctx.font = `700 18px ${monoFont}`;
  ctx.fillText('02.', marginX, y);

  ctx.fillStyle = '#0B192C';
  ctx.font = `700 26px ${displayFont}`;
  ctx.fillText(
    lang === 'vi' ? 'Nhận xét chuyên môn của Giảng viên hướng dẫn' : 'Mentor Pedagogical Assessment',
    marginX + 46,
    y
  );

  y += 32;

  // Breakthrough Box
  drawRoundedRect(ctx, marginX, y, contentWidth, 186, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0B192C';
  ctx.font = `700 22px ${displayFont}`;
  ctx.fillText(
    lang === 'vi' ? 'Điểm sáng tuần này' : 'Weekly Breakthrough',
    marginX + 30,
    y + 48
  );

  ctx.fillStyle = '#334155';
  ctx.font = `400 22px ${bodyFont}`;
  drawWrappedText(
    ctx,
    lang === 'vi' ? report.strengthVi : report.strengthEn,
    marginX + 30,
    y + 92,
    contentWidth - 60,
    34
  );

  y += 210;

  // Next Week Focus Box
  drawRoundedRect(ctx, marginX, y, contentWidth, 186, 12);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#C8102E';
  ctx.font = `700 22px ${displayFont}`;
  ctx.fillText(
    lang === 'vi' ? 'Trọng tâm rèn tuần tới & bài luyện AI 24/7' : 'Next Week Focus & 24/7 AI Queue',
    marginX + 30,
    y + 48
  );

  ctx.fillStyle = '#334155';
  ctx.font = `400 22px ${bodyFont}`;
  drawWrappedText(
    ctx,
    lang === 'vi' ? report.focusNextVi : report.focusNextEn,
    marginX + 30,
    y + 92,
    contentWidth - 60,
    34
  );

  y += 242;

  // Section 03: Structured Competency Ledger
  ctx.fillStyle = '#C8102E';
  ctx.font = `700 18px ${monoFont}`;
  ctx.fillText('03.', marginX, y);

  ctx.fillStyle = '#0B192C';
  ctx.font = `700 26px ${displayFont}`;
  ctx.fillText(
    lang === 'vi' ? 'Bảng theo dõi kỹ năng tư duy Toán học' : 'Mathematical Competency Checklist',
    marginX + 46,
    y
  );

  y += 30;

  const rubricRows =
    lang === 'vi'
      ? [
          ['Đọc hiểu giả thiết & tóm tắt sơ đồ', 'Chủ động thực hiện trước khi giải', 'Đạt chuẩn'],
          ['Phân tích ngược chứng minh Hình học', 'Hoàn thành 3/4 bài không cần gợi ý kẻ phụ', 'Tiến bộ tốt'],
          ['Kiểm soát điều kiện xác định (Đại số)', 'Đạt 9/10 bài · Tiếp tục rèn phương trình mẫu', 'Đang củng cố'],
          ['Kỷ luật tự học với Gia sư AI 24/7', '14 bài hoàn thành ở Nấc 1–2 (không chép sẵn)', 'Ổn định'],
        ]
      : [
          ['Problem Framing & Visual Sketching', 'Consistently executed prior to solving', 'On Target'],
          ['Backward-Chaining Geometry Proofs', '3/4 proofs framed without auxiliary prompts', 'Strong Growth'],
          ['Algebraic Domain & Constraint Checks', '9/10 accuracy · Reinforcing denominators', 'Consolidating'],
          ['24/7 Socratic AI Home Study Cadence', '14 items solved at Tier 1–2 independently', 'Consistent'],
        ];

  const rowHeight = 62;
  const tableHeight = rowHeight * (rubricRows.length + 1);
  drawRoundedRect(ctx, marginX, y, contentWidth, tableHeight, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Table Header
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(marginX + 1, y + 1, contentWidth - 2, rowHeight - 2);

  ctx.fillStyle = '#0B192C';
  ctx.font = `700 18px ${bodyFont}`;
  ctx.fillText(lang === 'vi' ? 'Năng lực đánh giá' : 'Competency', marginX + 24, y + 38);
  ctx.fillText(lang === 'vi' ? 'Ghi nhận thực tế' : 'Observed Evidence', marginX + 420, y + 38);
  ctx.textAlign = 'right';
  ctx.fillText(lang === 'vi' ? 'Mức độ' : 'Standing', width - marginX - 24, y + 38);
  ctx.textAlign = 'left';

  rubricRows.forEach((row, idx) => {
    const ry = y + rowHeight * (idx + 1);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, ry);
    ctx.lineTo(width - marginX, ry);
    ctx.stroke();

    ctx.fillStyle = '#0B192C';
    ctx.font = `600 18px ${bodyFont}`;
    ctx.fillText(row[0], marginX + 24, ry + 38);

    ctx.fillStyle = '#475569';
    ctx.font = `400 18px ${bodyFont}`;
    ctx.fillText(row[1], marginX + 420, ry + 38);

    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 1 ? '#C8102E' : '#0B192C';
    ctx.font = `700 18px ${monoFont}`;
    ctx.fillText(row[2], width - marginX - 24, ry + 38);
    ctx.textAlign = 'left';
  });

  // Footer Hairline & Verification Note
  const footerY = height - 110;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, footerY);
  ctx.lineTo(width - marginX, footerY);
  ctx.stroke();

  ctx.fillStyle = '#0B192C';
  ctx.font = `700 19px ${displayFont}`;
  ctx.fillText(
    lang === 'vi'
      ? 'Hội đồng Học thuật · Toán Học Khai Sáng'
      : 'Academic Council · Toán Học Khai Sáng',
    marginX,
    footerY + 42
  );

  ctx.fillStyle = '#64748B';
  ctx.font = `400 17px ${bodyFont}`;
  ctx.fillText(
    lang === 'vi'
      ? 'Báo cáo được xuất tự động cho phụ huynh lưu trữ hoặc in ấn · Hỗ trợ học vụ Zalo OA: @toanhockhaisang'
      : 'Generated for parent archive and home printing · Admissions Zalo OA: @toanhockhaisang',
    marginX,
    footerY + 74
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.font = `600 17px ${monoFont}`;
  ctx.fillText('demoweb-0262645.duyvo.win', width - marginX, footerY + 42);
  ctx.textAlign = 'left';

  // Encode high-DPI canvas to JPEG and package into genuine A4 PDF 1.4 binary
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const jpegBytes = dataUrlToUint8Array(jpegDataUrl);
  const pdfBytes = buildSinglePageA4PdfFromJpeg(jpegBytes, width, height);

  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download =
    lang === 'vi'
      ? 'toan-hoc-khai-sang-bao-cao-tien-do-tuan-08.pdf'
      : 'toan-hoc-khai-sang-weekly-progress-report-w08.pdf';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Release object URL cleanly after browser starts download
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
}
