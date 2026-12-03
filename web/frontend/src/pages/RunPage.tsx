import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError, type ProcessModel, type Review, type Run, type SpecPreview } from "../api";
import { StatusPill } from "../components";
import { INPUT_KINDS, STAGE_LABELS, dateTime, duration } from "../format";
import { templateLabel, useSite } from "../site";
import RoiSection, { AssessPrompt, ViabilitySection } from "./RoiSection";
import { ISSUES } from "./ReviewPage";
import { usd } from "./CostsPage";
import { usePolling } from "../usePolling";

export default function RunPage() {
  const site = useSite();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [run, setRun] = useState<Run | null>(null);
  const [model, setModel] = useState<ProcessModel | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.run(id).then(setRun, (e: ApiError) => setError(e.status === 404 ? "Este projeto não existe." : e.message));
  }, [id]);
  useEffect(load, [load]);
  const active = run?.status === "queued" || run?.status === "running";
  usePolling(load, 2000, active);

  useEffect(() => {
    if (run?.status === "done" && !model) api.model(id).then(setModel, (e) => setError(e.message));
  }, [run?.status, id, model]);

  async function retry() {
    setRun(await api.retry(id));
  }

  async function remove() {
    if (!confirm("Apagar este projeto, o documento, as capturas e a gravação enviada?")) return;
    try {
      await api.remove(id);
      navigate("/");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (error && !run) {
    return <main className="page wide"><p className="error">{error}</p><Link to="/" className="back">← Voltar aos projetos</Link></main>;
  }
  if (!run) return <main className="page wide"><p className="muted">Carregando…</p></main>;

  return (
    <main className="page wide">
      <Link to="/" className="back">← Voltar aos projetos</Link>
      <section className="card">
        <div className="run-head">
          <div className="page-head">
            <h1>{run.name ?? run.process_name ?? run.video_name}</h1>
            <p className="subtle small">
              {run.video_name} · enviado em {dateTime(run.created_at)} · {templateLabel(run, site)}
            </p>
          </div>
          <StatusPill status={run.status} />
        </div>

        {active && <Stages run={run} />}

        {run.status === "failed" && (
          <div className="notice notice-error">
            <p>{run.error}</p>
            {run.recording_deleted_at
              ? <p className="small">A gravação foi apagada ao fim do prazo de retenção; envie-a de novo para tentar outra vez.</p>
              : site?.billing === "credits" && (run.refunded || run.credits === null)
                ? <p className="small">Crie o projeto de novo para processá-lo.</p>
                : <><button className="btn btn-dark" onClick={retry}>Tentar de novo</button>
                    <p className="small">
                      {site?.billing === "credits" ? "Tentar de novo é grátis e continua" : "Tentar de novo continua"} de onde parou.
                    </p></>}
            {run.refunded && run.recording_deleted_at && <p className="small">Os créditos foram devolvidos.</p>}
          </div>
        )}

        {run.status === "done" && (
          <>
            <div><a className="btn btn-dark btn-lg" href={api.documentUrl(run.id)} download>Baixar documento Word</a></div>
            {model && <Overview model={model} />}
            {run.summary && (
              <dl className="stats">
                <div><dt>Passos</dt><dd>{run.summary.steps ?? "–"}</dd></div>
                <div><dt>Capturas</dt><dd>{run.summary.screenshots ?? "–"}</dd></div>
                <div><dt>Tempo gravado</dt><dd>{duration(run.summary.recorded_seconds)}</dd></div>
                {site?.billing === "credits" ? <div><dt>Créditos</dt><dd>{run.credits ?? "–"}</dd></div>
                  : run.cost_usd != null && (
                    <div title="Estimado pelos tokens usados e pela tabela de preços, com refações e avaliação">
                      <dt><Link to="/dashboard" className="stat-link">Custo de IA até agora</Link></dt><dd>{usd(run.cost_usd)}</dd>
                    </div>)}
              </dl>
            )}
            {!!run.summary?.warnings.length && (
              <div className="notice">
                <strong>Vale conferir</strong>
                <ul>{run.summary.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </div>
            )}
          </>
        )}
        {run.recording_deleted_at && run.status === "done" && (
          <p className="subtle small">
            A gravação foi apagada em {dateTime(run.recording_deleted_at)} (prazo de retenção). O documento e as suas
            capturas continuam guardados.
          </p>
        )}
        {error && <p className="error">{error}</p>}
      </section>

      {run.status === "done" && (
        <ReviewCard run={run} onRedone={() => { load(); api.model(id).then(setModel, () => {}); }} />
      )}

      {run.roi && (run.roi.assessment ? <ViabilitySection roi={run.roi} />
        : run.status === "done" && <AssessPrompt run={run} onChange={setRun} />)}
      {run.roi && <RoiSection run={run} onChange={setRun} />}
      {run.status === "done" && <AutomationSpecSection run={run} />}

      {!active && (
        <div className="end">
          <button className="btn btn-danger-text" onClick={remove}>Apagar este projeto</button>
        </div>
      )}
    </main>
  );
}

/** The process's summary, applications and inputs; the steps, rules and exceptions are in the document. */
function Overview({ model }: { model: ProcessModel }) {
  const applications = [...new Set(model.as_is.map((s) => s.application).filter(Boolean))];
  return (
    <div className="overview">
      <p>{model.project_proposal}</p>
      <dl className="facts">
        <dt>Aplicações</dt>
        <dd>{applications.length ? applications.map((a) => <span key={a} className="chip">{a}</span>) : "Não identificadas"}</dd>
        <dt>Entradas</dt>
        <dd>
          {model.inputs.length ? (
            <ul className="plain">
              {model.inputs.map((input) => (
                <li key={input.name}>
                  {input.name} <span className="subtle small">({INPUT_KINDS[input.kind]}{input.source ? `, de ${input.source}` : ""})</span>
                </li>
              ))}
            </ul>
          ) : "Não identificadas"}
        </dd>
      </dl>
    </div>
  );
}

/** automation.md (spec.py): the file an AI agent reads to build the automation, with a preview of it. */
function AutomationSpecSection({ run }: { run: Run }) {
  const [preview, setPreview] = useState<SpecPreview | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api.automationPreview(run.id).then(setPreview, () => setPreview(null));
  }, [run.id, run.roi?.inputs]);
  return (
    <section className="card" aria-labelledby="sec-spec">
      <div className="card-head">
        <h2 id="sec-spec">Especificação da automação</h2>
        <p className="subtle">
          <strong className="text">automation.md</strong> é o arquivo que um agente de IA lê para construir a automação.
          Ele descreve o processo para uma máquina, não para uma pessoa: cada passo com o que há na tela, as decisões,
          regras de negócio, exceções e as perguntas que a gravação não responde. Descreve o processo, não uma
          ferramenta, então o mesmo arquivo pode virar Python hoje ou UiPath amanhã.
        </p>
      </div>

      <ol className="spec-flow" aria-label="Como é usado">
        <li>Gravação</li>
        <li className="spec-flow-file">automation.md</li>
        <li>Agente de IA<span>planeja e escreve o código</span></li>
        <li>Automação<span>revisada antes de rodar</span></li>
      </ol>

      {preview && (
        <div className={`code-file${open ? " open" : ""}`}>
          <div className="code-file-head">
            <span className="code-file-name">automation.md</span>
            <span className="subtle small">
              + {preview.screenshots} captura{preview.screenshots === 1 ? "" : "s"} ·{" "}
              {preview.open_questions
                ? `${preview.open_questions} pergunta${preview.open_questions === 1 ? "" : "s"} em aberto para responder antes de construir`
                : "nenhuma pergunta em aberto"}
            </span>
          </div>
          <pre tabIndex={0} aria-label="Prévia do automation.md">{preview.markdown}</pre>
          <button type="button" className="code-file-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? "Mostrar menos" : "Mostrar o arquivo inteiro"}
          </button>
        </div>
      )}

      <div className="spec-actions">
        <a className="btn btn-dark" href={api.automationUrl(run.id)} download>Baixar especificação da automação</a>
        <span className="subtle small">Um zip com o automation.md e uma captura de cada passo.</span>
      </div>
    </section>
  );
}

function Stages({ run }: { run: Run }) {
  // "reuse_run" stands for the three recording stages at once (a run made from an earlier one's captions).
  const current = run.stage === "reuse_run" ? run.stages.indexOf("transcribe") : run.stages.indexOf(run.stage ?? "");
  return (
    <div className="stages" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <ol>
        {run.stages.map((key, i) => {
          const state = run.status === "queued" ? "pending" : i < current ? "done" : i === current ? "current" : "pending";
          return (
            <li key={key} className={`stage stage-${state}`}>
              <span className="stage-dot" aria-hidden />
              {STAGE_LABELS[key] ?? key}
            </li>
          );
        })}
      </ol>
      <p className="muted small" aria-live="polite">
        {run.message ?? (run.status === "queued" ? "Aguardando os projetos anteriores terminarem" : "Iniciando")}
      </p>
      <p className="subtle small">
        Uma gravação de cinco minutos leva alguns minutos. Você pode sair desta página; o documento continua sendo feito.
      </p>
    </div>
  );
}

/** Is the document right? Approve it, or say what's wrong (on /runs/<id>/review) and have it done again with
those notes: the redo runs on the server for a minute or so, then each note gets an answer. */
function ReviewCard({ run, onRedone }: { run: Run; onRedone: () => void }) {
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.review(run.id).then(setReview, (e) => setError(e.message));
  }, [run.id]);
  // Coming back from the review page (/runs/<id>#review): straight to this card.
  useEffect(() => {
    if (review && window.location.hash === "#review") document.getElementById("review")?.scrollIntoView({ block: "center" });
  }, [review?.status]);
  // While redoing: ask until it's done, then show the new version everywhere on the page.
  const redoing = review?.status === "redoing";
  usePolling(() => {
    api.review(run.id).then((r) => {
      setReview(r);
      if (r.status !== "redoing") onRedone();
    }, () => {});
  }, 3000, redoing);

  async function act(call: (id: string) => Promise<Review>, after?: () => void) {
    setBusy(true);
    setError(null);
    try {
      setReview(await call(run.id));
      after?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!review) return error ? <p className="error">{error}</p> : null;
  const { steps, general } = review.feedback;
  const marked = new Set(steps.map((s) => s.number)).size;
  const last = review.versions.at(-1);
  const justRedone = review.status === "pending" && last && last.number === review.version;

  if (review.status === "approved") {
    return (
      <section className="card review-card approved" id="review" aria-labelledby="sec-review">
        <div className="verdict-banner verdict-banner-good">
          <span className="verdict-mark" aria-hidden="true">✓</span>
          <div>
            <h2 id="sec-review" className="verdict-title">Aprovado</h2>
            <p>
              Você aprovou este documento em {dateTime(review.approved_at!)}
              {review.version > 1 ? ` (versão ${review.version})` : ""}.
            </p>
          </div>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div>
          <button type="button" className="link-btn" style={{ marginLeft: 0 }} disabled={busy}
                  onClick={() => act(api.reopen)}>Desfazer a aprovação</button>
        </div>
      </section>
    );
  }

  if (redoing) {
    return (
      <section className="card review-card" id="review" aria-labelledby="sec-review" aria-busy="true">
        <div className="redo-progress">
          <span className="spinner" aria-hidden="true" />
          <div>
            <h2 id="sec-review" className="verdict-title">Refazendo o documento com as suas anotações…</h2>
            <p className="subtle" aria-live="polite">
              O Canine está olhando de novo os passos que você marcou, na gravação. Leva cerca de um minuto; você pode
              sair desta página.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="card review-card" id="review" aria-labelledby="sec-review">
      <div className="card-head">
        <h2 id="sec-review">{justRedone ? `A versão ${review.version} está pronta` : "Este documento está certo?"}</h2>
        <p className="subtle">
          {justRedone
            ? "O Canine refez o documento com as suas anotações. Veja o resultado de cada uma; baixe o documento Word para ler."
            : review.status === "changes_requested"
              ? "Você já disse o que está errado. Refaça o documento com as suas anotações, ou edite-as antes."
              : "Leia o documento Word e aprove-o, ou diga o que está errado para o Canine refazê-lo com as suas anotações."}
        </p>
      </div>

      {justRedone && (
        <>
          <ul className="redo-answers">
            {last.answers.map((a, i) => (
              <li key={i} className={`redo-answer ${a.outcome}`}>
                <span className="redo-mark" aria-hidden="true">
                  {a.outcome === "fixed" ? "✓" : a.outcome === "not_in_recording" ? "✕" : "?"}
                </span>
                <span>
                  <strong>{a.label}:</strong>{" "}
                  {a.outcome === "fixed" ? "corrigido" : a.outcome === "not_in_recording" ? "não está na gravação" : "incerto"}
                  <span className="subtle"> · {a.explanation}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="small">
            {last.changed.length
              ? <>Novos ou alterados: {last.changed.map((n) => `passo ${n}`).join(", ")}. <Link to={`/runs/${run.id}/review`}>Ver os passos</Link></>
              : "Nenhum passo mudou."}{" "}
            <button type="button" className="link-btn" disabled={busy}
                    onClick={() => act(api.undoRedo, onRedone)}>Desfazer esta refação</button>
          </p>
        </>
      )}

      {review.status === "changes_requested" && (
        <ul className="review-summary">
          {general && <li><strong>Em geral:</strong> {general}</li>}
          {steps.map((s) => (
            <li key={`${s.number}-${s.issue}`}>
              <strong>Passo {s.number}:</strong> {ISSUES.find((i) => i.issue === s.issue)?.label}
              {s.note && <span className="subtle"> · {s.note}</span>}
            </li>
          ))}
        </ul>
      )}
      {review.redo_error && review.status === "changes_requested" && (
        <p className="error" role="alert">A refação não deu certo: {review.redo_error}</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions" style={{ justifyContent: "flex-start" }}>
        {review.status === "changes_requested" ? (
          <>
            <button type="button" className="btn btn-dark" disabled={busy || review.redos_left === 0}
                    onClick={() => act(api.redo)}>Refazer com minhas anotações</button>
            <Link to={`/runs/${run.id}/review`} className="btn btn-outline">
              Editar anotações ({marked} passo{marked === 1 ? "" : "s"})
            </Link>
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => act(api.approve)}>
              Aprovar como está
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-dark" disabled={busy} onClick={() => act(api.approve)}>Aprovar</button>
            <Link to={`/runs/${run.id}/review`} className="btn btn-outline">Pedir mudanças</Link>
          </>
        )}
      </div>
      {review.redos_left !== null && review.status === "changes_requested" && (
        <p className="subtle small">
          {review.redos_left === 0 ? "Este projeto não pode mais ser refeito; crie-o de novo para mais refações."
            : `${review.redos_left} refaç${review.redos_left === 1 ? "ão restante" : "ões restantes"} para este projeto, grátis.`}
        </p>
      )}
    </section>
  );
}
