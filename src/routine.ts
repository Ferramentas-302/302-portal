// Rotina da equipe: 3 revisões por semana por cliente (segunda, quarta e sexta).
export const REVIEWS_PER_WEEK = 3;
export const LATE_AFTER = 3; // dias úteis sem revisão que acendem o aviso

// Dia em Brasília (UTC-3, sem horário de verão) no formato AAAA-MM-DD.
export const brtDay = (d: Date | string = new Date()) => new Date(new Date(d).getTime() - 3 * 3600_000).toISOString().slice(0, 10);
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const addDays = (iso: string, n: number) => new Date(utc(iso).getTime() + n * 86400_000).toISOString().slice(0, 10);
export const monday = (iso: string) => addDays(iso, -((utc(iso).getUTCDay() + 6) % 7));

// Dias úteis completos entre a última revisão e hoje (não conta nenhum dos dois). Não considera feriados.
export function businessDaysSince(last: string, today: string): number {
  let n = 0;
  for (let d = addDays(last, 1); d < today; d = addDays(d, 1)) if (![0, 6].includes(utc(d).getUTCDay())) n++;
  return n;
}

// Vários registros no mesmo dia contam como uma revisão.
export function weekStatus(reviews: string[], today: string) {
  const days = [...new Set(reviews.map((r) => brtDay(r)))].sort();
  const start = monday(today);
  const last = days[days.length - 1] ?? null;
  const gap = last ? businessDaysSince(last, today) : null;
  return { done: days.filter((d) => d >= start).length, last, gap, late: gap == null || gap >= LATE_AFTER };
}

export const CHECKS = [
  { k: "saldo", l: "Saldo e pagamento", t: "o saldo" },
  { k: "verba", l: "Verba das campanhas", t: "a verba" },
  { k: "anuncios", l: "Anúncios", t: "os anúncios" },
  { k: "publico", l: "Público", t: "o público" },
  { k: "google", l: "Buscas do Google", t: "as buscas do Google" },
] as const;
export type CheckKey = (typeof CHECKS)[number]["k"];
export const OUTCOMES = [
  { k: "manter", l: "Mantivemos como está", t: "Mantivemos as campanhas como estão." },
  { k: "ajustar", l: "Fizemos ajustes", t: "Fizemos ajustes nas campanhas." },
  { k: "planejar", l: "Vamos ajustar em breve", t: "Vamos fazer ajustes nos próximos dias." },
] as const;
export type OutcomeKey = (typeof OUTCOMES)[number]["k"];

// Texto que o cliente lê: só cita o que foi marcado como conferido.
export function reviewText(checks: CheckKey[], outcome: OutcomeKey, note: string): string {
  const p = CHECKS.filter((c) => checks.includes(c.k)).map((c) => c.t as string);
  const list = p.length > 1 ? `${p.slice(0, -1).join(", ")} e ${p[p.length - 1]}` : p[0];
  return [`Conferimos ${list}.`, OUTCOMES.find((o) => o.k === outcome)!.t, note.trim()].filter(Boolean).join(" ");
}

// Fechamentos semanais (segunda a domingo) com os números da série de 30 dias. Semana sem investimento não entra.
export type WeekClose = { since: string; until: string; spend: number; results: number; best: { date: string; results: number } };
export function weekCloses(serie: { date: string; meta_spend: number; google_spend: number; results: number }[]): WeekClose[] {
  const out: WeekClose[] = [];
  for (let i = 0; i + 7 <= serie.length; i++) {
    if (utc(serie[i].date).getUTCDay() !== 1) continue;
    const w = serie.slice(i, i + 7);
    const spend = w.reduce((a, x) => a + x.meta_spend + x.google_spend, 0);
    if (spend <= 0) continue;
    const b = w.reduce((a, x) => (x.results > a.results ? x : a));
    out.push({ since: w[0].date, until: w[6].date, spend, results: w.reduce((a, x) => a + x.results, 0), best: { date: b.date, results: b.results } });
  }
  return out;
}
