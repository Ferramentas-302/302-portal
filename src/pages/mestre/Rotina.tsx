import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { dayMonth, displayName } from "../../format";
import { addDays, brtDay, CHECKS, OUTCOMES, REVIEWS_PER_WEEK, reviewText, weekStatus, type CheckKey, type OutcomeKey } from "../../routine";
import { useMestre } from "./MestreLayout";

type Row = { id: string; nome: string; google: boolean; done: number; last: string | null; gap: number | null; late: boolean; change: string | null };

export default function Rotina() {
  const { toast } = useMestre();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const since = `${addDays(brtDay(), -45)}T00:00:00-03:00`;
    const [cfg, rev, ev] = await Promise.all([
      supabase.from("perf_client_config").select("cliente_id, meta_account_ids, google_customer_ids, clientes(nome_fantasia, status)").eq("ativo", true),
      supabase.from("portal_diary_entries").select("cliente_id, happened_at").eq("kind", "revisao").eq("status", "approved").gte("happened_at", since),
      // última mudança real na conta (o registro da Meta; recarga não é trabalho da equipe)
      supabase.from("portal_diary_entries").select("cliente_id, happened_at").in("platform", ["meta", "google"]).gte("happened_at", since).order("happened_at", { ascending: false }).limit(1000),
    ]);
    const e = cfg.error ?? rev.error ?? ev.error;
    if (e) { setErr(e.message); return; }
    const today = brtDay();
    const out = (cfg.data ?? []).flatMap((c): Row[] => {
      const cli = c.clientes as unknown as { nome_fantasia: string; status: string } | null;
      const google = (c.google_customer_ids ?? []).length > 0;
      if (cli?.status !== "ativo" || (!google && !(c.meta_account_ids ?? []).length)) return [];
      const s = weekStatus((rev.data ?? []).filter((r) => r.cliente_id === c.cliente_id).map((r) => r.happened_at), today);
      const change = (ev.data ?? []).find((x) => x.cliente_id === c.cliente_id)?.happened_at;
      return [{ id: c.cliente_id, nome: displayName(cli.nome_fantasia) ?? "—", google, ...s, change: change ? brtDay(change) : null }];
    });
    // quem está há mais tempo sem revisão vem primeiro
    out.sort((a, b) => (b.gap ?? 999) - (a.gap ?? 999) || a.done - b.done || a.nome.localeCompare(b.nome, "pt-BR"));
    setErr(null); setRows(out);
  }, []);
  useEffect(() => { load(); }, [load]);

  const late = (rows ?? []).filter((r) => r.late).length;
  const full = (rows ?? []).filter((r) => r.done >= REVIEWS_PER_WEEK).length;
  return (
    <main className="page" style={{ maxWidth: 900 }}>
      <div className="page-head">
        <h1>Rotina da semana</h1>
        <p className="sub">{REVIEWS_PER_WEEK} revisões por cliente: segunda, quarta e sexta. {rows ? `${full} de ${rows.length} clientes com a semana completa.` : ""}</p>
      </div>
      {err && <div className="banner">Não foi possível carregar a rotina: {err}</div>}
      {late > 0 && <div className="banner"><strong>{late} {late === 1 ? "cliente precisa" : "clientes precisam"} de revisão agora:</strong> 3 dias úteis ou mais sem registro, ou nenhuma revisão nos últimos 45 dias.</div>}
      {!rows && !err ? <p className="sub">Carregando…</p> : (rows ?? []).map((r) => (
        <article key={r.id} className={`card routine${r.late ? " late" : ""}`}>
          <div className="routine-head">
            <div>
              <h2>{r.nome}</h2>
              <p className="note">
                {r.last == null ? "Nenhuma revisão registrada" : `Última revisão em ${dayMonth(r.last)}${r.gap ? ` · ${r.gap} ${r.gap === 1 ? "dia útil" : "dias úteis"} sem revisão` : ""}`}
                {` · ${r.change ? `última mudança na Meta em ${dayMonth(r.change)}` : "nenhuma mudança na Meta em 45 dias"}`}
              </p>
            </div>
            <span className="routine-week" role="img" aria-label={`${r.done} de ${REVIEWS_PER_WEEK} revisões nesta semana`}>
              {Array.from({ length: REVIEWS_PER_WEEK }, (_, i) => <i key={i} className={i < r.done ? "ok" : ""} />)}
              <b aria-hidden="true">{r.done}/{REVIEWS_PER_WEEK}</b>
            </span>
            <button type="button" className={open === r.id ? "btn-line" : "btn-dark"} aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? "Cancelar" : "Registrar revisão"}</button>
          </div>
          {open === r.id && <ReviewForm row={r} onSaved={() => { setOpen(null); toast(`Revisão de ${r.nome} registrada`); load(); }} />}
        </article>
      ))}
    </main>
  );
}

function ReviewForm({ row, onSaved }: { row: Row; onSaved: () => void }) {
  const [checks, setChecks] = useState<CheckKey[]>([]);
  const [outcome, setOutcome] = useState<OutcomeKey | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const needsNote = outcome === "ajustar" || outcome === "planejar";
  const ready = checks.length > 0 && outcome != null && (!needsNote || note.trim().length > 0);
  const save = async () => {
    if (!ready || busy) return;
    setBusy(true); setErr(null);
    // data e autor são gravados pelo banco
    const { error } = await supabase.from("portal_diary_entries").insert({
      cliente_id: row.id, happened_at: new Date().toISOString(), platform: "conta", kind: "revisao", status: "approved",
      title: "Revisamos a sua conta", detail: reviewText(checks, outcome!, note),
    });
    setBusy(false);
    if (error) setErr(error.message); else onSaved();
  };
  return (
    <div className="review-form">
      <fieldset><legend>O que você conferiu?</legend>
        {CHECKS.filter((c) => c.k !== "google" || row.google).map((c) => (
          <label key={c.k} className="switch"><input type="checkbox" checked={checks.includes(c.k)} onChange={(e) => setChecks(e.target.checked ? [...checks, c.k] : checks.filter((k) => k !== c.k))} />{c.l}</label>
        ))}
      </fieldset>
      <fieldset><legend>Qual foi a decisão?</legend>
        {OUTCOMES.map((o) => (
          <label key={o.k} className="switch"><input type="radio" name={`o-${row.id}`} checked={outcome === o.k} onChange={() => setOutcome(o.k)} />{o.l}</label>
        ))}
      </fieldset>
      <label className="field">{needsNote ? "O que mudou ou vai mudar?" : "Observação para o cliente (opcional)"}
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {checks.length > 0 && outcome && <p className="review-preview"><span className="note">O cliente vai ler:</span>{reviewText(checks, outcome, note)}</p>}
      {err && <p className="banner" role="alert">Não foi possível salvar: {err}</p>}
      <button type="button" className="btn-dark" disabled={!ready || busy} onClick={save}>{busy ? "Salvando…" : "Salvar revisão"}</button>
    </div>
  );
}
