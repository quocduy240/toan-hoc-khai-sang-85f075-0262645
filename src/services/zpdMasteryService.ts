export type ZpdMasteryZone = 'comfort' | 'zpd_optimal' | 'frustration';

export interface ZpdMasteryItem {
  id: string;
  studentId: string;
  studentName: string;
  grade: string;
  topicCode: string;
  topicLabel: string;
  masteryScore: number;
  zpdZone: ZpdMasteryZone;
  attemptsCount: number;
  lastErrorPattern: string;
  recommendedAction: string;
  updatedAt: string;
}

export interface UpsertZpdMasteryInput {
  studentId?: string;
  studentName?: string;
  grade: string;
  topicCode: string;
  topicLabel: string;
  masteryScore: number;
  lastErrorPattern?: string;
  recommendedAction?: string;
}

export interface AdaptiveWorksheetRequest {
  studentName: string;
  grade: string;
  topicLabel: string;
  masteryScore: number;
  lastErrorPattern?: string;
}

export async function fetchZpdMasteryList(params?: {
  studentId?: string;
  grade?: string;
}): Promise<ZpdMasteryItem[]> {
  const qs = new URLSearchParams();
  if (params?.studentId) qs.set('studentId', params.studentId);
  if (params?.grade) qs.set('grade', params.grade);
  const url = `/api/zpd/mastery${qs.toString() ? `?${qs.toString()}` : ''}`;

  const res = await fetch(url);
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Không thể tải hồ sơ ZPD (${res.status}).`);
  }
  const data = (await res.json()) as { items?: ZpdMasteryItem[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function upsertZpdMasteryRecord(
  input: UpsertZpdMasteryInput
): Promise<ZpdMasteryItem> {
  const res = await fetch('/api/zpd/mastery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    item?: ZpdMasteryItem;
    error?: string;
  };
  if (!res.ok || !data.item) {
    throw new Error(data.error || 'Không thể lưu mức độ làm chủ ZPD.');
  }
  return data.item;
}

export async function generateAdaptiveZpdWorksheet(
  input: AdaptiveWorksheetRequest
): Promise<{ text: string; cached: boolean; engine?: 'deterministic_core' | 'ai_enhanced'; latencyMs?: number }> {
  const res = await fetch('/api/ai/adaptive-worksheet', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    text?: string;
    answer?: string;
    cached?: boolean;
    engine?: 'deterministic_core' | 'ai_enhanced';
    latencyMs?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Không thể tạo phiếu bài tập ZPD thích ứng.');
  }
  return {
    text: data.text || data.answer || '',
    cached: Boolean(data.cached),
    engine: data.engine,
    latencyMs: data.latencyMs,
  };
}
