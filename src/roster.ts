/**
 * 학생 명단 — 붙여 넣은 글(엑셀·나이스 명렬표·직접 입력)에서 학번·이름·학부모·담임을 읽는다.
 * 브라우저 API 를 쓰지 않는다 (테스트에서 Node 로 그대로 돌린다).
 */
export interface Student {
  /** 5자리 학번으로 입력된 경우 학년·반 (일반 번호 입력이면 '') */
  grade: string;
  classNo: string;
  number: string;
  name: string;
  /** 보호자(학부모) 성명 (명단에 적었을 때만) */
  guardian: string;
  /** 담임 성명 (명단에 적었을 때만) */
  teacher: string;
}

const HEADER_WORDS = new Set([
  '학번', '학년', '반', '번호', '성명', '이름', '학생', '학생명', '학생성명', '학생이름',
  '보호자', '보호자명', '보호자성명', '학부모', '학부모명', '학부모성명', '학부모이름',
  '담임', '담임명', '담임성명', '담임이름', '연번', '순',
]);
/** 이름 뒤 칸이 보호자·담임 성명이 아니라 성별·생년월일 같은 다른 열일 때를 거른다. */
const NOT_A_NAME = /^(남|여|남자|여자|남학생|여학생|재학|전입|전출|휴학)$|\d/;

function validNameCell(cell: string): string {
  return cell && !NOT_A_NAME.test(cell) && !HEADER_WORDS.has(cell) ? cell : '';
}

function splitLine(line: string): string[] {
  const hasTab = line.includes('\t');
  const hasDelim = !hasTab && /[,;]/.test(line);
  const cells = hasTab
    ? line.split('\t').map((cell) => cell.trim())
    : (hasDelim ? line.split(/[,;]/).map((cell) => cell.trim()) : line.trim().split(/\s+/).filter(Boolean));
  while (cells.length > 0 && cells[0] === '') cells.shift();
  while (cells.length > 0 && cells[cells.length - 1] === '') cells.pop();
  return cells;
}

/**
 * 한 줄에 한 명: `5자리학번 이름 [학부모] [담임]` 또는 `번호 이름 [학부모] [담임]`.
 * 5자리 학번은 학년(1자리)·반(2자리)·번호(2자리)로 나눈다.
 * 탭·쉼표로 구분된 줄은 빈 학부모 칸을 유지해 4번째 칸(담임 이름)을 읽는다.
 * 번호가 없는 줄은 앞 번호에 이어서 매긴다. 같은 학번(또는 번호)이 두 번 나오면 뒤의 줄이 이긴다.
 */
export function parseRoster(text: string): Student[] {
  const byKey = new Map<string, Student>();
  let last = 0;
  for (const line of text.split(/\r?\n/)) {
    const cells = splitLine(line);
    if (cells.length === 0) continue;
    let grade = '';
    let classNo = '';
    let number = '';
    const fiveDigit = /^(\d)(\d{2})(\d{2})$/.exec(cells[0]);
    const fiveDigitStuck = !fiveDigit ? /^(\d)(\d{2})(\d{2})([^\d\s].*)$/.exec(cells[0]) : null;
    if (fiveDigit) {
      grade = String(Number(fiveDigit[1]));
      classNo = String(Number(fiveDigit[2]));
      number = String(Number(fiveDigit[3]));
      cells.shift();
    } else if (fiveDigitStuck) {
      grade = String(Number(fiveDigitStuck[1]));
      classNo = String(Number(fiveDigitStuck[2]));
      number = String(Number(fiveDigitStuck[3]));
      cells[0] = fiveDigitStuck[4];
    } else {
      const head = /^(\d{1,3})(?:번|\.|\))?$/.exec(cells[0]);
      if (head) {
        number = String(Number(head[1]));
        cells.shift();
      }
    }
    const name = cells.shift() ?? '';
    if (!name || HEADER_WORDS.has(name) || /^\d+$/.test(name)) continue;
    if (!number) number = String(last + 1);
    last = Math.max(last, Number(number));
    const guardian = validNameCell(cells.shift() ?? '');
    const teacher = validNameCell(cells.shift() ?? '');
    byKey.set(`${grade}|${classNo}|${number}`, { grade, classNo, number, name, guardian, teacher });
  }
  return [...byKey.values()].sort((a, b) =>
    (Number(a.grade) || 0) - (Number(b.grade) || 0)
    || (Number(a.classNo) || 0) - (Number(b.classNo) || 0)
    || Number(a.number) - Number(b.number));
}

export interface RosterEntryInput {
  studentId: string;
  name: string;
  guardian: string;
  teacher: string;
}

/**
 * 개별 입력한 1명(학번, 학생 이름, 학부모 이름, 담임 이름)을 명단 텍스트에 추가하거나 같은 학번 줄을 갱신한다.
 */
export function upsertRosterLine(text: string, entry: RosterEntryInput): string {
  const cols = [
    entry.studentId.trim(),
    entry.name.trim(),
    entry.guardian.trim(),
    entry.teacher.trim(),
  ];
  while (cols.length > 2 && cols[cols.length - 1] === '') cols.pop();
  const formatted = cols.join('\t');
  const parsedNew = parseRoster(formatted)[0];
  if (!parsedNew) return text;
  const newKey = `${parsedNew.grade}|${parsedNew.classNo}|${parsedNew.number}`;
  const lines = text ? text.split(/\r?\n/) : [];
  let replaced = false;
  const next = lines.map((line) => {
    const parsedLine = parseRoster(line)[0];
    if (!replaced && parsedLine && `${parsedLine.grade}|${parsedLine.classNo}|${parsedLine.number}` === newKey) {
      replaced = true;
      return formatted;
    }
    return line;
  });
  if (!replaced) {
    if (next.length === 1 && next[0].trim() === '') return formatted;
    next.push(formatted);
  }
  return next.join('\n');
}

export function formatStudentCode(student: Student): string {
  return student.grade && student.classNo
    ? `${student.grade}${student.classNo.padStart(2, '0')}${student.number.padStart(2, '0')}`
    : student.number;
}

export function findByNumber(roster: Student[], number: string, grade = '', classNo = ''): Student | undefined {
  const wanted = number.trim().replace(/^0+(?=\d)/, '');
  if (!wanted) return undefined;
  const g = grade.trim().replace(/^0+(?=\d)/, '');
  const c = classNo.trim().replace(/^0+(?=\d)/, '');
  const byNo = roster.filter((student) => student.number === wanted);
  if (byNo.length === 0) return undefined;
  if (g || c) {
    const exact = byNo.find((student) =>
      (!student.grade || !g || student.grade === g)
      && (!student.classNo || !c || student.classNo === c));
    if (exact) return exact;
  }
  return byNo.length === 1 ? byNo[0] : undefined;
}

/** 이름이 같은 학생이 한 명일 때만 돌려준다 (동명이인이면 번호로 골라야 한다). */
export function findByName(roster: Student[], name: string): Student | undefined {
  const wanted = name.trim();
  if (!wanted) return undefined;
  const matches = roster.filter((student) => student.name === wanted);
  return matches.length === 1 ? matches[0] : undefined;
}
