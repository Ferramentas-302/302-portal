import { useState } from "react";
import { Link } from "react-router-dom";
import type { Creative, DiaryItem, Keyword, Kpi, PortalData } from "../api";
import { dayMonth, delta, money, num, resultLabel } from "../format";
import { Icon, InfoTip, PreviewModal } from "./ui";

// Blocos da Início que explicam o resultado. Todo texto sai de regra fixa sobre os números
// do próprio período (sem texto livre): se o resultado caiu, a frase diz que caiu.

const feminine = (obj: string) => obj === "messages" || obj === "purchases" || obj === "calls";
const SAME = 0.03; // até 3% de diferença conta como estável

function trend(cur: number | null, prev: number | null): "up" | "down" | "same" | null {
  if (cur == null || prev == null || prev === 0) return null;
  const d = (cur - prev) / prev;
  return Math.abs(d) < SAME ? "same" : d > 0 ? "up" : "down";
}

// Só compara se o período anterior teve anúncio do começo ao fim. Cliente que começou há poucos
// dias teria "↑ 1059%" ou barras zeradas. A série cobre 30 dias; antes disso vale ter havido gasto.
export function comparable(d: PortalData): boolean {
  if (d.kpis.anterior.total.spend <= 0) return false;
  const first = d.serie_30d.find((x) => x.meta_spend + x.google_spend > 0)?.date;
  const start = d.serie_30d[0]?.date;
  return !first || !start || first === start || first <= d.periodo.anterior.since || d.periodo.anterior.until < start;
}

export function headline(cur: Kpi, prev: Kpi, obj: string, partial: boolean, compare = true): string {
  const many = resultLabel(obj).toLowerCase(), one = resultLabel(obj, false), f = feminine(obj);
  if (partial) return "O dia ainda está em andamento.";
  if (!cur.results) return `Sem ${many} registrad${f ? "as" : "os"} neste período.`;
  if (!compare) return `${num(cur.results)} ${cur.results === 1 ? one : many} neste período.`;
  const r = trend(cur.results, prev.results), s = trend(cur.spend, prev.spend), c = trend(cur.cpr, prev.cpr);
  if (r === "up" && s === "down") return `Mais ${many}, investindo menos.`;
  if (r === "up" && c === "down") return `Mais ${many}, e cada ${one} custou menos.`;
  if (r === "up") return `Mais ${many} que no período anterior.`;
  if (c === "down") return `Cada ${one} custou menos neste período.`;
  if (r === "same") return `Volume de ${many} estável.`;
  if (r === "down" && s === "down") return `Menos investimento e menos ${many} neste período.`;
  if (r === "down") return `Menos ${many} que no período anterior.`;
  return `${num(cur.results)} ${cur.results === 1 ? one : many} no período.`;
}

// ---------------------------------------------------------------- abertura: leitura do período + antes e agora
export function ReadingHero({ cur, prev, obj, partial, comparable: compare }: { cur: Kpi; prev: Kpi; obj: string; partial: boolean; comparable: boolean }) {
  const solo = partial || !compare; // sem período anterior para pôr ao lado
  const many = resultLabel(obj), one = resultLabel(obj, false);
  const label = (n: number) => `${num(n)} ${n === 1 ? one : many.toLowerCase()}`;
  const rows: { l: string; tip: "resultados" | "investimento" | "custo"; a: number | null; b: number | null; f: (n: number | null) => string }[] = [
    { l: many, tip: "resultados", a: cur.results, b: prev.results, f: num },
    { l: "Investimento", tip: "investimento", a: cur.spend, b: prev.spend, f: money },
    { l: `Custo por ${one}`, tip: "custo", a: cur.cpr, b: prev.cpr, f: money },
  ];
  return (
    <section className="reading" aria-label="Leitura do período">
      <div className="reading-text">
        <h2>{headline(cur, prev, obj, partial, compare)}</h2>
        {(partial || compare) && <p>
          {partial ? "Os números crescem ao longo do dia. Até agora, " : cur.results === 1 ? "Foi " : "Foram "}{cur.results > 0 && <><strong>{label(cur.results)}</strong> com </>}<strong>{money(cur.spend)}</strong> investidos.
          {!solo && <> No período anterior, {label(prev.results)} com {money(prev.spend)}.</>}
        </p>}
        {!partial && !compare && <p>A comparação aparece aqui quando houver um período anterior completo.</p>}
      </div>
      {solo ? (
        <dl className="solo">
          {rows.map((r) => <div key={r.l}><dt>{r.l} <InfoTip k={r.tip} label={r.l.toLowerCase()} /></dt><dd>{r.f(r.a)}</dd></div>)}
        </dl>
      ) : <div className="versus">
        {rows.map((r) => {
          const max = Math.max(r.a ?? 0, r.b ?? 0) || 1;
          return (
            <div key={r.l} className="versus-row">
              <div className="versus-head">
                <span>{r.l} <InfoTip k={r.tip} label={r.l.toLowerCase()} /></span>
                <span className="versus-delta">{delta(r.a, r.b) ?? ""}</span>
              </div>
              <div className="versus-bar now"><i style={{ width: `${((r.a ?? 0) / max) * 100}%` }} /><b>{r.f(r.a)}</b></div>
              <div className="versus-bar"><i style={{ width: `${((r.b ?? 0) / max) * 100}%` }} /><b>{r.f(r.b)}</b></div>
            </div>
          );
        })}
        <p className="versus-key"><span><i className="k now" />Este período</span><span><i className="k" />Período anterior</span></p>
      </div>}
    </section>
  );
}

// ---------------------------------------------------------------- caminho até o resultado
export function Journey({ d }: { d: PortalData }) {
  const cur = d.kpis.atual.total, obj = d.cliente.objetivo;
  const reach = d.periodo.canal === "google" ? null : d.kpis.alcance.atual;
  const metaImpr = d.kpis.atual.meta.impressions;
  const one = resultLabel(obj, false);
  const steps: { v: number; l: string; next?: string }[] = [];
  if (reach) steps.push({ v: reach, l: "pessoas alcançadas no Meta", next: `cada pessoa viu cerca de ${(metaImpr / reach).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} vezes` });
  steps.push({ v: cur.impressions, l: "vezes na tela", next: cur.clicks ? `1 clique a cada ${num(cur.impressions / cur.clicks)} vezes na tela` : undefined });
  steps.push({ v: cur.clicks, l: "cliques", next: obj !== "traffic" && cur.results ? `1 ${one} a cada ${num(cur.clicks / cur.results)} cliques` : undefined });
  if (obj !== "traffic") steps.push({ v: cur.results, l: cur.results === 1 ? one : resultLabel(obj).toLowerCase() });
  return (
    <section className="card" aria-label={`O caminho até cada ${one}`}>
      <h2>O caminho até cada {one}</h2>
      <ol className="journey">
        {steps.map((s, i) => (
          <li key={s.l}>
            <div className={`journey-step s${i + 4 - steps.length}`}><strong>{num(s.v)}</strong><span>{s.l}</span></div>
            {s.next && <span className="journey-rate">{s.next}</span>}
          </li>
        ))}
      </ol>
      <p className="note">O desenho mostra a ordem das etapas, sem escala.</p>
    </section>
  );
}

// ---------------------------------------------------------------- anúncio campeão
export function Champion({ d, token, href }: { d: PortalData; token: string; href: string }) {
  const [playing, setPlaying] = useState<Creative | null>(null);
  const [top, ...rest] = d.ranking_30d;
  if (!top) return null;
  const obj = d.cliente.objetivo, many = resultLabel(obj).toLowerCase(), one = resultLabel(obj, false);
  const total = d.serie_30d.reduce((a, x) => a + x.results, 0);
  const share = total ? Math.round((top.results / total) * 100) : 0;
  return (
    <section className="card" aria-label="Anúncio campeão">
      <div className="card-head"><h2>O anúncio que mais trouxe {many}</h2><Link className="no-print" to={href}>Ver ranking</Link></div>
      <div className="champion">
        <button type="button" className="champion-thumb" onClick={() => setPlaying(top)} aria-label={`Assistir anúncio: ${top.title ?? "criativo"}`}>
          {top.thumb && <img src={top.thumb} alt="" />}
          <span className="play-overlay" aria-hidden="true">{top.type === "video" ? Icon.play : "Ver"}</span>
        </button>
        <div className="champion-text">
          <span className="champion-n">{num(top.results)}</span>
          <p>de {num(total)} {many} dos últimos 30 dias{share >= 10 ? `, ${share}% do total` : ""}.</p>
          <p className="champion-title">“{top.title ?? "Criativo"}”</p>
          <p className="note">{money(top.cpr)} por {one}{top.type === "video" ? ` · ${num(top.video_views)} visualizações` : ""}</p>
        </div>
      </div>
      {rest.slice(0, 2).map((c, i) => (
        <button type="button" key={c.key} className="runner" onClick={() => setPlaying(c)} aria-label={`Assistir anúncio: ${c.title ?? "criativo"}`}>
          {c.thumb ? <img src={c.thumb} alt="" loading="lazy" /> : <span className="runner-ph" />}
          <span className="runner-t">{i + 2}º · {c.title ?? "Criativo"}</span>
          <strong>{num(c.results)}</strong>
        </button>
      ))}
      {playing && <PreviewModal token={token} c={playing} onClose={() => setPlaying(null)} />}
    </section>
  );
}

// ---------------------------------------------------------------- Google: posição nas buscas
const pct = (n: number) => `${Math.round(n)}%`;
export function SearchPosition({ list, href }: { list: Keyword[]; href: string }) {
  // as 3 com mais cliques; abaixo de 30 aparições a posição oscila demais para mostrar
  const top = list.filter((k) => k.impressoes >= 30 && k.em_primeiro != null).slice(0, 3);
  if (!top.length) return null;
  return (
    <section className="card" aria-label="Posição no Google">
      <div className="card-head"><h2>Quando procuram no Google <InfoTip k="em_primeiro" label="em 1º lugar" /></h2><Link className="no-print" to={href}>Ver todas</Link></div>
      <ul className="search-pos">
        {top.map((k) => (
          <li key={`${k.texto}|${k.correspondencia}`}>
            <span className="search-box">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              {k.texto.toLowerCase()}
            </span>
            {k.em_primeiro! >= 50 ? (
              <>
                <span className="search-n"><strong>{pct(k.em_primeiro!)}</strong> das vezes em 1º lugar</span>
                <span className="note">O anúncio apareceu {num(k.impressoes)} vezes e recebeu {num(k.cliques)} {k.cliques === 1 ? "clique" : "cliques"}.</span>
              </>
            ) : (
              <>
                <span className="search-n"><strong>{num(k.cliques)}</strong> {k.cliques === 1 ? "clique" : "cliques"}</span>
                <span className="note">O anúncio apareceu {num(k.impressoes)} vezes, {pct(k.em_primeiro!)} em 1º lugar.</span>
              </>
            )}
          </li>
        ))}
      </ul>
      <p className="note">Buscas iguais ou parecidas com estas palavras. Posição entre os anúncios da página.</p>
    </section>
  );
}

// ---------------------------------------------------------------- dia a dia: dois painéis, um eixo cada
export function DailyChart({ data, obj, highlight }: { data: PortalData["serie_30d"]; obj: string; highlight: { since: string; until: string } }) {
  const [sel, setSel] = useState<number | null>(null);
  const many = resultLabel(obj), one = resultLabel(obj, false);
  if (!data.length) return null;
  const spend = data.map((x) => x.meta_spend + x.google_spend);
  const maxR = Math.max(1, ...data.map((x) => x.results)), maxS = Math.max(1, ...spend);
  const best = data.reduce((b, x, i) => (x.results > data[b].results ? i : b), 0);
  const i = sel ?? best, day = data[i];
  const on = (date: string) => date >= highlight.since && date <= highlight.until;
  const cols = { gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` };
  return (
    <div className="daily">
      <p className="daily-read" aria-live="polite">
        <strong>{dayMonth(day.date)}</strong>{sel == null && day.results > 0 ? " · melhor dia" : ""}
        <span>{num(day.results)} {day.results === 1 ? one : many.toLowerCase()}</span>
        <span>{money(spend[i])} investidos</span>
      </p>
      <div className="daily-plot" onMouseLeave={() => setSel(null)}>
        <span className="daily-l">{many} por dia</span>
        <div className="daily-row r" style={cols}>
          {data.map((x, n) => (
            <button type="button" key={x.date} className={`${on(x.date) ? "on" : ""}${n === i ? " sel" : ""}`}
              onMouseEnter={() => setSel(n)} onFocus={() => setSel(n)} onBlur={() => setSel(null)} onClick={() => setSel(n)}
              aria-label={`${dayMonth(x.date)}: ${num(x.results)} ${many.toLowerCase()}, ${money(spend[n])} investidos`}>
              <i style={{ height: `${(x.results / maxR) * 100}%` }} />
            </button>
          ))}
        </div>
        <span className="daily-l">Investimento por dia</span>
        <div className="daily-row s" style={cols} aria-hidden="true">
          {data.map((x, n) => <span key={x.date} className={n === i ? "sel" : ""} onMouseEnter={() => setSel(n)}><i style={{ height: `${(spend[n] / maxS) * 100}%` }} /></span>)}
        </div>
      </div>
      <div className="axis"><span>{dayMonth(data[0].date)}</span><span>{dayMonth(data[Math.floor(data.length / 2)].date)}</span><span>{dayMonth(data[data.length - 1].date)}</span></div>
    </div>
  );
}

// ---------------------------------------------------------------- o que a 302 fez (só o que já foi aprovado no Diário)
export function RecentWork({ items, href }: { items: DiaryItem[]; href: string }) {
  const work = items.filter((e) => e.platform !== "pagamento").slice(0, 3);
  if (!work.length) return null;
  return (
    <section className="card" aria-label="O que a 302 fez">
      <div className="card-head"><h2>O que a 302 fez por você</h2><Link className="no-print" to={href}>Ver diário</Link></div>
      <ul className="work">
        {work.map((e) => <li key={e.id}><time>{dayMonth(new Date(new Date(e.at).getTime() - 3 * 3600_000).toISOString())}</time><div><strong>{e.title}</strong>{e.detail && <p className="note">{e.detail}</p>}</div></li>)}
      </ul>
    </section>
  );
}
