export const baht = (n: number, digits = 0) =>
  "฿" +
  n.toLocaleString("th-TH", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

export const num = (n: number, digits = 0) =>
  n.toLocaleString("th-TH", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

export const pct = (n: number, digits = 1) => `${n.toFixed(digits)}%`;

export const roasFmt = (n: number) => `${n.toFixed(2)}x`;

/** งบจากหน่วยสตางค์ -> บาท */
export const budgetBaht = (minorUnit: number) => baht(minorUnit / 100);

export const RECO_LABEL: Record<string, string> = {
  SCALE: "เพิ่มงบ",
  KEEP: "ไปต่อ",
  WATCH: "เฝ้าดู",
  PAUSE: "ควรปิด",
};

export const RECO_COLOR: Record<string, string> = {
  SCALE: "bg-blue-100 text-blue-700 border-blue-200",
  KEEP: "bg-green-100 text-green-700 border-green-200",
  WATCH: "bg-amber-100 text-amber-700 border-amber-200",
  PAUSE: "bg-red-100 text-red-700 border-red-200",
};

export const scoreColor = (s: number) =>
  s >= 70 ? "text-good" : s >= 45 ? "text-warn" : "text-bad";

export const scoreBg = (s: number) =>
  s >= 70 ? "bg-good" : s >= 45 ? "bg-warn" : "bg-bad";
