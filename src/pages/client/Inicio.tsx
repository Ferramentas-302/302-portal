import { Link } from "react-router-dom";
import { BalanceCard, ChannelChips, InfoTip, PeriodPicker, Skeleton, TalkTo302 } from "../../components/ui";
import { Audience } from "../../components/audience";
import { Intent } from "../../components/intent";
import { Profile } from "../../components/profile";
import { Champion, comparable, DailyChart, Journey, ReadingHero, RecentWork, SearchPosition } from "../../components/story";
import { ago, money, num, resultLabel, stamp } from "../../format";
import { useClient } from "./ClientLayout";

export default function Inicio() {
  const { data, loading, error, query, setQuery, token } = useClient();
  const d = data;
  const cur = d?.kpis.atual.total, prev = d?.kpis.anterior.total;
  const obj = d?.cliente.objetivo ?? "leads";
  const qs = new URLSearchParams(window.location.search).toString();
  // "Hoje" ainda está em andamento: comparar com o dia de ontem inteiro seria enganoso.
  const partial = query.period === "hoje";
  const to = (tab: string) => `/c/${token}/${tab}${qs ? `?${qs}` : ""}`;

  return (
    <main className="page">
      <div className="page-head">
        <h1>{d?.cliente.nome ? `Olá, ${d.cliente.nome}` : "Olá"}</h1>
        <p className="sub">
          {d ? `Dados atualizados em ${stamp(d.atualizado_em)} (${ago(d.atualizado_em)}).` : "Carregando seus resultados…"}
          {d?.cliente.tem_google ? " Meta atualiza de hora em hora; Google, 3 vezes ao dia." : ""}
        </p>
      </div>

      <div className="controls no-print">
        <PeriodPicker query={query} range={d?.periodo.atual ?? null} onChange={setQuery} />
        <ChannelChips value={query.channel} hasGoogle={!!d?.cliente.tem_google} onChange={(c) => setQuery({ ...query, channel: c })} />
      </div>

      {error && <div className="banner">{error}</div>}

      {loading && !d ? (
        <div className="grid-kpi"><Skeleton /><Skeleton /><Skeleton /><Skeleton /></div>
      ) : d && cur && prev ? (
        <>
          <div style={{ opacity: loading ? 0.6 : 1 }}><ReadingHero cur={cur} prev={prev} obj={obj} partial={partial} comparable={comparable(d)} /></div>

          <div className="grid-2">
            <Journey d={d} />
            {query.channel !== "google" && <Champion d={d} token={token} href={to("desempenho")} />}
          </div>

          {d.perfil_leads ? <Profile d={d} p={d.perfil_leads} /> : <><Intent d={d} /><Audience d={d} /></>}

          {query.channel !== "meta" && <SearchPosition list={d.palavras_chave} href={to("desempenho")} />}

          <section className="card" aria-label="Últimos 30 dias">
            <div className="card-head"><h2>Dia a dia · últimos 30 dias</h2><Link className="no-print" to={to("desempenho")}>Ver evolução</Link></div>
            <DailyChart data={d.serie_30d} obj={obj} highlight={d.periodo.atual} />
          </section>

          <RecentWork items={d.diario} href={to("diario")} />

          {d.cliente.tem_google && query.channel === "all" && (
            <section className="card" aria-label="Por canal">
              <h2>Por canal</h2>
              <div className="split-bar" aria-hidden="true">
                <div style={{ width: `${cur.spend ? (d.kpis.atual.meta.spend / cur.spend) * 100 : 0}%`, background: "var(--orange)" }} />
                <div style={{ width: `${cur.spend ? (d.kpis.atual.google.spend / cur.spend) * 100 : 0}%`, background: "var(--ink)" }} />
              </div>
              <div className="channel-row"><span className="dot" style={{ background: "var(--orange)" }} />Meta (Instagram e Facebook)</div>
              <div className="mini-grid">
                <div>Investido<strong>{money(d.kpis.atual.meta.spend)}</strong></div>
                <div>{resultLabel(obj)}<strong>{num(d.kpis.atual.meta.results)}</strong></div>
                <div>Por {resultLabel(obj, false)}<strong>{money(d.kpis.atual.meta.cpr)}</strong></div>
              </div>
              <div className="mini-grid">
                <div>Cliques · CTR<strong>{num(d.kpis.atual.meta.clicks)} · {d.kpis.atual.meta.ctr == null ? "—" : `${d.kpis.atual.meta.ctr.toLocaleString("pt-BR")}%`}</strong></div>
                <div>Custo por clique<strong>{money(d.kpis.atual.meta.cpc)}</strong></div>
                <div>Custo por mil<strong>{money(d.kpis.atual.meta.cpm)}</strong></div>
              </div>
              <div className="sep" />
              <div className="channel-row"><span className="dot" style={{ background: "var(--ink)" }} />Google (Pesquisa)</div>
              <div className="mini-grid">
                <div>Investido<strong>{money(d.kpis.atual.google.spend)}</strong></div>
                <div>Cliques<strong>{num(d.kpis.atual.google.clicks)}</strong></div>
                <div>{resultLabel(obj)}<strong>{num(d.kpis.atual.google.results)}</strong></div>
              </div>
              <div className="mini-grid">
                <div>CTR<strong>{d.kpis.atual.google.ctr == null ? "—" : `${d.kpis.atual.google.ctr.toLocaleString("pt-BR")}%`}</strong></div>
                <div>Custo por clique<strong>{money(d.kpis.atual.google.cpc)}</strong></div>
                <div>Custo por mil<strong>{money(d.kpis.atual.google.cpm)}</strong></div>
              </div>
            </section>
          )}

          <details className="card all-numbers">
            <summary>Todos os números do período</summary>
            <div className="click-row">
              <div><span>Impressões <InfoTip k="impressoes" label="impressões" /></span><strong>{num(cur.impressions)}</strong></div>
              {query.channel !== "google" && <div><span>Visualizações de vídeo <InfoTip k="visualizacoes" label="visualizações" /></span><strong>{num(cur.video_views)}</strong></div>}
              {query.channel !== "google" && <div><span>Vistos até o fim <InfoTip k="thruplay" label="vistos até o fim" /></span><strong>{num(cur.thruplays)}</strong></div>}
              <div><span>CTR <InfoTip k="ctr" label="CTR" /></span><strong>{cur.ctr == null ? "—" : `${cur.ctr.toLocaleString("pt-BR")}%`}</strong></div>
              <div><span>Custo por clique <InfoTip k="cpc" label="custo por clique" /></span><strong>{money(cur.cpc)}</strong></div>
              <div><span>Custo por mil impressões <InfoTip k="cpm" label="custo por mil impressões" /></span><strong>{money(cur.cpm)}</strong></div>
            </div>
          </details>

          {query.channel !== "google" && (
            <section className="card" aria-label="Criativos ativos">
              <div className="card-head">
                <h2 style={{ display: "flex", alignItems: "center", gap: 10 }}><span className="live-dot" aria-hidden="true" />Criativos ativos · {d.criativos_ativos.length}</h2>
                <Link className="no-print" to={`/c/${token}/criativos${qs ? `?${qs}` : ""}`}>Ver todos</Link>
              </div>
              {d.criativos_ativos.length ? (
                <div className="thumbs-3 preview">
                  {d.criativos_ativos.slice(0, 6).map((c) => c.thumb ? <img key={c.key} src={c.thumb} alt={c.title ?? "Criativo"} loading="lazy" /> : <div key={c.key} className="skeleton" style={{ aspectRatio: "1" }} />)}
                </div>
              ) : <p className="empty">Nenhum criativo rodando agora.</p>}
            </section>
          )}

          {query.channel !== "google" && d.saldo.map((b) => <BalanceCard key={b.updated_at + b.platform + b.payment_label} b={b} cliente={d.cliente.nome} />)}

          <div className="no-print"><TalkTo302 cliente={d.cliente.nome} /></div>

          <div className="no-print" style={{ display: "flex", justifyContent: "center" }}>
            <button type="button" className="btn-line" onClick={() => window.print()}>Salvar em PDF</button>
          </div>
          <p className="note no-print" style={{ textAlign: "center" }}>Na janela de impressão, escolha “Salvar como PDF” (atalho Ctrl+P ou ⌘+P).</p>
        </>
      ) : null}
    </main>
  );
}
