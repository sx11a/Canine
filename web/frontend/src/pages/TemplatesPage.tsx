import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type Template } from "../api";
import { UploadIcon } from "../components";
import { bytes, dateTime } from "../format";

export default function TemplatesPage() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const reading = useRef<AbortController | null>(null);

  const load = useCallback(() => {
    api.templates().then(setTemplates, (e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  // Leaving the page while a template is read cancels it too.
  useEffect(() => () => reading.current?.abort(), []);

  async function upload() {
    if (!file) return;
    const controller = new AbortController();
    reading.current = controller;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const template = await api.uploadTemplate(file, controller.signal);
      navigate(`/templates/${template.id}`);
    } catch (e) {
      if (controller.signal.aborted) setNotice("Cancelado. O template não foi adicionado.");
      else setError((e as Error).message);
      setBusy(false);
    } finally {
      reading.current = null;
    }
  }

  function cancel() {
    reading.current?.abort();
  }

  return (
    <main className="page medium">
      <div className="page-head">
        <h1>Templates</h1>
        <p>Use o formato de PDD da sua empresa em vez do padrão.</p>
      </div>
      <section className="card">
        <div className="card-head">
          <h2>Adicionar um template</h2>
          <p>
            Envie o documento Word que a sua empresa usa para PDDs. Ele é lido uma vez: capa, estilos e textos fixos
            são mantidos, instruções e sobras de outros processos (passos de exemplo, capturas, nomes) são removidas, e
            o restante é preenchido a cada gravação.
          </p>
        </div>
        <label htmlFor="tpl-file" className="dropzone">
          <span className="dropzone-icon"><UploadIcon /></span>
          {file ? (
            <>
              <strong>{file.name}</strong>
              <span className="subtle small">{bytes(file.size)} · <span className="u">escolher outro</span></span>
            </>
          ) : (
            <>
              <strong>Escolha um template ou <span className="u">procure</span></strong>
              <span className="subtle small">Documento Word (.docx)</span>
            </>
          )}
        </label>
        <input id="tpl-file" className="sr-only" type="file" accept=".docx" disabled={busy}
               onChange={(e) => { setError(null); setNotice(null); setFile(e.target.files?.[0] ?? null); }} />
        {busy && <p className="subtle small" aria-live="polite">Lendo o template… isso leva cerca de meio minuto.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="subtle small" role="status">{notice}</p>}
        <div className="actions">
          {busy && <button className="btn btn-outline" onClick={cancel}>Cancelar</button>}
          <button className="btn btn-dark" disabled={!file || busy} onClick={upload}>
            {busy ? "Lendo o template…" : "Adicionar template"}
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Seus templates</h2>
        {templates === null ? (
          <p className="muted">Carregando…</p>
        ) : templates.length === 0 ? (
          <p className="subtle">Nenhum template ainda. Os projetos usam o template do Canine até você adicionar um.</p>
        ) : (
          <ul className="list">
            {templates.map((t) => (
              <li key={t.id}>
                <Link to={`/templates/${t.id}`} className="list-row">
                  <span className="title">
                    <strong>{t.name}</strong>
                    <span className="subtle small">{t.language} · adicionado em {dateTime(t.created_at)}</span>
                  </span>
                  <span className="pill pill-done">Pronto</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
