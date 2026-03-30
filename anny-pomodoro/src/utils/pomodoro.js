export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const pad2 = (n) => String(n).padStart(2, "0");
export const dayKeyNow = () => new Date().toISOString().slice(0, 10);

export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${pad2(mm)}:${pad2(ss)}`;
}

export function safeJsonParse(str, fallback) {
  try {
    const v = JSON.parse(str);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

export function fmtTimeHM(ts) {
  const d = new Date(ts);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatDateBR(isoDayKey) {
  const [y, m, d] = isoDayKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function energyPreset(energy) {
  if (energy <= 2) return { focus: 20, short: 7, long: 25, label: "Energia baixa" };
  if (energy === 3) return { focus: 25, short: 5, long: 15, label: "Equilibrado" };
  return { focus: 30, short: 5, long: 20, label: "Energia alta" };
}

export function getMonthMatrix(year, monthIndex) {
  const first = new Date(year, monthIndex, 1);
  const startDow = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return weeks;
}

export function toDayKey(y, mIndex, d) {
  return `${y}-${pad2(mIndex + 1)}-${pad2(d)}`;
}

export function calcStreak(sessionsByDay) {
  const hasFocus = (dk) => (sessionsByDay[dk] || []).some((e) => e.mode === "focus");
  const today = dayKeyNow();
  let cursor = new Date(`${today}T12:00:00`);

  if (!hasFocus(today)) cursor.setDate(cursor.getDate() - 1);

  let count = 0;
  while (count <= 3650) {
    const dk = cursor.toISOString().slice(0, 10);
    if (!hasFocus(dk)) break;
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return count;
}
