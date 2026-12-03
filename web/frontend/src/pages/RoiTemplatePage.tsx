import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type Currency, type Indicator, type RoiAssumptions } from "../api";
import { WizardSteps } from "../components";
import { CURRENCIES, DEFAULT_ASSUMPTIONS, INDICATORS } from "../roi";

type NumberField = "hourly_cost" | "build_cost" | "monthly_cost" | "months" | "hours_per_fte";
type Form = Record<NumberField, string> & { name: string; currency: Currency; indicators: Indicator[] };

const toForm = (name: string, a: RoiAssumptions): Form => ({
  name, currency: a.currency, indicators: a.indicators,
  hourly_cost: a.hourly_cost?.toString() ?? "", build_cost: a.build_cost?.toString() ?? "",
  monthly_cost: a.monthly_cost?.toString() ?? "", months: String(a.months), hours_per_fte: String(a.hours_per_fte),
});

const num = (text: string) => (text.trim() === "" || Number.isNaN(Number(text)) ? null : Number(text));

/** An ROI template, new (/roi/templates/new) or existing: a company's assumptions and the indicators it reports. */
export default function RoiTemplatePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState<Form | null>(id ? null : toForm("", DEFAULT_ASSUMPTIONS));
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) api.roiTemplate(id).then((t) => setForm(toForm(t.name, t.assumptions)), (e) => setError(e.message));
  }, [id]);

  if (!form) {
    return <main className="page narrow">{error ? <p className="error">{error}</p> : <p className="muted">Carregando…</p>}</main>;
  }

  const set = (key: keyof Form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });
  const toggle = (key: Indicator) => {
    const on = form.indicators.includes(key);
    setForm({ ...form, indicators: INDICATORS.map((x) => x.key).filter((k) => (k === key ? !on : form.indicators.includes(k))) });
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    if (step === 1) return setStep(2); // the browser already checked step 1's required fields
    const assumptions: RoiAssumptions = {
      hourly_cost: num(form.hourly_cost), build_cost: num(form.build_cost), monthly_cost: num(form.monthly_cost),
      months: 12, hours_per_fte: num(form.hours_per_fte) ?? 168,
      currency: form.currency, indicators: form.indicators,
    };
    setBusy(true);
    setError(null);
    try {
      if (id) await api.updateRoiTemplate(id, form.name.trim(), assumptions);
      else await api.createRoiTemplate(form.name.trim(), assumptions);
      navigate("/roi");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!id || !confirm("Apagar este template de ROI? Projetos que o usaram mantêm a própria cópia dos números.")) return;
    try {
      await api.deleteRoiTemplate(id);
      navigate("/roi");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const field = (key: NumberField, label: string, hint: string, placeholder = "", optional = false) => (
    <div className={`field${optional ? " optional" : ""}`}>
      <label htmlFor={`rt-${key}`}>{label}</label>
      <input id={`rt-${key}`} type="number" min={0} step="any" inputMode="decimal" placeholder={placeholder}
             value={form[key]} onChange={set(key)} required={key === "hours_per_fte"} />
      <p className="after">{hint}</p>
    </div>
  );

  return (
    <main className="page narrow">
      <div className="page-head" style={{ gap: 12 }}>
        <Link to="/roi" className="back">← Voltar ao ROI</Link>
        <h1>{id ? "Template de ROI" : "Novo template de ROI"}</h1>
        <p>
          Os números da sua empresa para calcular quanto a automação de um processo economiza. Escolha-o num projeto e
          os números são copiados para lá; execuções por mês e tempo por execução vêm de cada projeto.
        </p>
      </div>

      <form className="card form roi-form" style={{ padding: 36 }} onSubmit={submit}>
        <div className="roi-wide"><WizardSteps step={step} /></div>

        {step === 1 ? (
          <>
            <div className="field roi-wide">
              <label htmlFor="rt-name">Nome</label>
              <input id="rt-name" type="text" required maxLength={120} placeholder="ex.: Time financeiro" value={form.name}
                     onChange={set("name")} />
            </div>
            <div className="field">
              <label htmlFor="rt-currency">Moeda</label>
              <select id="rt-currency" value={form.currency} onChange={set("currency")}>
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </div>
            {field("hourly_cost", "Custo por hora de quem executa", "Salário mais encargos, por hora trabalhada.", "ex.: 45")}
            {field("hours_per_fte", "Horas por mês de uma pessoa em tempo integral", "Para o FTE liberado: ex.: 168, ou 220 pela CLT.")}
            {field("build_cost", "Custo para construir a automação (opcional)", "Pago uma vez: desenvolvimento e testes. Vazio: nenhum.", "ex.: 8000", true)}
            {field("monthly_cost", "Custo para mantê-la, por mês (opcional)", "Licenças, infraestrutura e manutenção. Vazio: nenhum.", "ex.: 300", true)}
          </>
        ) : (
          <>
            <div className="field roi-wide">
              <p className="field-title" id="rt-indicators">Indicadores a reportar</p>
              <div className="roi-indicators" role="group" aria-labelledby="rt-indicators">
                {INDICATORS.map((x) => (
                  <label key={x.key} className="check">
                    <input type="checkbox" checked={form.indicators.includes(x.key)} onChange={() => toggle(x.key)} />
                    <span>{x.label}<span className="check-hint">{x.hint}</span></span>
                  </label>
                ))}
              </div>
            </div>
          </>
        )}

        {error && <p className="error roi-wide" role="alert">{error}</p>}
        <div className="actions roi-wide">
          {id && <button type="button" className="btn btn-danger-text" onClick={remove}>Apagar</button>}
          {step === 1
            ? <Link to="/roi" className="btn btn-outline">Cancelar</Link>
            : <button type="button" className="btn btn-outline" onClick={() => setStep(1)}>Voltar</button>}
          <button className="btn btn-dark" disabled={busy}>
            {step === 1 ? "Próximo" : busy ? "Salvando…" : id ? "Salvar" : "Criar template de ROI"}
          </button>
        </div>
      </form>
    </main>
  );
}
