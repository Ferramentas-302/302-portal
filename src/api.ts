import { ACERVO_HOST, BI_HOST, PORTAL_API } from "./config";

export type PeriodKey = "hoje" | "7d" | "30d" | "mes" | "custom";
export type Channel = "all" | "meta" | "google";

export type Kpi = {
  spend: number;
  results: number;
  cpr: number | null;
  impressions: number;
  clicks: number;
  video_views: number;
  thruplays: number;
  ctr: number | null; // %
  cpc: number | null;
  cpm: number | null;
};

export type KpiSet = { total: Kpi; meta: Kpi; google: Kpi };

export type Creative = Kpi & {
  key: string;
  ad_id: string;
  active: boolean;
  anuncios: number;
  caption: string | null;
  title: string | null;
  type: "video" | "image";
  thumb: string | null;
  since: string | null;
  goal: "resultado" | "reconhecimento";
  link: string | null;
};

export type Balance = {
  platform: string;
  payment: "prepago" | "cartao" | "outro";
  payment_label: string | null;
  balance: number | null;
  days_left: number | null;
  spend_per_day: number;
  pending_payment: boolean;
  last_recharge: { at: string; amount: number; method: string | null } | null;
  updated_at: string;
};

export type DiaryItem = {
  id: string;
  at: string;
  platform: "meta" | "google" | "pagamento" | "conta";
  kind: string;
  title: string;
  detail: string | null;
  thumbs: string[];
};

// Quem são e de onde vêm os resultados (só totais; a portal-api antiga não manda este bloco).
export type PublicoFatia = { chave: string; nome: string; resultados: number; investimento?: number };
export type Publico = { total: number; idade: PublicoFatia[]; genero: PublicoFatia[]; posicao: PublicoFatia[]; plataforma: PublicoFatia[]; campanha: PublicoFatia[]; campanha_sem_resultado?: number };

// Respostas do formulário por empreendimento (só totais, sem dado pessoal). Cada grupo = leads com as mesmas respostas.
// momento = null: o formulário não pergunta quando a pessoa quer comprar.
export type Qualificacao = {
  // leads = total da plataforma (o mesmo do gráfico Campanha); pode passar da soma dos grupos se faltar resposta
  produtos: { nome: string; investimento: number; leads: number; perguntas: string[] }[];
  perguntas: { id: string; titulo: string }[];
  grupos: { produto: string; momento: "agora" | "seis" | "ano" | null; respostas: Record<string, string>; n: number }[];
};

// Perfil dos leads por faixa e por anúncio (só totais, sem dado pessoal). Vem só para cliente configurado.
type Opcao = { id: string; nome: string };
type PerguntaPerfil = { id: string; titulo: string; opcoes: Opcao[] };
export type PerfilLeads = {
  faixa: { id: string; titulo: string; opcoes: (Opcao & { grupo: string })[] };
  grupos: { id: string; nome: string; frase: string }[];
  corte: { grupos: string[]; frase: string; nome: string };
  filtro: PerguntaPerfil;
  perguntas: PerguntaPerfil[];
  ate: string; // leads e investimento vão até este dia
  investimento: number;
  leads: { anuncio: string | null; respostas: Record<string, string>; n: number; agendados: number }[];
  anuncios: { chave: string; nome: string; thumb: string | null; link: string | null; investimento: number; publico: Publico | null }[];
  sem_lead: { anuncios: number; investimento: number };
};

export type PortalData = {
  perfil_leads?: PerfilLeads | null;
  qualificacao?: Qualificacao | null;
  publico?: Publico | null;
  version: string;
  preview: boolean;
  cliente: { nome: string | null; objetivo: string; tem_google: boolean };
  periodo: { key: PeriodKey; atual: { since: string; until: string }; anterior: { since: string; until: string }; canal: Channel };
  atualizado_em: string | null;
  kpis: { atual: KpiSet; anterior: KpiSet; alcance: { atual: number | null; anterior: number | null } };
  serie_30d: { date: string; meta_spend: number; google_spend: number; results: number }[];
  criativos_ativos: Creative[];
  ranking_30d: Creative[];
  palavras_chave: Keyword[];
  leilao_google: Auction | null;
  gerenciador: ManagerRef[];
  loja: Loja | null;
  saldo: Balance[];
  diario: DiaryItem[];
};

export type Keyword = {
  texto: string; correspondencia: string | null; cliques: number; impressoes: number; custo: number;
  conversoes: number; ctr: number | null; cpc: number | null; em_primeiro: number | null; parcela_buscas: number | null;
};
export type Auction = {
  parcela: number | null; topo: number | null; primeiro: number | null;
  perdida_orcamento: number | null; perdida_classificacao: number | null; buscas_elegiveis: number;
  campanhas: { nome: string | null; impressoes: number; cliques: number; custo: number; parcela: number | null; primeiro: number | null; perdida_orcamento: number | null; perdida_classificacao: number | null }[];
};
export type ManagerRef = { anuncios_ativos: number; em_analise: number; com_problema: number; atualizado_em: string; biblioteca_url: string | null };

export type Query = { period: PeriodKey; channel: Channel; since?: string; until?: string };

export class NotFoundError extends Error {}

async function authHeaders(token: string, params: URLSearchParams): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  // Cliente comum não baixa a biblioteca de login: só carrega se houver sessão de mestre salva.
  let hasSession = false;
  try { hasSession = !!localStorage.getItem("302-portal-auth"); } catch { /* storage bloqueado */ }
  if (hasSession) {
    const { supabase } = await import("./supabase");
    const { data } = await supabase.auth.getSession();
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  // Só no `npm run dev` local: /c/qa-<cliente_id> usa o modo de verificação da portal-api.
  // VITE_QA_SECRET vive em .env.local (fora do git) e não existe no build de produção.
  if (import.meta.env.DEV && import.meta.env.VITE_QA_SECRET && token.startsWith("qa-")) {
    params.delete("t");
    params.set("cliente_id", token.slice(3));
    headers["x-sync-secret"] = import.meta.env.VITE_QA_SECRET;
  }
  return headers;
}

// Link da prévia oficial do anúncio (gerado na hora: o link da Meta expira).
export async function fetchPreview(token: string, adId: string): Promise<string> {
  const params = new URLSearchParams({ t: token, preview: adId });
  const headers = await authHeaders(token, params);
  const res = await fetch(`${PORTAL_API}?${params}`, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).url;
}

export async function fetchPortal(token: string, q: Query, signal?: AbortSignal): Promise<PortalData> {
  const params = new URLSearchParams({ t: token, period: q.period, channel: q.channel });
  if (q.period === "custom" && q.since && q.until) {
    params.set("since", q.since);
    params.set("until", q.until);
  }
  const headers = await authHeaders(token, params);

  const res = await fetch(`${PORTAL_API}?${params}`, { headers, signal });
  if (res.status === 404) throw new NotFoundError("not found");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// Loja (e-commerce): venda oficial = pedido pago na loja; nunca soma conversão das plataformas.
export type LojaResumo = {
  pedidos_pagos: number; receita: number; ticket: number | null; pedidos_criados: number; pedidos_pendentes: number;
  investimento: number; retorno: number | null; custo_por_pedido: number | null;
};
export type LojaGrupo = { nome: string; pedidos: number; receita: number; parte: number | null };
export type Loja = {
  atual: LojaResumo; anterior: LojaResumo;
  origem: LojaGrupo[]; estados: LojaGrupo[]; cidades: LojaGrupo[];
  produtos: { nome: string; quantidade: number; receita: number }[];
  serie_30d: { date: string; receita: number; pedidos: number }[];
  ultimos_pedidos: { numero: number; criado_em: string; total: number; pago: boolean; status: string; canal: string; local: string; entrega: string | null; itens: number }[];
};

// Procura uma página própria do cliente (ver BI_HOST e ACERVO_HOST em config.ts), publicada em <host>/<pasta>/<sha256 do token>/.
// Devolve o endereço ou null (inclusive se demorar ou falhar).
async function findPage(host: string, pasta: string, marca: string, token: string): Promise<string | null> {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    const hash = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
    const base = `${host}/${pasta}/${hash}/`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(`${base}ok.json`, { cache: "no-store", signal: ctrl.signal }).finally(() => clearTimeout(t));
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    return j && j[marca] === true ? base : null;
  } catch {
    return null;
  }
}
export const findBi = (token: string) => findPage(BI_HOST, "b", "bi", token);
export const findAcervo = (token: string) => findPage(ACERVO_HOST, "a", "acervo", token);
