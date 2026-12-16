import { useState } from "react";
import type { PortalData, Qualificacao } from "../api";
import { money, num } from "../format";
import { InfoTip, todayBRT } from "./ui";

// Respostas do formulário, só totais. O bloco aparece apenas para clientes que têm "qualificacao" na portal-api.
// Cada empreendimento tem formulário próprio: o cliente escolhe um e vê só as perguntas dele.
const MIN_PCT = 5; // com menos respostas que isto, a porcentagem engana: mostra só a quantidade
// Ordem no tempo: um tom só, do mais escuro (mais perto da compra) ao mais claro.
const ETAPAS = [
  { k: "agora", nome: "O quanto antes", frase: "querem comprar o quanto antes", cor: "#7a3f0c" },
  { k: "seis", nome: "Em até 6 meses", frase: "pretendem comprar em até 6 meses", cor: "var(--orange)" },
  { k: "ano", nome: "Em até 1 ano", frase: "pretendem comprar em até 1 ano", cor: "var(--tan)" },
] as const;
type Etapa = (typeof ETAPAS)[number]["k"];
type Grupo = Qualificacao["grupos"][number];

const conta = (g: Grupo[], f: (x: Grupo) => boolean = () => true) => g.reduce((a, x) => a + (f(x) ? x.n : 0), 0);
const pct = (n: number, t: number) => (t < MIN_PCT ? "" : `${Math.round((n / t) * 100)}%`);

function Faixa({ g, alta, sel }: { g: Grupo[]; alta?: boolean; sel: Etapa | null }) {
  const n = (k: Etapa) => conta(g, (x) => x.momento === k);
  return (
    <div className={alta ? "stage-bar tall" : "stage-bar"} role="img" aria-label={ETAPAS.map((e) => `${e.nome}: ${n(e.k)}`).join("; ")}>
      {ETAPAS.filter((e) => n(e.k) > 0).map((e) => <i key={e.k} className={sel && sel !== e.k ? "off" : ""} style={{ flexGrow: n(e.k), background: e.cor }} title={`${e.nome}: ${n(e.k)}`} />)}
    </div>
  );
}

function Barras({ g, id }: { g: Grupo[]; id: string }) {
  const m = new Map<string, number>();
  for (const x of g) { const r = x.respostas[id]; if (r) m.set(r, (m.get(r) ?? 0) + x.n); }
  const list = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const t = list.reduce((a, [, n]) => a + n, 0), max = Math.max(1, ...list.map(([, n]) => n));
  if (!t) return <p className="note">Nenhuma resposta neste filtro.</p>;
  return (
    <ul className="hbars">
      {list.map(([nome, n]) => (
        <li key={nome} title={`${nome}: ${n}`}>
          <span>{nome}</span><strong>{num(n)}</strong><em>{pct(n, t)}</em>
          <i className={n === max ? "top" : ""} style={{ width: `${(n / max) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}

export function Intent({ d }: { d: PortalData }) {
  const [prod, setProd] = useState<string | null>(null);
  const [etapa, setEtapa] = useState<Etapa | null>(null);
  const q = d.qualificacao;
  if (!q || !q.grupos.length) return null;

  const produtos = q.produtos.map((p) => ({ ...p, g: q.grupos.filter((x) => x.produto === p.nome) })).filter((p) => p.g.length).sort((a, b) => conta(b.g) - conta(a.g));
  const atual = produtos.find((p) => p.nome === prod) ?? null; // o período mudou e o empreendimento sumiu: volta para Todos
  const g = atual ? atual.g : q.grupos;
  const com = g.filter((x) => x.momento), responderam = conta(com), total = conta(g);
  const leads = atual ? atual.leads : q.produtos.reduce((a, p) => a + p.leads, 0), comHoje = d.periodo.atual.until >= todayBRT();
  const naEtapa = (k: Etapa) => conta(com, (x) => x.momento === k);
  const sel = etapa && naEtapa(etapa) > 0 ? etapa : null;
  const foco = ETAPAS.find((e) => e.k === (sel ?? "agora"))!;
  const filtrado = sel ? g.filter((x) => x.momento === sel) : g;
  const perguntas = q.perguntas.filter((p) => (atual ? atual.perguntas.includes(p.id) : produtos.filter((x) => x.perguntas.includes(p.id)).length > 1));
  const sem = produtos.filter((p) => !p.g.some((x) => x.momento));
  const escolher = (nome: string | null) => { setProd(nome); setEtapa(null); };

  return (
    <section className="audience intent" aria-label="Respostas dos leads por empreendimento">
      <div className="intent-head">
        <h2>O que seus leads responderam</h2>
        <p className="sub" aria-live="polite"><strong>{num(total)}{leads > total ? ` de ${num(leads)}` : ""} {(leads > total ? leads : total) === 1 ? "lead" : "leads"}</strong> com respostas registradas{comHoje ? " até ontem. Quem chegou hoje entra amanhã" : ""}.</p>
        <div className="chips" role="group" aria-label="Empreendimento">
          <button type="button" className={!atual ? "chip on" : "chip"} aria-pressed={!atual} onClick={() => escolher(null)}>Todos <span>{num(conta(q.grupos))}</span></button>
          {produtos.map((p) => <button type="button" key={p.nome} className={atual === p ? "chip on" : "chip"} aria-pressed={atual === p} onClick={() => escolher(p.nome)}>{p.nome} <span>{num(conta(p.g))}</span></button>)}
        </div>
      </div>

      <article className="card">
        <h3>Intenção de compra <InfoTip k="momento_compra" label="intenção de compra" /></h3>
        {responderam > 0 ? (
          <>
            <p className="intent-lead" aria-live="polite"><strong>{num(naEtapa(foco.k))} de {num(responderam)} leads</strong> {foco.frase}</p>
            <Faixa g={com} alta sel={sel} />
            <div className="stage-legend" role="group" aria-label="Filtrar pelo momento de compra">
              {ETAPAS.map((e) => (
                <button type="button" key={e.k} disabled={!naEtapa(e.k)} aria-pressed={sel === e.k} className={sel === e.k ? "on" : ""} onClick={() => setEtapa(sel === e.k ? null : e.k)}>
                  <i style={{ background: e.cor }} /><span>{e.nome}</span><strong>{num(naEtapa(e.k))}</strong><em>{pct(naEtapa(e.k), responderam)}</em>
                </button>
              ))}
            </div>
            <p className="note no-print">{sel ? "Toque de novo para voltar a ver todos." : "Toque em um momento para ver as respostas só dessas pessoas."}{!atual && sem.length > 0 ? ` O formulário do ${sem.map((p) => p.nome).join(" e do ")} (${num(sem.reduce((a, p) => a + conta(p.g), 0))} leads) ainda não faz essa pergunta.` : ""}</p>
          </>
        ) : <p className="sub">O formulário do {atual?.nome} ainda não pergunta quando a pessoa quer comprar. Veja abaixo o que os {num(total)} leads responderam.</p>}
        {atual && (
          <dl className="intent-nums">
            <div><dt>Investimento</dt><dd>{money(atual.investimento)}</dd></div>
            <div><dt>Custo por lead</dt><dd>{money(atual.leads ? atual.investimento / atual.leads : null)}</dd></div>
            {responderam > 0 && <div><dt>Custo por lead com compra imediata</dt><dd>{naEtapa("agora") ? money(atual.investimento / naEtapa("agora")) : "—"}</dd></div>}
          </dl>
        )}
      </article>

      {sel && <p className="intent-filter" aria-live="polite">Mostrando só os <strong>{num(naEtapa(sel))}</strong> que {foco.frase}. <button type="button" onClick={() => setEtapa(null)}>Ver todos</button></p>}

      <div className="grid-2">
        {perguntas.map((p) => <article className="card" key={p.id}><h3>{p.titulo}</h3><Barras g={filtrado} id={p.id} /></article>)}
      </div>

      {!atual && produtos.length > 1 && (
        <article className="card">
          <h3>Comparar empreendimentos</h3>
          <ul className="intent-rows">
            {produtos.map((p) => {
              const c = p.g.filter((x) => x.momento), ja = conta(c, (x) => x.momento === "agora");
              return (
                <li key={p.nome}>
                  <button type="button" onClick={() => escolher(p.nome)} aria-label={`Ver ${p.nome}`}>
                    <span className="intent-name"><strong>{p.nome}</strong><span>{num(conta(p.g))} respostas · {money(p.leads ? p.investimento / p.leads : null)} por lead</span></span>
                    {c.length ? <Faixa g={c} sel={sel} /> : <span className="note">Não pergunta o momento de compra</span>}
                    <span className="intent-cost">{c.length ? <><strong>{ja ? money(p.investimento / ja) : "—"}</strong><span>{ja ? `por lead com compra imediata (${num(ja)})` : "nenhum com compra imediata"}</span></> : <span>Ver respostas</span>}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </article>
      )}
      <p className="note">Fonte: respostas dos próprios leads no formulário dos anúncios. É a intenção declarada por eles, não uma venda garantida.</p>
    </section>
  );
}
