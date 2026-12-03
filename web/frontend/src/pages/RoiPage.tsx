import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type RoiTemplate } from "../api";
import { PlusIcon } from "../components";
import { dateTime } from "../format";
import { formatters } from "../roi";

/** ROI templates: a company's assumptions, chosen for projects. */
export default function RoiPage() {
  const [templates, setTemplates] = useState<RoiTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.roiTemplates().then(setTemplates, (e) => setError(e.message));
  }, []);

  return (
    <main className="page wide">
      <div className="page-head">
        <h1>Retorno sobre investimento</h1>
        <p>
          Cadastre uma vez as premissas de ROI da sua empresa como um template e escolha-o nos seus projetos. A página
          de cada projeto mostra quanto a automação do processo economizaria e se vale a pena.
        </p>
      </div>
      {error && <p className="error">{error}</p>}

      <section className="card" aria-labelledby="sec-roi-templates">
        <h2 id="sec-roi-templates">Templates de ROI</h2>
        <div>
          <Link to="/roi/templates/new" className="btn btn-dark"><PlusIcon /> Novo template de ROI</Link>
        </div>
        {templates === null ? <p className="muted">Carregando…</p> : templates.length === 0 ? (
          <p className="subtle">
            Nenhum ainda. Um template de ROI guarda o custo por hora, o custo para construir e manter uma automação e
            os indicadores que você reporta; assim, cada projeto só precisa das execuções por mês e do tempo por execução.
          </p>
        ) : (
          <ul className="roi-template-list">
            {templates.map((t) => {
              const { money } = formatters(t.assumptions.currency);
              return (
                <li key={t.id}>
                  <Link to={`/roi/templates/${t.id}`}>{t.name}</Link>
                  <span className="subtle small">
                    {money(t.assumptions.hourly_cost)}/h · construção {money(t.assumptions.build_cost)} ·{" "}
                    {t.assumptions.indicators.length} indicadores · alterado em {dateTime(t.updated_at)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

    </main>
  );
}
