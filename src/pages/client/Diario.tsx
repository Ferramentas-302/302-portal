import { useState } from "react";
import { Skeleton } from "../../components/ui";
import { dayMonth, money, num, resultLabel } from "../../format";
import { weekCloses } from "../../routine";
import { useClient } from "./ClientLayout";

type F = "tudo" | "revisao" | "semana" | "meta" | "google" | "pagamento";
type Item = { id: string; at: string; type: Exclude<F, "tudo">; title: string; detail: string | null; thumbs: string[] };
const TAG: Record<string, string> = { revisao: "Revisão", semana: "Fechamento da semana", meta: "Meta", google: "Google", pagamento: "Pagamento" };

export default function Diario() {
  const { data, loading, error } = useClient();
  const [f, setF] = useState<F>("tudo");
  const obj = data?.cliente.objetivo ?? "leads";
  const label = (n: number) => `${num(n)} ${n === 1 ? resultLabel(obj, false) : resultLabel(obj).toLowerCase()}`;
  const canal = data?.periodo.canal === "meta" ? " no Meta" : data?.periodo.canal === "google" ? " no Google" : "";
  const all: Item[] = [
    ...(data?.diario ?? []).map((e): Item => ({ id: e.id, at: e.at, type: e.platform === "conta" ? "revisao" : e.platform, title: e.title, detail: e.detail, thumbs: e.thumbs })),
    // fim do domingo em Brasília: o fechamento fica acima do que aconteceu naquela semana
    ...weekCloses(data?.serie_30d ?? []).map((w): Item => ({
      id: `semana-${w.since}`, at: `${w.until}T23:59:59-03:00`, type: "semana", thumbs: [],
      title: `${label(w.results)}${canal} na semana de ${dayMonth(w.since)} a ${dayMonth(w.until)}`,
      detail: `${money(w.spend)} investidos${w.results ? `, ${money(w.spend / w.results)} por ${resultLabel(obj, false)}. Melhor dia: ${dayMonth(w.best.date)}, com ${num(w.best.results)}.` : "."}`,
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const items = all.filter((e) => f === "tudo" || e.type === f);
  const has = (t: F) => all.some((e) => e.type === t);

  return (
    <main className="page" style={{ maxWidth: 760 }}>
      <div className="page-head"><h1>Diário da gestão</h1><p className="sub">O que a equipe 302 fez nas suas campanhas e como cada semana fechou.</p></div>
      <p className="note">Os números são atualizados automaticamente todos os dias: Meta de hora em hora, das 5h às 19h{data?.cliente.tem_google ? "; Google, 3 vezes ao dia" : ""}.</p>
      <div className="chips" role="group" aria-label="Filtro">
        {(["tudo", "revisao", "semana", "meta", "google", "pagamento"] as F[]).filter((k) => k === "tudo" || has(k)).map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{k === "tudo" ? "Tudo" : TAG[k]}</button>
        ))}
      </div>
      {error && <div className="banner">{error}</div>}
      {loading && !data ? <Skeleton h={300} /> : items.length ? (
        <ol className="timeline">
          {items.map((e) => (
            <li key={e.id}>
              <div className="tl-date">{dayMonth(new Date(new Date(e.at).getTime() - 3 * 3600_000).toISOString())}</div>
              <article className={`card tl-card ${e.type}`}>
                <span className={`tag ${e.type}`}>{TAG[e.type] ?? e.type}</span>
                <h3>{e.title}</h3>
                {e.thumbs.length > 0 && (
                  <div className="thumbs-3" style={{ maxWidth: 260 }}>
                    {e.thumbs.map((t) => <img key={t} src={t} alt="" loading="lazy" style={{ borderRadius: 8 }} />)}
                  </div>
                )}
                {e.detail && <p>{e.detail}</p>}
              </article>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">Ainda não há registros no diário. As próximas ações da equipe aparecem aqui.</p>
      )}
    </main>
  );
}
