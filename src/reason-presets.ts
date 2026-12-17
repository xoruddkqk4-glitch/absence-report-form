/**
 * 결석종류(질병 · 출석인정 · 기타)별 자주 쓰는 사유 버튼 관리.
 * 브라우저 API 를 쓰지 않는다 (테스트에서 Node 로 그대로 돌린다).
 */

export type ReasonCategory = 'illness' | 'excused' | 'other';

export interface ReasonPresets {
  illness: string[];
  excused: string[];
  other: string[];
}

export const DEFAULT_REASON_PRESETS: Readonly<Record<ReasonCategory, readonly string[]>> = {
  illness: ['감기', '독감', '장염', '발열', '복통', '두통', '병원 진료', '코로나19'],
  excused: ['생리통', '법정감염병', '천재지변', '학교장 허가 대회 참가'],
  other: ['부모·가족 봉양', '가사 조력', '간병', '개인 사정'],
};

const MAX_PRESETS = 50;
const MAX_LENGTH = 60;

export function categoryOf(absenceType: string): ReasonCategory {
  if (absenceType === 'excused') return 'excused';
  if (absenceType === 'other') return 'other';
  return 'illness';
}

export function cloneDefaultPresets(): ReasonPresets {
  return {
    illness: [...DEFAULT_REASON_PRESETS.illness],
    excused: [...DEFAULT_REASON_PRESETS.excused],
    other: [...DEFAULT_REASON_PRESETS.other],
  };
}

function cleanText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);
}

/** 저장된 사유 버튼 목록을 정규화한다 — 의도적으로 비운 배열(`[]`)도 그대로 유지한다. */
export function normalizeReasonPresets(raw: unknown): ReasonPresets {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const normalizeList = (cat: ReasonCategory): string[] => {
    const candidate = source[cat];
    if (!Array.isArray(candidate)) return [...DEFAULT_REASON_PRESETS[cat]];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of candidate) {
      if (typeof item !== 'string') continue;
      const cleaned = cleanText(item);
      if (!cleaned || seen.has(cleaned)) continue;
      seen.add(cleaned);
      out.push(cleaned);
      if (out.length >= MAX_PRESETS) break;
    }
    return out;
  };
  return {
    illness: normalizeList('illness'),
    excused: normalizeList('excused'),
    other: normalizeList('other'),
  };
}

export function addReasonPreset(presets: ReasonPresets, category: ReasonCategory, text: string): ReasonPresets {
  const cleaned = cleanText(text);
  const list = presets[category];
  if (!cleaned || list.includes(cleaned) || list.length >= MAX_PRESETS) return presets;
  return { ...presets, [category]: [...list, cleaned] };
}

export function updateReasonPreset(presets: ReasonPresets, category: ReasonCategory, index: number, text: string): ReasonPresets {
  const cleaned = cleanText(text);
  const list = presets[category];
  if (!cleaned || index < 0 || index >= list.length) return presets;
  if (list.some((item, i) => i !== index && item === cleaned)) return presets;
  return { ...presets, [category]: list.map((item, i) => (i === index ? cleaned : item)) };
}

export function removeReasonPreset(presets: ReasonPresets, category: ReasonCategory, index: number): ReasonPresets {
  const list = presets[category];
  if (index < 0 || index >= list.length) return presets;
  return { ...presets, [category]: list.filter((_, i) => i !== index) };
}
