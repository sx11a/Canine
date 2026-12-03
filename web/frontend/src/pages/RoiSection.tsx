import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, type Roi, type Run } from "../api";
import RoiDashboard from "./RoiDashboard";
import { INDICATORS, VERDICTS, formatters, indicatorLabel, indicatorValue, isNegative, minutesText } from "../roi";

/** The project's ROI, read-only: worked out from the ROI template chosen when the project was created and from
what the recording shows. Projects without an ROI template have none. */
export default function RoiSection({ run, onChange }: { run: Run; onChange: (run: Run) => void }) {
  const roi = run.roi!;
  // Opened at /runs/<id>#roi: straight to this section.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash === "#roi") ref.current?.scrollIntoView({ block: "start" });
  }, []);
  const { inputs, result } = roi;
  if (!inputs.template_name) return null;
  const { money } = formatters(inputs.currency);

  const sources = { given: "informado", estimated: "estimado pela gravação", recorded: "como gravado, com a narração" };
  const time = result.minutes_per_run === null ? "Ainda não se sabe"
    : `${minutesText(result.minutes_per_run)} (${sources[result.minutes_source!]})`;
  const pending = run.status !== "done" ? "Os números da gravação são preenchidos quando o projeto ficar pronto."
    : result.runs_per_month === null ? "A gravação não diz com que frequência o processo roda: informe as execuções por mês abaixo para calcular a economia."
    : null;

  return (
    <section className="card" id="roi" ref={ref} aria-labelledby="sec-roi">
      <div className="card-head">
        <h2 id="sec-roi">Retorno sobre o investimento (ROI)</h2>
        <p className="subtle">
          Com o template de ROI “{inputs.template_name}”. Ele também está no documento Word, em uma seção própria.
        </p>
      </div>
      <RoiDashboard inputs={inputs} result={result} />
      {inputs.indicators.length > 0 && (
        <dl className="stats roi-results">
          {INDICATORS.filter((x) => inputs.indicators.includes(x.key)).map((x) => (
            <div key={x.key}>
              <dt>{indicatorLabel(x.key, inputs)}</dt>
              <dd className={isNegative(x.key, result) ? "negative" : undefined}>{indicatorValue(x.key, result, inputs)}</dd>
            </div>
          ))}
        </dl>
      )}
      {pending && <p className="subtle small">{pending}</p>}
      <div>
        <p className="field-title">Números usados</p>
        <dl className="facts roi-facts">
          <dt>Execuções por mês</dt><dd><RunsPerMonth run={run} onChange={onChange} /></dd>
          <dt>Tempo por execução</dt><dd>{time}</dd>
          <dt>Custo por hora</dt><dd>{money(inputs.hourly_cost)}</dd>
          <dt>Custo de construção</dt><dd>{money(inputs.build_cost ?? 0)}</dd>
          <dt>Custo de operação, por mês</dt><dd>{money(inputs.monthly_cost ?? 0)}</dd>
        </dl>
      </div>
    </section>
  );
}

/** The runs per month, which the recording often doesn't say: the author gives them, or clears them to go back to
the recording's. Saving writes the Word document again, with no model call. */
function RunsPerMonth({ run, onChange }: { run: Run; onChange: (run: Run) => void }) {
  const { inputs, result } = run.roi!;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const said = run.roi!.assessment?.runs_per_month ?? null;

  function start() {
    setText(inputs.runs_per_month === null ? "" : String(inputs.runs_per_month));
    setError(null);
    setEditing(true);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const value = text.trim() === "" ? null : Number(text.replace(",", "."));
    if (value !== null && !(value > 0 && value <= 1_000_000)) return setError("Digite um número maior que 0, ou deixe vazio.");
    setSaving(true);
    setError(null);
    try {
      onChange(await api.saveRoi(run.id, { ...inputs, runs_per_month: value }));
      setEditing(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    const shown = result.runs_per_month === null ? "Não dito na gravação"
      : `${formatters(inputs.currency).number(result.runs_per_month, Number.isInteger(result.runs_per_month) ? 0 : 1)} (${result.runs_source === "narration" ? "como dito na gravação" : "informado"})`;
    return (
      <span className="runs-value">
        {shown}
        {run.status === "done" && (
          <button type="button" className="link-btn" onClick={start}>{result.runs_per_month === null ? "Adicionar" : "Alterar"}</button>
        )}
      </span>
    );
  }
  return (
    <form className="runs-form" onSubmit={save}>
      <input type="number" inputMode="decimal" min={0} step="any" autoFocus aria-label="Execuções por mês"
             placeholder={said === null ? "ex.: 120" : String(said)} value={text}
             onChange={(e) => setText(e.target.value)} disabled={saving} />
      <button className="btn btn-dark btn-sm" disabled={saving}>{saving ? "Salvando…" : "Salvar"}</button>
      <button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={() => setEditing(false)}>Cancelar</button>
      <span className="subtle small runs-hint">
        {said === null ? "Quantas vezes por mês o processo é feito." : `Deixe vazio para usar o valor da gravação (${said}).`}
        {" "}O documento Word também é atualizado.
      </span>
      {error && <span className="error small" role="alert">{error}</span>}
    </form>
  );
}

const VERDICT_TEXT = {
  good: "Vale automatizar como está.",
  partial: "Parte dele pode ser automatizada, ou só depois de alguns ajustes.",
  poor: "Não é um bom candidato à automação como está.",
};
const LISTS = [
  { key: "strengths", title: "A favor", icon: "✓", tone: "good" },
  { key: "blockers", title: "Contra", icon: "✕", tone: "poor" },
  { key: "recommendations", title: "Recomendações", icon: "→", tone: "neutral" },
] as const;

/** A project made before the assessment existed: assessed on request, free (one model call on the saved results). */
export function AssessPrompt({ run, onChange }: { run: Run; onChange: (run: Run) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      onChange(await api.assess(run.id));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <section className="card" aria-labelledby="sec-viability">
      <div className="card-head">
        <h2 id="sec-viability">Viabilidade da automação</h2>
        <p className="subtle">
          Este projeto foi feito antes de o Canine avaliar se um processo vale ser automatizado. O Canine pode avaliá-lo
          agora a partir do que já encontrou na gravação, sem processar o vídeo de novo. É grátis e leva cerca de meio
          minuto; o documento Word também recebe a avaliação.
        </p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions" style={{ justifyContent: "flex-start" }}>
        <button type="button" className="btn btn-dark" disabled={busy} onClick={go}>
          {busy ? "Avaliando…" : "Avaliar este projeto"}
        </button>
      </div>
      {busy && <p className="subtle small" aria-live="polite">Avaliando o processo… esta página se atualiza quando terminar.</p>}
    </section>
  );
}

/** Whether the process is worth automating, as the AI assessed it from the recording. */
export function ViabilitySection({ roi }: { roi: Roi }) {
  const a = roi.assessment;
  if (!a) return null;
  const verdict = VERDICTS[a.verdict];
  return (
    <section className="card" aria-labelledby="sec-viability">
      <h2 id="sec-viability">Viabilidade da automação</h2>
      <div className={`verdict-banner verdict-banner-${verdict.tone}`}>
        <span className="verdict-mark" aria-hidden="true">{a.verdict === "good" ? "✓" : a.verdict === "partial" ? "~" : "✕"}</span>
        <div>
          <p className="verdict-title">{verdict.label}</p>
          <p className="verdict-lead">{VERDICT_TEXT[a.verdict]} {a.summary}</p>
        </div>
      </div>
      <div className="viability-cols">
        {LISTS.filter((l) => a[l.key].length > 0).map((l) => (
          <div key={l.key} className={`viability-col viability-col-${l.tone}`}>
            <h3><span className="viability-icon" aria-hidden="true">{l.icon}</span>{l.title}</h3>
            <ul>{a[l.key].map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        ))}
      </div>
      <p className="subtle small">Avaliado por IA a partir da gravação; revise antes de decidir. Também está no documento Word.</p>
    </section>
  );
}
