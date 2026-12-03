import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError, type ProcessModel, type Run, type Step, type StepIssue, type StepNote } from "../api";

/** What can be wrong with a step, in the order offered; `required`: can't be acted on without a note. */
export const ISSUES: { issue: StepIssue; label: string; placeholder: string; required?: boolean }[] = [
  { issue: "wording", label: "Texto errado", placeholder: "Como deveria ficar? (opcional)" },
  { issue: "missing_after", label: "Falta um passo depois dele", placeholder: "O que está faltando?", required: true },
  { issue: "split", label: "Deveriam ser dois passos", placeholder: "Onde começa o segundo? (opcional)" },
  { issue: "merge_next", label: "É o mesmo passo que o seguinte", placeholder: "Algo a acrescentar? (opcional)" },
  { issue: "screenshot", label: "Captura de tela errada", placeholder: "O que ela deveria mostrar? (opcional)" },
  { issue: "name", label: "Nome ou sistema errado", placeholder: "O nome certo" },
  { issue: "other", label: "Outra coisa", placeholder: "O que está errado?", required: true },
];

/** The author says what's wrong with the document: in general, and step by step, with each step's screenshot. */
export default function ReviewPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [run, setRun] = useState<Run | null>(null);
  const [model, setModel] = useState<ProcessModel | null>(null);
  const [general, setGeneral] = useState("");
  const [notes, setNotes] = useState<StepNote[]>([]);
  const [locked, setLocked] = useState<string | null>(null); // why the notes can't be changed now
  const [changed, setChanged] = useState<{ version: number; steps: number[] } | null>(null); // by the last redo
  const [redosLeft, setRedosLeft] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.run(id), api.model(id), api.review(id)]).then(([r, m, review]) => {
      setRun(r);
      setModel(m);
      setGeneral(review.feedback.general);
      setNotes(review.feedback.steps);
      setLocked(review.status === "approved"
        ? "Este projeto está aprovado. Desfaça a aprovação na página do projeto para pedir mudanças."
        : review.status === "redoing" ? "O documento está sendo refeito com as suas anotações; aguarde terminar." : null);
      const last = review.versions.at(-1);
      if (last && last.number === review.version) setChanged({ version: last.number, steps: last.changed });
      setRedosLeft(review.redos_left);
    }, (e: ApiError) => setError(e.status === 404 ? "Este projeto não existe." : e.message));
  }, [id]);

  async function save(redo = false) {
    const missing = notes.find((n) => ISSUES.find((i) => i.issue === n.issue)?.required && !n.note.trim());
    if (missing) {
      setError(`Passo ${missing.number}: diga o que está ${missing.issue === "missing_after" ? "faltando" : "errado"}.`);
      document.getElementById(`step-${missing.number}`)?.scrollIntoView({ block: "center" });
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.saveFeedback(id, { general, steps: notes });
      if (redo) await api.redo(id);
      navigate(`/runs/${id}#review`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  if (error && !model) {
    return <main className="page medium"><p className="error">{error}</p><Link to={`/runs/${id}`} className="back">← Voltar ao projeto</Link></main>;
  }
  if (!run || !model) return <main className="page medium"><p className="muted">Carregando…</p></main>;
  const marked = new Set(notes.map((n) => n.number)).size;

  return (
    <main className="page medium review-page">
      <Link to={`/runs/${id}`} className="back">← Voltar ao projeto</Link>
      <div className="page-head">
        <h1>Revisar o documento</h1>
        <p>
          Marque o que está errado em “{run.name || model.process_name}”: passo a passo, ou de forma geral. Depois, “Salvar
          e refazer”: o Canine olha esses passos de novo na gravação e refaz o documento, mudando só o que você
          marcou.
        </p>
      </div>

      {locked && <p className="notice">{locked}</p>}

      <section className="card" aria-labelledby="sec-general">
        <h2 id="sec-general">Em geral</h2>
        <div className="field">
          <label htmlFor="rv-general" className="hint">
            Tudo o que não for sobre um passo só, ex.: “falta a parte da aprovação” ou “é tudo um processo só”.
          </label>
          <textarea id="rv-general" rows={3} maxLength={3000} value={general} disabled={!!locked}
                    onChange={(e) => setGeneral(e.target.value)} placeholder="Opcional" />
        </div>
      </section>

      <section className="card" aria-labelledby="sec-steps">
        <div className="card-head">
          <h2 id="sec-steps">Passos</h2>
          <p className="subtle">{model.as_is.length} passos, como no documento. Marque só os que estão errados.</p>
        </div>
        <ol className="steps review-steps">
          {model.as_is.map((step) => (
            <ReviewStep key={step.number} step={step} disabled={!!locked}
                        changedIn={changed?.steps.includes(step.number) ? changed.version : null}
                        notes={notes.filter((n) => n.number === step.number)}
                        onChange={(change) => setNotes((all) => {
                          const mine = change(all.filter((n) => n.number === step.number));
                          return [...all.filter((n) => n.number !== step.number), ...mine].sort((a, b) => a.number - b.number);
                        })} />
          ))}
        </ol>
      </section>

      <div className="review-bar">
        <span className="subtle small" aria-live="polite">
          {marked === 0 && !general.trim() ? "Nada marcado ainda"
            : `${marked} passo${marked === 1 ? "" : "s"} marcado${marked === 1 ? "" : "s"}${general.trim() ? ", e uma anotação geral" : ""}`}
        </span>
        {error && <span className="error small" role="alert">{error}</span>}
        <div className="review-bar-actions">
          <Link to={`/runs/${id}`} className="btn btn-outline">Cancelar</Link>
          <button type="button" className="btn btn-outline" disabled={saving || !!locked} onClick={() => save()}>
            Salvar anotações
          </button>
          <button type="button" className="btn btn-dark" disabled={saving || !!locked || redosLeft === 0
                    || (notes.length === 0 && !general.trim())} onClick={() => save(true)}>
            {saving ? "Salvando…" : "Salvar e refazer"}
          </button>
        </div>
      </div>
    </main>
  );
}

/** One step, with what the author marked wrong in it. */
function ReviewStep({ step, notes, disabled, changedIn, onChange }: {
  step: Step; notes: StepNote[]; disabled: boolean; changedIn: number | null; onChange: (change: (mine: StepNote[]) => StepNote[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const shown = open || notes.length > 0;

  function toggle(issue: StepIssue) {
    onChange((mine) => mine.some((n) => n.issue === issue) ? mine.filter((n) => n.issue !== issue)
      : [...mine, { number: step.number, issue, note: "" }]);
  }
  function write(issue: StepIssue, note: string) {
    onChange((mine) => mine.map((n) => (n.issue === issue ? { ...n, note } : n)));
  }

  return (
    <li id={`step-${step.number}`} className={`step review-step${notes.length ? " marked" : ""}`}>
      <div className="step-text">
        <div className="step-meta">
          <span className="step-number">{step.number}</span>
          {step.application && <span className="chip">{step.application}</span>}
          {step.time && <span className="subtle small">em {step.time}</span>}
          {changedIn !== null && <span className="tag review-changed">Alterado na versão {changedIn}</span>}
          {notes.length > 0 && <span className="tag tag-remove">{notes.length} problema{notes.length === 1 ? "" : "s"}</span>}
        </div>
        <p>{step.instruction}</p>
        {step.decision && <p className="decision"><strong>Decisão:</strong> {step.decision}</p>}
        {!shown && (
          <button type="button" className="btn btn-outline btn-sm review-open" disabled={disabled}
                  onClick={() => setOpen(true)}>Algo errado</button>
        )}
      </div>
      {step.image_url ? (
        <a href={step.image_url} target="_blank" rel="noreferrer" className="step-shot">
          <img src={step.image_url} alt={`Captura de tela do passo ${step.number}`} loading="lazy" />
        </a>
      ) : (
        <div className="step-shot empty subtle small">Sem captura de tela</div>
      )}
      {shown && (
          <div className="review-issues">
            <p className="field-title small">O que está errado neste passo?</p>
            <div className="issue-chips" role="group" aria-label={`Problemas no passo ${step.number}`}>
              {ISSUES.map((i) => (
                <button key={i.issue} type="button" disabled={disabled}
                        className={`issue-chip${notes.some((n) => n.issue === i.issue) ? " on" : ""}`}
                        aria-pressed={notes.some((n) => n.issue === i.issue)} onClick={() => toggle(i.issue)}>
                  {i.label}
                </button>
              ))}
            </div>
            {ISSUES.filter((i) => notes.some((n) => n.issue === i.issue)).map((i) => (
              <label key={i.issue} className="issue-note">
                <span className="small">{i.label}</span>
                <input type="text" maxLength={600} disabled={disabled} placeholder={i.placeholder} required={i.required}
                       value={notes.find((n) => n.issue === i.issue)!.note} onChange={(e) => write(i.issue, e.target.value)} />
              </label>
            ))}
            {notes.length === 0 && (
              <button type="button" className="link-btn review-close" onClick={() => setOpen(false)}>Nada errado</button>
            )}
          </div>
      )}
    </li>
  );
}
