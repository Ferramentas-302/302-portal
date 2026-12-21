import { Skeleton } from "../../components/ui";
import { useClient } from "./ClientLayout";

// Acervo de criativos de concorrentes: página pronta, hospedada à parte (ver ACERVO_HOST em config.ts).
export default function Acervo() {
  const { acervo, data, error } = useClient();
  if (error && !data) return <main className="page"><div className="banner">{error}</div></main>;
  if (acervo === undefined || !data) return <main className="page"><Skeleton h={300} /></main>;
  if (!acervo) return <main className="page"><p className="empty">Ainda não há um acervo de criativos para este portal.</p></main>;
  return (
    <div className="embed">
      <iframe src={acervo} title="Acervo de criativos de concorrentes" allow="fullscreen" allowFullScreen />
      <a className="embed-open no-print" href={acervo} target="_blank" rel="noopener noreferrer">Abrir em outra aba ou salvar em PDF</a>
    </div>
  );
}
