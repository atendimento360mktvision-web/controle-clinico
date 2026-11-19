const SAO_PAULO_SHIFT_MS = 3 * 60 * 60 * 1000;
const WEEKDAYS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function clinicParts(date: Date) {
  const shifted = new Date(date.getTime() - SAO_PAULO_SHIFT_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  return {
    year,
    month,
    day,
    hour,
    minute,
    weekday: shifted.getUTCDay(),
    minutes: hour * 60 + minute,
    isoDate: `${year}-${pad(month)}-${pad(day)}`,
  };
}

export function clinicInstant(isoDate: string, hour: number, minute: number) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour, minute) + SAO_PAULO_SHIFT_MS);
}

export function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function toIsoDate(value: string) {
  const trimmed = value.trim();
  const br = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  return trimmed;
}

export function formatIsoDate(value: string | null | undefined) {
  if (!value) return "—";
  const iso = toIsoDate(value);
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

export function ageLabel(value: string | null | undefined) {
  const iso = toIsoDate(value ?? "");
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const now = clinicParts(new Date());
  let years = now.year - year;
  let months = now.month - month;
  let days = now.day - day;
  if (days < 0) {
    months -= 1;
    const previous = new Date(Date.UTC(now.year, now.month - 1, 0)).getUTCDate();
    days += previous;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return `${years} anos, ${months} meses e ${days} dias`;
}

export function chartFromId(id: string) {
  const step = BigInt(33);
  const mod = BigInt("4294967296");
  let hash = BigInt(0);
  for (const char of id) hash = (hash * step + BigInt(char.charCodeAt(0))) % mod;
  return String(BigInt(100000) + (hash % BigInt(900000))).padStart(6, "0");
}

export function displayChartNumber(stored: string | null | undefined, id: string) {
  if (stored && /^\d{6}$/.test(stored) && stored !== "000000") return stored;
  return chartFromId(id);
}

export function formatCpf(value: string) {
  const digits = onlyDigits(value).slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function formatPhone(value: string) {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length <= 10) {
    return digits
      .replace(/(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  }
  return digits
    .replace(/(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d)/, "$1-$2");
}

export function formatCents(cents: number) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  const reais = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const grouped = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}R$ ${grouped},${frac}`;
}

export function parseMoneyToCents(value: string): number | null {
  const clean = value.trim().replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

export function formatDateTime(date: Date) {
  const parts = clinicParts(date);
  return `${pad(parts.day)}/${pad(parts.month)}/${parts.year} ${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function formatDay(date: Date) {
  const parts = clinicParts(date);
  return `${pad(parts.day)}/${pad(parts.month)}/${parts.year}`;
}

export function formatTime(date: Date) {
  const parts = clinicParts(date);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function formatLongDay(date: Date) {
  const parts = clinicParts(date);
  return `${WEEKDAYS[parts.weekday]}, ${parts.day} de ${MONTHS[parts.month - 1]}`;
}

export function todayISO(now = new Date()) {
  return clinicParts(now).isoDate;
}

export function toDateTimeLocal(date: Date) {
  const parts = clinicParts(date);
  return `${parts.isoDate}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function parseClinicDateTime(value: string): Date | null {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) return null;
  const [hour, minute] = match[2].split(":").map(Number);
  return clinicInstant(match[1], hour, minute);
}

export function zonedParts(date: Date) {
  const parts = clinicParts(date);
  return { weekday: parts.weekday, minutes: parts.minutes, isoDate: parts.isoDate };
}

export function addDaysISO(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function ageOn(birth: string, todayIso: string) {
  const [by, bm, bd] = birth.split("-").map(Number);
  const [ty, tm, td] = todayIso.split("-").map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}
