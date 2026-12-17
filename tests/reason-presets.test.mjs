import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_REASON_PRESETS, addReasonPreset, categoryOf, cloneDefaultPresets,
  normalizeReasonPresets, removeReasonPreset, updateReasonPreset,
} from '../src/reason-presets.ts';

test('결석종류에 따라 사유 범주를 나눈다', () => {
  assert.equal(categoryOf('illness'), 'illness');
  assert.equal(categoryOf('excused'), 'excused');
  assert.equal(categoryOf('other'), 'other');
  assert.equal(categoryOf(''), 'illness');
});

test('저장된 사유 버튼 목록을 정규화한다 — 중복 제거 및 빈 배열 유지', () => {
  assert.deepEqual(normalizeReasonPresets(null), cloneDefaultPresets());
  const normalized = normalizeReasonPresets({
    illness: ['  감기  ', '감기', '', 123, '두통'],
    excused: [],
  });
  assert.deepEqual(normalized.illness, ['감기', '두통']);
  assert.deepEqual(normalized.excused, []);
  assert.deepEqual(normalized.other, [...DEFAULT_REASON_PRESETS.other]);
});

test('사유 버튼을 추가 · 수정 · 삭제한다', () => {
  let presets = cloneDefaultPresets();
  presets = addReasonPreset(presets, 'excused', '  대회  참가 ');
  assert.ok(presets.excused.includes('대회 참가'));
  // 중복 추가는 무시한다
  assert.equal(addReasonPreset(presets, 'excused', '대회 참가'), presets);

  const idx = presets.excused.indexOf('대회 참가');
  presets = updateReasonPreset(presets, 'excused', idx, '전국 대회 참가');
  assert.equal(presets.excused[idx], '전국 대회 참가');
  // 다른 항목과 같은 문구로 수정은 무시한다
  assert.equal(updateReasonPreset(presets, 'excused', idx, '생리통'), presets);

  presets = removeReasonPreset(presets, 'excused', idx);
  assert.equal(presets.excused.includes('전국 대회 참가'), false);
});
