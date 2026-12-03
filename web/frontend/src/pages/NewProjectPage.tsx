import { useEffect, useState, type DragEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError, uploadRecording, type Estimate, type Keys, type Quote, type RoiTemplate, type Template } from "../api";
import { usd } from "./CostsPage";
import { NoCreditsDialog, UploadIcon, WizardSteps } from "../components";
import { bytes } from "../format";
import { retentionText, useSite } from "../site";

const ACCEPT = ".mp4,.mov,.mkv,.webm,.avi,.m4v,.wmv";
const LANGUAGE_KEY = "canine.language"; // the last language chosen, offered again on this browser
const OTHER = "other";

function savedLanguage(): string {
  try {
    return localStorage.getItem(LANGUAGE_KEY) || "pt-BR";
  } catch {
    return "pt-BR";
  }
}

/** The video's length in seconds, read by the browser; null when it can't play the format (e.g. WMV, AVI). */
function videoSeconds(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (seconds: number | null) => {
      URL.revokeObjectURL(url);
      resolve(seconds);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => done(null);
    video.src = url;
  });
}

const plural = (n: number) => `${n} crédito${n === 1 ? "" : "s"}`;

export default function NewProjectPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [roiTemplates, setRoiTemplates] = useState<RoiTemplate[]>([]);
  const [roiTemplateId, setRoiTemplateId] = useState("");
  const [language, setLanguage] = useState(savedLanguage); // a code of the list, or a language's name
  const [otherOpen, setOtherOpen] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null); // of the chosen video, as the browser reads it
  const [quote, setQuote] = useState<Quote | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [noCredits, setNoCredits] = useState(false); // the "not enough credits" dialog
  const [step, setStep] = useState<1 | 2>(1); // 1: the project, 2: its recording
  const [keys, setKeys] = useState<Keys | null>(null); // with billing "keys": the person's own
  const [keyId, setKeyId] = useState(""); // the key it runs on; "" with none, or on the server's key
  const [estimate, setEstimate] = useState<Estimate | null>(null); // what it will roughly cost on that key
  const site = useSite();
  const usesCredits = site?.billing === "credits";

  useEffect(() => {
    api.templates().then(setTemplates, () => setTemplates([]));
    api.roiTemplates().then(setRoiTemplates, () => setRoiTemplates([]));
  }, []);

  useEffect(() => {
    if (!site) return;
    if (site.billing === "credits") {
      api.credits().then((c) => setBalance(c.balance), (e) => setError(e.message));
    } else {
      api.keys().then((k) => {
        setKeys(k);
        setKeyId(k.keys.length ? k.keys[k.keys.length - 1].id : ""); // the newest key
      }, (e) => setError(e.message));
    }
  }, [site]);

  useEffect(() => {
    setSeconds(null);
    if (!file) return;
    let current = true;
    videoSeconds(file).then((s) => current && setSeconds(s));
    return () => { current = false; };
  }, [file]);

  // The price, as soon as the video's length is known; the upload measures the video again and charges that.
  const quoteLanguage = templateId ? null : language.trim();
  useEffect(() => {
    setQuote(null);
    if (!usesCredits || seconds === null || quoteLanguage === "") return;
    let current = true;
    api.quote(seconds, quoteLanguage).then((q) => {
      if (!current) return;
      setQuote(q);
      setBalance(q.balance);
      setNoCredits(q.credits > q.balance);
    }, () => { /* e.g. a language name still being typed; the price shows once it's valid */ });
    return () => { current = false; };
  }, [seconds, quoteLanguage, usesCredits]);

  // With own keys: roughly what the recording will cost, once its length and the key are known.
  useEffect(() => {
    setEstimate(null);
    if (usesCredits || seconds === null || keys === null || (keys.keys.length === 0 && !keys.server_key)) return;
    let current = true;
    api.estimate(seconds, keyId || null).then((e) => current && setEstimate(e), () => {});
    return () => { current = false; };
  }, [seconds, keyId, keys, usesCredits]);

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step === 1) return setStep(2); // the browser already checked step 1's required fields
    if (!file) {
      setError("Escolha primeiro o vídeo do processo.");
      return;
    }
    setError(null);
    setProgress(0);
    try {
      const run = await uploadRecording(file, {
        name, templateId: templateId || null, language: language.trim(), roiTemplateId: roiTemplateId || null,
        apiKeyId: keyId || null,
      }, setProgress);
      navigate(`/runs/${run.id}`);
    } catch (err) {
      // The server measured the video and found it costs more than the balance (402): the dialog says so.
      if (err instanceof ApiError && err.status === 402) setNoCredits(true);
      else setError((err as Error).message);
      setProgress(null);
    }
  }

  const uploading = progress !== null;
  const short = quote !== null && quote.credits > quote.balance;
  // With own keys: none connected, and the site's key isn't offered.
  const noKey = !usesCredits && keys !== null && keys.keys.length === 0 && !keys.server_key;
  const template = templates.find((t) => t.id === templateId);
  const languages = site?.languages ?? [];
  const listed = languages.find((l) => l.code === language);
  // A remembered name that isn't in the list is shown as "Other", typed in.
  const other = otherOpen || (site !== null && !listed);
  const machineTranslated = other || Boolean(listed?.translated);

  function chooseLanguage(value: string) {
    setLanguage(value);
    try {
      localStorage.setItem(LANGUAGE_KEY, value.trim());
    } catch {
      /* not remembered; nothing else changes */
    }
  }

  function pickLanguage(value: string) {
    setOtherOpen(value === OTHER);
    chooseLanguage(value === OTHER ? "" : value);
  }

  return (
    <main className="page narrow">
      <div className="page-head" style={{ gap: 12 }}>
        <Link to="/" className="back">← Voltar aos projetos</Link>
        <h1>Novo projeto</h1>
        <p>Envie a gravação e o Canine a transforma em um PDD.</p>
      </div>

      <form className="card form" style={{ padding: 36, gap: 28 }} onSubmit={submit}>
        <WizardSteps step={step} />

        {step === 1 ? (
          <>
            <div className="field">
              <label htmlFor="np-name">Nome do projeto</label>
              <input id="np-name" type="text" placeholder="ex.: Aprovação de notas fiscais no SAP" value={name}
                     onChange={(e) => setName(e.target.value)} maxLength={120} />
            </div>

            <div className="field">
              <label htmlFor="np-template">Template do documento PDD</label>
              <p className="hint">A estrutura que o seu documento vai seguir.</p>
              <select id="np-template" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                <option value="">Template do Canine (padrão)</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.language})</option>)}
              </select>
              <p className="after">Usa o formato da sua empresa? <Link to="/templates">Adicione um template</Link></p>
            </div>

            <div className="field">
              <label htmlFor="np-language">Idioma do documento</label>
              <p className="hint">
                {template ? "Um template da empresa é escrito no próprio idioma dele." : "O idioma em que o PDD será escrito."}
              </p>
              {template ? (
                <select id="np-language" disabled value="template">
                  <option value="template">{template.language}</option>
                </select>
          ) : (
            <>
                  <select id="np-language" value={other ? OTHER : language} onChange={(e) => pickLanguage(e.target.value)}>
                    {languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                    <option value={OTHER}>Outro…</option>
                  </select>
                  {other && (
                    <input type="text" aria-label="Nome do idioma" placeholder="Digite o idioma, ex.: Tagalo"
                           required maxLength={40} value={language} autoFocus={otherOpen}
                           onChange={(e) => chooseLanguage(e.target.value)} style={{ marginTop: 10 }} />
                  )}
                  {machineTranslated && (
                    <p className="after">
                      O template do Canine é traduzido automaticamente para este idioma na primeira vez que é usado, então
                      títulos e rótulos podem soar menos naturais do que em português ou inglês.
                    </p>
                  )}
            </>
              )}
            </div>

            <div className="field">
              <label htmlFor="np-roi">Template de ROI</label>
              <p className="hint">As premissas da sua empresa para calcular quanto a automação do processo economiza.</p>
              <select id="np-roi" value={roiTemplateId} onChange={(e) => setRoiTemplateId(e.target.value)}>
                <option value="">Nenhum</option>
                {roiTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <p className="after">
                Todo projeto recebe uma avaliação de viabilidade da automação; com um template de ROI, também a
                economia, o payback e o ROI. <Link to="/roi/templates/new">Criar um template de ROI</Link>
              </p>
            </div>
          </>
        ) : (
          <>

            <div className="field">
              <label htmlFor="np-video">Vídeo</label>
              <p className="hint">Uma gravação de tela do processo. A narração é opcional, mas ajuda.</p>
              <label htmlFor="np-video" className={`dropzone${dragging ? " dragging" : ""}`}
                     onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                     onDragLeave={() => setDragging(false)} onDrop={onDrop}>
                <span className="dropzone-icon"><UploadIcon /></span>
                {file ? (
              <>
                    <strong>{file.name}</strong>
                    <span className="subtle small">{bytes(file.size)} · <span className="u">escolher outro</span></span>
              </>
            ) : (
              <>
                    <strong>Solte o vídeo aqui ou <span className="u">procure</span></strong>
                    <span className="subtle small">MP4, MOV, MKV, WebM, AVI ou WMV</span>
              </>
                )}
              </label>
              <input id="np-video" className="sr-only" type="file" accept={ACCEPT} disabled={uploading}
                     onChange={(e) => { setError(null); setFile(e.target.files?.[0] ?? null); }} />
              {uploading && (
                <div className="progress" style={{ marginTop: 14 }}>
                  <div className="bar"><div style={{ width: `${Math.round(progress * 100)}%` }} /></div>
                  <span className="subtle small" aria-live="polite">
                    {progress < 1 ? `Enviando… ${Math.round(progress * 100)}%` : "Verificando o vídeo…"}
                  </span>
                </div>
              )}
            </div>

            {usesCredits ? (
            <div className="field">
              <p className="field-title">Preço</p>
              <div className={`price${short ? " short" : ""}`} aria-live="polite">
                <strong>
                  {quote ? `Esta gravação: ${plural(quote.credits)}`
                    : file && seconds === null ? "O preço sai quando o vídeo for enviado"
                    : "Escolha um vídeo para ver o preço"}
                </strong>
                <span className="subtle small">
                  {balance === null ? "" : `Você tem ${plural(balance)}. `}
                  {site && `${plural(site.credits.per_minute)} por minuto iniciado de vídeo${
                    site.credits.translation ? `, mais ${plural(site.credits.translation)} na primeira vez que o template do Canine é traduzido para um idioma` : ""}.`}
                </span>
              </div>
              <p className="after">
                {short
                  ? "Você não tem créditos suficientes para esta gravação."
                  : "Se o projeto falhar, tentar de novo é grátis."}{" "}
                <Link to="/credits">{short ? "Comprar créditos" : "Seus créditos"}</Link>
              </p>
            </div>
            ) : (
              <div className="field">
                <label htmlFor="np-key">Provedor de IA</label>
                <p className="hint">O projeto roda no seu próprio provedor, que cobra de você.</p>
                {keys && keys.keys.length > 0 ? (
                  <select id="np-key" value={keyId} onChange={(e) => setKeyId(e.target.value)}>
                    {keys.keys.map((k) => (
                      <option key={k.id} value={k.id}>
                        {[keys.providers.find((p) => p.id === k.provider)?.label ?? k.provider,
                          k.name !== keys.providers.find((p) => p.id === k.provider)?.label ? k.name : "",
                          k.hint, k.model ?? ""].filter(Boolean).join(" · ")}
                      </option>
                    ))}
                  </select>
                ) : keys?.server_key ? (
                  <p className="price"><strong>Chave deste site</strong>
                    <span className="subtle small">Você não conectou uma chave própria, então ele roda na do site.</span></p>
                ) : keys && (
                  <p className="price short"><strong>Nenhum provedor conectado ainda</strong>
                    <span className="subtle small">Conecte seu provedor de IA para criar projetos.</span></p>
                )}
                {estimate && <EstimateLine estimate={estimate} />}
                <p className="after">
                  {noKey ? "" : "Precisa de outro? "}
                  <Link to="/account#api-key">{noKey ? "Conecte um provedor na página Conta" : "Gerencie seus provedores"}</Link>
                </p>
              </div>
            )}

            <div className="field">
              <label className="check">
                <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>
                  Tenho permissão para enviar esta gravação: as pessoas que aparecem nela foram avisadas, e a empresa
                  dona dela concorda com o processamento, inclusive pelo provedor de IA em que ele roda.
                </span>
              </label>
              <p className="after">
                A gravação é apagada {site ? retentionText(site.retention_days) : "depois de um tempo"}; o documento e suas
                capturas de tela ficam. <Link to="/privacy" target="_blank">Aviso de privacidade</Link>
              </p>
            </div>
          </>
        )}

        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions" style={{ paddingTop: 4 }}>
          {step === 1 ? (
            <>
              <Link to="/" className="btn btn-outline">Cancelar</Link>
              <button className="btn btn-dark">Próximo</button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-outline" disabled={uploading} onClick={() => setStep(1)}>Voltar</button>
              <button className="btn btn-dark" disabled={uploading || short || noKey || !consent}>Criar novo projeto</button>
            </>
          )}
        </div>
      </form>
      <NoCreditsDialog open={noCredits} onClose={() => setNoCredits(false)} />
    </main>
  );
}

/** "About $0.33 (between $0.23 and $0.43)", and what it's based on. */
function EstimateLine({ estimate: e }: { estimate: Estimate }) {
  if (e.basis === "free") return <p className="estimate"><strong>Grátis:</strong> roda no Ollama deste servidor.</p>;
  if (e.basis === "unknown" || e.mid === null) {
    return <p className="estimate subtle small">Sem estimativa: o Canine não tem preço para {e.unpriced.join(", ")}.</p>;
  }
  return (
    <p className="estimate" aria-live="polite">
      <strong>Cerca de {usd(e.mid)}</strong>{" "}
      <span className="subtle small">
        (entre {usd(e.low!)} e {usd(e.high!)},{" "}
        {e.basis === "history"
          ? `com base ${e.projects === 1 ? "no seu último projeto" : `nos seus ${e.projects} projetos`} nesses modelos)`
          : "estimativa aproximada a partir de projetos típicos)"}
        . Seu provedor cobra; refazer custa um pouco mais.
      </span>
    </p>
  );
}
