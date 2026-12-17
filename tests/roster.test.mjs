import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findByName, findByNumber, formatStudentCode, parseRoster, upsertRosterLine } from '../src/roster.ts';

test('번호 이름 [보호자] 를 읽는다 — 공백·탭·쉼표 모두', () => {
  assert.deepEqual(parseRoster('1 김가은\n2\t김나래\t김보호\n3, 박다온'), [
    { grade: '', classNo: '', number: '1', name: '김가은', guardian: '', teacher: '' },
    { grade: '', classNo: '', number: '2', name: '김나래', guardian: '김보호', teacher: '' },
    { grade: '', classNo: '', number: '3', name: '박다온', guardian: '', teacher: '' },
  ]);
});

test('5자리 학번 이름 [보호자] 를 읽는다 — 학년·반·번호로 분리한다', () => {
  const roster = parseRoster('학번\t성명\n10205 김가은\n21015\t박다온\t박보호\n30109, 이나래\n10206최모범');
  assert.deepEqual(roster, [
    { grade: '1', classNo: '2', number: '5', name: '김가은', guardian: '', teacher: '' },
    { grade: '1', classNo: '2', number: '6', name: '최모범', guardian: '', teacher: '' },
    { grade: '2', classNo: '10', number: '15', name: '박다온', guardian: '박보호', teacher: '' },
    { grade: '3', classNo: '1', number: '9', name: '이나래', guardian: '', teacher: '' },
  ]);
  assert.equal(formatStudentCode(roster[0]), '10205');
  assert.equal(formatStudentCode(roster[2]), '21015');
});

test('학번, 학생 이름, 학부모 이름, 담임 이름 4개 열을 읽는다 — 빈 학부모 칸 포함', () => {
  const roster = parseRoster([
    '학번\t학생 이름\t학부모 이름\t담임 이름',
    '10101\t김가은\t김보호\t이담임',
    '10102\t김나래\t\t이담임',
    '10103, 박다온, 박보호, 최담임',
    '10104 최모범 최보호 이담임',
  ].join('\n'));
  assert.deepEqual(roster, [
    { grade: '1', classNo: '1', number: '1', name: '김가은', guardian: '김보호', teacher: '이담임' },
    { grade: '1', classNo: '1', number: '2', name: '김나래', guardian: '', teacher: '이담임' },
    { grade: '1', classNo: '1', number: '3', name: '박다온', guardian: '박보호', teacher: '최담임' },
    { grade: '1', classNo: '1', number: '4', name: '최모범', guardian: '최보호', teacher: '이담임' },
  ]);
});

test('upsertRosterLine 으로 1명씩 추가하거나 같은 학번을 갱신한다', () => {
  let text = upsertRosterLine('', { studentId: '10101', name: '김가은', guardian: '김보호', teacher: '이담임' });
  text = upsertRosterLine(text, { studentId: '10102', name: '김나래', guardian: '', teacher: '이담임' });
  text = upsertRosterLine(text, { studentId: '10101', name: '김가은', guardian: '김새보호', teacher: '박담임' });
  assert.deepEqual(parseRoster(text), [
    { grade: '1', classNo: '1', number: '1', name: '김가은', guardian: '김새보호', teacher: '박담임' },
    { grade: '1', classNo: '1', number: '2', name: '김나래', guardian: '', teacher: '이담임' },
  ]);
});

test('여러 반의 같은 번호도 함께 유지하고 학년·반·번호 순으로 정렬하며 학년·반으로 찾는다', () => {
  const roster = parseRoster('10201 이나래\n10101 김가은');
  assert.deepEqual(roster.map((s) => `${s.grade}-${s.classNo}-${s.number}:${s.name}`), [
    '1-1-1:김가은',
    '1-2-1:이나래',
  ]);
  assert.equal(findByNumber(roster, '1', '1', '2')?.name, '이나래');
  assert.equal(findByNumber(roster, '1', '1', '1')?.name, '김가은');
  assert.equal(findByNumber(roster, '1'), undefined);
});

test('번호가 없으면 이어서 매기고, 머리글 줄과 빈 줄은 건너뛴다', () => {
  const roster = parseRoster('번호\t성명\n\n김가은\n김나래\n10번 박다온\n이라온');
  assert.deepEqual(roster.map((s) => `${s.number}:${s.name}`), ['1:김가은', '2:김나래', '10:박다온', '11:이라온']);
});

test('이름 뒤 칸이 성별·생년월일이면 보호자로 보지 않는다', () => {
  assert.equal(parseRoster('1\t김가은\t여\t2017.03.02')[0].guardian, '');
  assert.equal(parseRoster('1 김가은 2017-03-02')[0].guardian, '');
});

test('같은 번호는 뒤의 줄이 이기고, 번호순으로 정렬한다', () => {
  assert.deepEqual(parseRoster('2 김나래\n1 김가은\n2 김새로').map((s) => s.name), ['김가은', '김새로']);
});

test('번호·이름으로 찾기 (동명이인은 이름으로 못 찾는다)', () => {
  const roster = parseRoster('1 김가은\n2 김나래\n3 김가은');
  assert.equal(findByNumber(roster, '02').name, '김나래');
  assert.equal(findByNumber(roster, ''), undefined);
  assert.equal(findByName(roster, '김나래').number, '2');
  assert.equal(findByName(roster, '김가은'), undefined);
});
