import type { ApiAccessLog } from '../types';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 'YYYY-MM-DD' → '11/5(목)'. 시간대 때문에 하루가 밀리지 않도록 직접 나눠서 만든다. */
export function formatDateOnly(value: string | null | undefined): string {
  if (!value) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${date.getMonth() + 1}/${date.getDate()}(${WEEKDAYS[date.getDay()]})`;
}

/** 오늘 날짜를 'YYYY-MM-DD'로 돌려준다(입력칸 기본값). */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 목록 미리보기용으로 글을 줄인다. */
export function truncate(text: string, max = 80): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

/**
 * 사용자 열 표시: ‘이름 (#ID)’. 이름이 없으면 ‘#ID’만, 사용자 정보가 아예 없으면 ‘알 수 없음’으로 보여준다.
 * 로그인하지 않은 사람이 보낸 상담 신청(비회원)은 사용자 정보가 없는 것이 정상이라 따로 구분해서 알려준다.
 */
export function formatActor(log: Pick<ApiAccessLog, 'actorUserId' | 'actorName' | 'resourceType' | 'action'>): string {
  const name = log.actorName?.trim() ? log.actorName.trim() : null;
  if (log.actorUserId !== null && log.actorUserId !== undefined) {
    return name ? `${name} (#${log.actorUserId})` : `#${log.actorUserId}`;
  }
  if (name) return name;
  if (log.resourceType === 'INTAKE' && log.action === 'SUBMIT') return '비회원(로그인 안 함)';
  return '알 수 없음';
}
