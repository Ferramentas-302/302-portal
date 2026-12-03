import type { LojaGrupo } from "../../api";
import { InfoTip, PeriodPicker, Skeleton, TalkTo302 } from "../../components/ui";
import { ago, dayMonth, delta, money, num, stamp } from "../../format";
import { useClient } from "./ClientLayout";

// Aba Loja (e-commerce). Venda oficial = pedido pago na loja virtual (Nuvemshop).
// Não soma conversões das plataformas de anúncio.

function Bars({ items }: { items: LojaGrupo[] }) {
  const max = Math.max(...items.map((i) => i.receita), 1);
  return (
    <ul className="bar-list">
      {items.map((i) => (
        <li key={i.nome}>
          <div className="row-between">
            <span>{i.nome}</span>
            <strong>{money(i.receita)}</strong>
          </div>
          <div className="kw-meter"><div style={{ width: `${(i.receita / max) * 100}%` }} /></div>
          <span className="sub2">{num(i.pedidos)} {i.pedidos === 1 ? "pedido" : "pedidos"}{i.parte != null ? ` · ${i.parte.toLocaleString("pt-BR")}% da receita` : ""}</span>
        </li>
      ))}
    </ul>
  );
}

function RevenueChart({ data, highlight }: { data: { date: string; receita: number; pedidos: number }[]; highlight: { since: string; until: string } }) {
  const W = 600, H = 160, pad = 4;
  const max = Math.max(...data.map((d) => d.receita), 1);
  const bw = (W - pad * 2) / data.length;
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Receita da loja por dia, últimos 30 dias">
        {data.map((d, i) => {
          const h = d.receita > 0 ? Math.max((d.receita / max) * (H - 8), 3) : 0;
          const inP = d.date >= highlight.since && d.date <= highlight.until;
          return <rect key={d.date} x={pad + i * bw + 1} y={H - h} width={Math.max(bw - 2, 1)} height={h} rx={2}
            fill={inP ? "var(--orange)" : "var(--tan)"}><title>{`${dayMonth(d.date)}: ${money(d.receita)} · ${d.pedidos} pedido(s)`}</title></rect>;
        })}
      </svg>
      <div className="axis"><span>{dayMonth(data[0]?.date)}</span><span>{dayMonth(data[data.length - 1]?.date)}</span></div>
    </div>
  );
}

export default function Loja() {
  const { data: d, loading, error, query, setQuery } = useClient();
  const l = d?.loja;
  const partial = query.period === "hoje" || query.period === "mes";
  const vs = (c: number | null, p: number | null, fmt: (n: number | null) => string) =>
    query.period === "hoje" ? "parcial · até agora" : `${delta(c, p) ?? "—"} vs período anterior (${fmt(p)})`;

  return (
    <main className="page">
      <div className="page-head">
        <h1>Sua loja</h1>
        <p className="sub">
          {d ? `Vendas da loja virtual, atualizadas em ${stamp(d.atualizado_em)} (${ago(d.atualizado_em)}). Atualiza de hora em hora.` : "Carregando…"}
        </p>
      </div>

      <div className="controls no-print">
        <PeriodPicker query={query} range={d?.periodo.atual ?? null} onChange={setQuery} />
      </div>

      {error && <div className="banner">{error}</div>}

      {loading && !d ? (
        <div className="grid-kpi"><Skeleton /><Skeleton /><Skeleton /><Skeleton /></div>
      ) : l ? (
        <>
          {partial && <p className="note">O período inclui hoje, que ainda está em andamento: os números crescem ao longo do dia.</p>}
          <section className="grid-kpi" aria-label="Vendas do período" style={{ opacity: loading ? 0.6 : 1 }}>
            <div className="kpi hero">
              <span className="l">Receita da loja <InfoTip k="receita" label="receita" /></span>
              <span className="v">{money(l.atual.receita)}</span>
              <span className="d">{vs(l.atual.receita, l.anterior.receita, money)}</span>
            </div>
            <div className="kpi">
              <span className="l">Pedidos pagos</span>
              <span className="v">{num(l.atual.pedidos_pagos)}</span>
              <span className="d">{vs(l.atual.pedidos_pagos, l.anterior.pedidos_pagos, num)}</span>
            </div>
            <div className="kpi">
              <span className="l">Ticket médio <InfoTip k="ticket" label="ticket médio" /></span>
              <span className="v">{money(l.atual.ticket)}</span>
              <span className="d">{vs(l.atual.ticket, l.anterior.ticket, money)}</span>
            </div>
            <div className="kpi">
              <span className="l">Retorno sobre o investimento <InfoTip k="retorno" label="retorno" /></span>
              <span className="v">{l.atual.retorno == null ? "—" : `${l.atual.retorno.toLocaleString("pt-BR")}×`}</span>
              <span className="d">{money(l.atual.receita)} de receita para {money(l.atual.investimento)} em anúncios</span>
            </div>
          </section>
          <section className="click-row" aria-label="Mais números da loja">
            <div><span>Investimento em anúncios</span><strong>{money(l.atual.investimento)}</strong></div>
            <div><span>Custo por pedido <InfoTip k="custo_pedido" label="custo por pedido" /></span><strong>{money(l.atual.custo_por_pedido)}</strong></div>
            <div><span>Pedidos feitos</span><strong>{num(l.atual.pedidos_criados)}</strong></div>
            <div><span>Aguardando pagamento</span><strong>{num(l.atual.pedidos_pendentes)}</strong></div>
          </section>

          <section className="card" aria-label="Receita dos últimos 30 dias">
            <h2>Receita por dia · últimos 30 dias</h2>
            <div className="chart-legend"><span><span className="dot" style={{ background: "var(--orange)", borderRadius: 2 }} />Período selecionado</span></div>
            <RevenueChart data={l.serie_30d} highlight={d!.periodo.atual} />
          </section>

          <div className="grid-2">
            <section className="card" aria-label="De onde vieram os pedidos">
              <h2>De onde vieram os pedidos <InfoTip k="origem" label="origem" /></h2>
              {l.origem.length ? <Bars items={l.origem} /> : <p className="empty">Nenhum pedido pago no período.</p>}
            </section>
            <section className="card" aria-label="Produtos mais vendidos">
              <h2>Produtos mais vendidos</h2>
              {l.produtos.length ? (
                <ul className="bar-list">
                  {l.produtos.map((p) => (
                    <li key={p.nome}>
                      <div className="row-between"><span>{p.nome}</span><strong>{money(p.receita)}</strong></div>
                      <span className="sub2">{num(p.quantidade)} {p.quantidade === 1 ? "unidade" : "unidades"}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="empty">Nenhum produto vendido no período.</p>}
            </section>
          </div>

          <div className="grid-2">
            <section className="card" aria-label="Vendas por estado">
              <h2>Onde estão seus compradores · estados</h2>
              {l.estados.length ? <Bars items={l.estados} /> : <p className="empty">Nenhum pedido pago no período.</p>}
            </section>
            <section className="card" aria-label="Vendas por cidade">
              <h2>Cidades que mais compraram</h2>
              {l.cidades.length ? <Bars items={l.cidades} /> : <p className="empty">Nenhum pedido pago no período.</p>}
            </section>
          </div>

          <section className="card" aria-label="Últimos pedidos">
            <h2>Últimos pedidos do período</h2>
            {l.ultimos_pedidos.length ? (
              <ul className="order-list">
                {l.ultimos_pedidos.map((p) => (
                  <li key={p.numero}>
                    <span>Pedido #{p.numero} · {p.local}</span>
                    <strong>{money(p.total)}</strong>
                    <span className="m">{stamp(p.criado_em)} · {p.canal} · {p.entrega ?? ""}</span>
                    <span className="m" style={{ textAlign: "right" }}>{p.pago ? "Pago" : p.status === "pending" ? "Aguardando pagamento" : "Não pago"}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="empty">Nenhum pedido no período.</p>}
          </section>

          <p className="note">Fonte: pedidos da loja virtual (Nuvemshop). Pedido conta no dia em que foi feito. A receita considera só pedidos pagos.</p>

          <div className="no-print"><TalkTo302 cliente={d!.cliente.nome} /></div>
          <div className="no-print" style={{ display: "flex", justifyContent: "center" }}>
            <button type="button" className="btn-line" onClick={() => window.print()}>Salvar em PDF</button>
          </div>
          <p className="note no-print" style={{ textAlign: "center" }}>Na janela de impressão, escolha “Salvar como PDF” (atalho Ctrl+P ou ⌘+P).</p>
        </>
      ) : d ? <p className="empty">Este portal não tem loja virtual conectada.</p> : null}
    </main>
  );
}
