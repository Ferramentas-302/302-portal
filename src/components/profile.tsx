import { useState } from "react";
import type { PerfilLeads, PortalData } from "../api";
import { dayMonth, money, num } from "../format";
import { Audience, MIN_TOTAL } from "./audience";
import { InfoTip } from "./ui";

// Perfil dos leads (faturamento, condição, momento, área e reunião), no total e por anúncio.
// Textos, faixas e perguntas vêm da portal-api: o componente não sabe de que cliente se trata.
type Lead = PerfilLeads["leads"][number];
type Pergunta = PerfilLeads["perguntas"][number];
const CORES = ["#7a3f0c", "var(--orange)", "var(--tan)"];
const MIN_ANUNCIO = 4; // com menos leads que isto, abrir o anúncio não ensina nada
const conta = (l: Lead[], f: (x: Lead) => boolean = () => true) => l.reduce((a, x) => a + (f(x) ? x.n : 0), 0);
const pct = (n: number, t: number) => (t < 5 ? "" : `${Math.round((n / t) * 100)}%`);
const leadsTxt = (n: number) => `${num(n)} ${n === 1 ? "lead" : "leads"}`;

function Barras({ l, p }: { l: Lead[]; p: Pergunta }) {
  const list = p.opcoes.map((o) => ({ ...o, n: conta(l, (x) => x.respostas[p.id] === o.id) }));
  const t = list.reduce((a, o) => a + o.n, 0), max = Math.max(1, ...list.map((o) => o.n));
  return (
    <ul className="hbars">
      {list.map((o) => (
        <li key={o.id}><span>{o.nome}</span><strong>{num(o.n)}</strong><em>{pct(o.n, t)}</em><i className={o.n === max ? "top" : ""} style={{ width: `${(o.n / max) * 100}%` }} /></li>
      ))}
    </ul>
  );
}

function Capa({ a }: { a: PerfilLeads["anuncios"][number] }) {
  const img = a.thumb ? <img src={a.thumb} alt={`Capa do anúncio ${a.nome}`} loading="lazy" /> : null;
  return a.link ? <a className="ad-cover" href={a.link} target="_blank" rel="noreferrer" aria-label={`Abrir o anúncio ${a.nome}`}>{img}</a> : <span className="ad-cover">{img}</span>;
}

export function Profile({ d, p }: { d: PortalData; p: PerfilLeads }) {
  const [filtro, setFiltro] = useState<string | null>(null);
  const [anuncio, setAnuncio] = useState<string | null>(null);
  const [grupo, setGrupo] = useState<string | null>(null);

  const grupoDe = new Map(p.faixa.opcoes.map((o) => [o.id, o.grupo]));
  const noGrupo = (g: string) => (x: Lead) => grupoDe.get(x.respostas[p.faixa.id]) === g;
  const noCorte = (x: Lead) => p.corte.grupos.includes(grupoDe.get(x.respostas[p.faixa.id]) ?? "");
  const cor = (g: string) => CORES[p.grupos.findIndex((x) => x.id === g)] ?? "var(--tan)";

  const anuncios = p.anuncios.map((a) => ({ ...a, l: p.leads.filter((x) => x.anuncio === a.chave) })).sort((a, b) => conta(b.l) - conta(a.l) || b.investimento - a.investimento);
  const semId = p.leads.filter((x) => !x.anuncio);
  const ad = anuncios.find((a) => a.chave === anuncio) ?? null; // o período mudou e o anúncio sumiu: volta para todos
  const filtros = p.filtro.opcoes.map((o) => ({ ...o, n: conta(p.leads, (x) => x.respostas[p.filtro.id] === o.id) })).filter((o) => o.n > 0)
    .sort((a, b) => Number(a.id === "outro") - Number(b.id === "outro") || b.n - a.n);
  const area = !ad && filtros.some((o) => o.id === filtro) ? filtro : null;
  const base = ad ? ad.l : area ? p.leads.filter((x) => x.respostas[p.filtro.id] === area) : p.leads;
  const total = conta(base), corte = conta(base, noCorte);
  const sel = p.grupos.find((g) => g.id === grupo && conta(base, noGrupo(g.id)) > 0) ?? null;
  const visto = sel ? base.filter(noGrupo(sel.id)) : base;
  const gasto = area ? null : ad ? ad.investimento : p.investimento; // a plataforma não separa o gasto por área
  const maxFaixa = Math.max(1, ...p.faixa.opcoes.map((o) => conta(base, (x) => x.respostas[p.faixa.id] === o.id)));
  const ver = (a: string | null, f: string | null) => { setAnuncio(a); setFiltro(f); setGrupo(null); };

  const faixa = (l: Lead[], alta = false) => (
    <div className={alta ? "stage-bar tall" : "stage-bar"} role="img" aria-label={p.grupos.map((g) => `${g.nome}: ${conta(l, noGrupo(g.id))}`).join("; ")}>
      {p.grupos.filter((g) => conta(l, noGrupo(g.id)) > 0).map((g) => <i key={g.id} className={sel && sel.id !== g.id ? "off" : ""} style={{ flexGrow: conta(l, noGrupo(g.id)), background: cor(g.id) }} />)}
    </div>
  );
  const pub = ad ? ad.publico : d.publico;
  const poucos = (pub?.plataforma.reduce((a, f) => a + f.resultados, 0) ?? 0) < MIN_TOTAL;

  return (
    <>
      <section className="audience intent" aria-label="Respostas dos leads">
        <div className="intent-head" id="perfil-leads">
          <h2>O que seus leads responderam</h2>
          <p className="sub"><strong>{leadsTxt(conta(p.leads))}</strong> dos anúncios da Meta, com respostas até {dayMonth(p.ate)}.</p>
          <div className="chips" role="group" aria-label={p.filtro.titulo}>
            <button type="button" className={!area && !ad ? "chip on" : "chip"} aria-pressed={!area && !ad} onClick={() => ver(null, null)}>Todos <span>{num(conta(p.leads))}</span></button>
            {filtros.map((o) => <button type="button" key={o.id} className={area === o.id ? "chip on" : "chip"} aria-pressed={area === o.id} onClick={() => ver(null, o.id)}>{o.nome} <span>{num(o.n)}</span></button>)}
          </div>
          {ad && <div className="ad-focus"><Capa a={ad} /><div><strong>{ad.nome}</strong><span>{leadsTxt(total)}{ad.link ? " · toque na capa para abrir o anúncio" : ""}</span><button type="button" onClick={() => ver(null, null)}>Ver todos os anúncios</button></div></div>}
        </div>

        <article className="card">
          <h3>{p.faixa.titulo}</h3>
          <p className="intent-lead" aria-live="polite"><strong>{num(sel ? conta(visto) : corte)} de {leadsTxt(total)}</strong> {sel ? sel.frase : p.corte.frase}</p>
          {faixa(base, true)}
          <div className="stage-legend" role="group" aria-label="Filtrar por faixa">
            {p.grupos.map((g) => { const n = conta(base, noGrupo(g.id)); return (
              <button type="button" key={g.id} disabled={!n} aria-pressed={sel?.id === g.id} className={sel?.id === g.id ? "on" : ""} onClick={() => setGrupo(sel?.id === g.id ? null : g.id)}>
                <i style={{ background: cor(g.id) }} /><span>{g.nome}</span><strong>{num(n)}</strong><em>{pct(n, total)}</em>
              </button>
            ); })}
          </div>
          <p className="note no-print">{sel ? "Toque de novo para voltar a ver todos." : "Toque em uma faixa para ver as respostas só dessas pessoas."}</p>
          <dl className="intent-nums">
            {gasto != null && <><div><dt>Investimento</dt><dd>{money(gasto)}</dd></div>
              <div><dt>Custo por lead</dt><dd>{money(total ? gasto / total : null)}</dd></div>
              <div><dt>Custo por lead {p.corte.nome}</dt><dd>{money(corte ? gasto / corte : null)}</dd></div></>}
            <div><dt>Reuniões agendadas <InfoTip k="reuniao_agendada" label="reuniões agendadas" /></dt><dd>{num(base.reduce((a, x) => a + x.agendados, 0))}</dd></div>
          </dl>
        </article>

        {sel && <p className="intent-filter" aria-live="polite">Mostrando só <strong>{leadsTxt(conta(visto))}</strong> que {sel.frase}. <button type="button" onClick={() => setGrupo(null)}>Ver todos</button></p>}

        <div className="grid-2">{p.perguntas.map((q) => <article className="card" key={q.id}><h3>{q.titulo}</h3><Barras l={visto} p={q} /></article>)}</div>

        <article className="card">
          <h3>Do cadastro à reunião</h3>
          <ul className="funnel-rows">
            <li><span>Faixa</span><span /><b>Leads</b><b>Reuniões</b></li>
            {p.faixa.opcoes.map((o) => { const l = base.filter((x) => x.respostas[p.faixa.id] === o.id), n = conta(l); return (
              <li key={o.id}><span>{o.nome}</span><i style={{ width: `${(n / maxFaixa) * 100}%`, background: cor(o.grupo) }} /><b>{num(n)}</b><b>{num(l.reduce((a, x) => a + x.agendados, 0))}</b></li>
            ); })}
          </ul>
        </article>

        {!ad && !area && anuncios.length > 0 && (
          <article className="card">
            <h3>Comparar anúncios</h3>
            <ul className="intent-rows ad-rows">
              {anuncios.map((a) => { const n = conta(a.l), q = conta(a.l, noCorte); return (
                <li key={a.chave}>
                  <Capa a={a} />
                  <button type="button" disabled={n < MIN_ANUNCIO} onClick={() => { ver(a.chave, null); document.getElementById("perfil-leads")?.scrollIntoView(); }}>
                    <span className="intent-name"><strong>{a.nome}</strong><span>{leadsTxt(n)} · {money(a.investimento / n)} por lead</span></span>
                    {faixa(a.l)}
                    <span className="intent-cost"><strong>{money(q ? a.investimento / q : null)}</strong><span>{q ? `por lead ${p.corte.nome} (${num(q)})` : `nenhum ${p.corte.nome}`}</span></span>
                  </button>
                </li>
              ); })}
            </ul>
            <p className="note">
              {conta(semId) > 0 && `${leadsTxt(conta(semId))} sem anúncio identificado. `}
              {p.sem_lead.anuncios > 0 && `${p.sem_lead.anuncios === 1 ? "Outro anúncio somou" : `Outros ${p.sem_lead.anuncios} anúncios somaram`} ${money(p.sem_lead.investimento)}, sem leads no período. `}
              Com poucos leads, o custo por anúncio ainda pode mudar bastante.
            </p>
          </article>
        )}
        <p className="note">Fonte: respostas dos próprios leads no formulário, etapas registradas pelo time comercial e investimento na Meta. Os gráficos de público usam os leads registrados pela Meta, por isso o total pode ser diferente.</p>
      </section>

      {area || sel ? <p className="note">Idade e posicionamento vêm da Meta, que não separa por estas respostas. Volte para "Todos" para ver esses gráficos.</p>
        : ad && poucos ? <p className="note">Este anúncio ainda tem poucos leads registrados na Meta. Os gráficos de público aparecem a partir de {MIN_TOTAL}.</p>
        : <Audience d={{ ...d, publico: pub }} titulo={ad ? `Quem são e de onde vêm os leads: ${ad.nome}` : undefined} />}
    </>
  );
}
