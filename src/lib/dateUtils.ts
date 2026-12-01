export function getPreviousDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function getDateRange(centerDate: string, daysBefore = 7, daysAfter = 7): string[] {
  const [y, m, d] = centerDate.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  const dates: string[] = [];
  for (let i = -daysBefore; i <= daysAfter; i++) {
    const dt = new Date(base);
    dt.setUTCDate(base.getUTCDate() + i);
    dates.push(dt.toISOString().slice(0, 10));
  }
  return dates;
}

export function getTodayVN(): string {
  const now = new Date();
  const vn = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
  const y = vn.getFullYear();
  const m = String(vn.getMonth() + 1).padStart(2, "0");
  const d = String(vn.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatTabDate(dateStr: string): {
  dayLabel: string;
  dateLabel: string;
} {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));

  const weekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  const dayLabel = weekdays[dt.getUTCDay()];
  const dateLabel = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;

  return { dayLabel, dateLabel };
}
