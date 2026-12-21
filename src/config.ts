// Valores PÚBLICOS do Supabase do 302 Core (a anon key é pública por natureza:
// o acesso aos dados é controlado por RLS e pela edge function portal-api).
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://vepdxkmlmdvdgbhckfss.supabase.co";
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZlcGR4a21sbWR2ZGdiaGNrZnNzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYwOTI4MDAsImV4cCI6MjA4MTY2ODgwMH0.KmTGdx58WnKqsUp9H5Y9p-4HWHEZZuYcVi90tImuHlk";
export const PORTAL_API = `${SUPABASE_URL}/functions/v1/portal-api`;

// WhatsApp da 302 para o botão "Falar com a 302" (só dígitos, com DDI: 55 + DDD + número).
// Vazio = botão escondido.
export const WHATSAPP_302 = "";

// BI próprio de um cliente (ex.: e-commerce), hospedado à parte no projeto Cloudflare Pages "302-bi".
// O caminho é o sha256 do token do portal: só quem tem o link chega nele. Se existir, o link do cliente abre o BI.
export const BI_HOST = "https://302-bi.pages.dev";

// Acervo de criativos de concorrentes de um cliente: mesmo esquema do BI, em projeto próprio ("302-acervo").
// Se existir, o portal mostra a aba "Acervo". A variável serve só para testar com um site local.
export const ACERVO_HOST = import.meta.env.VITE_ACERVO_HOST ?? "https://302-acervo.pages.dev";
