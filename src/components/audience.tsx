import { useState } from "react";
import type { PortalData, Publico, PublicoFatia } from "../api";
import { money, num, resultLabel } from "../format";
import { InfoTip, todayBRT } from "./ui";

// Abaixo disto a porcentagem engana (1 lead = 20%): o bloco não aparece.
export const MIN_TOTAL = 10;
const CORES = ["var(--orange)", "var(--ink)", "var(--tan)", "#6f7f86"];
const RESTO = "#c9c5c1";
// plataforma tem cor própria, para não trocar quando o filtro muda
const COR_PLATAFORMA: Record<string, string> = { instagram: CORES[0], facebook: CORES[1], google: CORES[2], whatsapp: CORES[3] };

const sum = (l: PublicoFatia[]) => l.reduce((a, f) => a + f.resultados, 0);
const pct = (n: number, t: number) => { const p = t ? (n / t) * 100 : 0; return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`; };

// one: nome do resultado no singular; quando vem, a legenda mostra investimento e custo por resultado
function Donut({ list, many, one, color }: { list: PublicoFatia[]; many: string; one?: string; color: (f: PublicoFatia, i: number) => string }) {
  const [sel, setSel] = useState<number | null>(null);
  const total = sum(list), i = sel ?? 0, R = 42, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className={one ? "donut detail" : "donut"}>
      <div className="donut-chart" onMouseLeave={() => setSel(null)}>
        <svg viewBox="0 0 120 120" role="img" aria-label={list.map((f) => `${f.nome}: ${num(f.resultados)} (${pct(f.resultados, total)})`).join("; ")}>
          {list.map((f, n) => {
            const len = (f.resultados / total) * C, gap = list.length > 1 ? Math.min(2, len * 0.4) : 0;
            const off = -acc; acc += len;
            return <circle key={f.chave} cx="60" cy="60" r={R} fill="none" stroke={color(f, n)} strokeWidth={n === i && sel != null ? 22 : 18}
              strokeDasharray={`${len - gap} ${C - len + gap}`} strokeDashoffset={off} transform="rotate(-90 60 60)" onMouseEnter={() => setSel(n)} />;
          })}
        </svg>
        <span className="donut-center" aria-hidden="true"><strong>{pct(list[i].resultados, total)}</strong></span>
      </div>
      <ul className="donut-legend">
        {list.map((f, n) => (
          <li key={f.chave} className={sel === n ? "sel" : ""} onMouseEnter={() => setSel(n)} onMouseLeave={() => setSel(null)}>
            <i style={{ background: color(f, n) }} /><span>{f.nome}</span><strong>{num(f.resultados)}</strong><em>{pct(f.resultados, total)}</em>
            {one && f.investimento != null && <small><span>{money(f.investimento)} investidos</span><span><b>{money(f.investimento / f.resultados)}</b> por {one}</span></small>}
          </li>
        ))}
      </ul>
      <span className="sr-only">{num(total)} {many} no total.</span>
    </div>
  );
}

function Ages({ p }: { p: Publico }) {
  const total = sum(p.idade), max = Math.max(1, ...p.idade.map((f) => f.resultados));
  return (
    <>
      <ul className="ages" style={{ gridTemplateColumns: `repeat(${p.idade.length}, minmax(0, 1fr))` }}>
        {p.idade.map((f) => (
          <li key={f.chave} title={`${num(f.resultados)} (${pct(f.resultados, total)})`}>
            <strong>{f.resultados ? pct(f.resultados, total) : "0"}</strong>
            <i className={f.resultados === max ? "top" : ""} style={{ height: `${(f.resultados / max) * 110}px` }} />
            <span>{f.nome === "Não informada" ? "N/I" : f.nome}</span>
          </li>
        ))}
      </ul>
      {p.genero.length > 0 && (
        <div className="gender">
          <div className="gender-bar" aria-hidden="true">{p.genero.map((g, i) => <i key={g.chave} style={{ flexGrow: g.resultados, background: g.chave === "nd" ? RESTO : CORES[i] }} />)}</div>
          <p>{p.genero.map((g, i) => <span key={g.chave}><i style={{ background: g.chave === "nd" ? RESTO : CORES[i] }} />{g.nome} <strong>{pct(g.resultados, sum(p.genero))}</strong></span>)}</p>
        </div>
      )}
    </>
  );
}

export function Audience({ d, titulo }: { d: PortalData; titulo?: string }) {
  const p = d.publico;
  if (!p || sum(p.plataforma) < MIN_TOTAL) return null;
  const obj = d.cliente.objetivo, many = resultLabel(obj).toLowerCase(), seus = obj === "leads" ? "seus" : "suas";
  const rank = (f: PublicoFatia, i: number) => (f.chave === "outros" ? RESTO : CORES[i] ?? RESTO);
  const lead = (l: PublicoFatia[]) => { const t = l.reduce((a, f) => (f.resultados > a.resultados ? f : a)); return <p className="audience-lead"><strong>{t.nome}</strong>{l === p.idade && /\d/.test(t.nome) ? " anos" : ""}: {pct(t.resultados, sum(l))} {obj === "leads" ? "dos" : "das"} {many}</p>; };
  const google = sum(p.plataforma) > sum(p.posicao);
  return (
    <section className="audience" aria-label={`De onde vêm ${obj === "leads" ? "os" : "as"} ${many}`}>
      <h2>{titulo ?? `Quem são e de onde vêm ${seus} ${many}`}</h2>
      {/* o topo da tela conta o dia de hoje; estes gráficos, não */}
      {d.periodo.atual.until >= todayBRT() && <p className="sub">Dados até ontem. {obj === "leads" ? "Os" : "As"} {many} de hoje entram nestes gráficos amanhã.</p>}
      <div className="grid-2">
        <article className="card"><h3>Plataforma <InfoTip k="plataforma" label="plataforma" /></h3>{lead(p.plataforma)}<Donut list={p.plataforma} many={many} color={(f) => COR_PLATAFORMA[f.chave] ?? RESTO} /></article>
        {p.campanha.length > 0 && <article className="card"><h3>Campanha <InfoTip k="campanha" label="campanha" /></h3>{lead(p.campanha)}<Donut list={p.campanha} many={many} one={resultLabel(obj, false)} color={rank} />{(p.campanha_sem_resultado ?? 0) > 0 && <p className="note">Outras campanhas, sem {many} no período: {money(p.campanha_sem_resultado)} investidos.</p>}</article>}
        {p.posicao.length > 0 && <article className="card"><h3>Posicionamento <InfoTip k="posicionamento" label="posicionamento" /></h3>{lead(p.posicao)}<Donut list={p.posicao} many={many} color={rank} /></article>}
        {p.idade.length > 0 && <article className="card"><h3>Faixa etária</h3>{lead(p.idade)}<Ages p={p} /></article>}
      </div>
      {google && <p className="note">Posicionamento e faixa etária são dos anúncios no Instagram e no Facebook; o Google não informa.</p>}
    </section>
  );
}
