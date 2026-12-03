import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError, type TemplateAction, type TemplateBlock, type TemplateDetail } from "../api";
import { TEMPLATE_ACTIONS, dateTime } from "../format";

export default function TemplatePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [template, setTemplate] = useState<TemplateDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null); // the block being changed

  useEffect(() => {
    api.template(id).then(setTemplate, (e: ApiError) =>
      setError(e.status === 404 ? "Este template não existe." : e.message));
  }, [id]);

  async function remove() {
    if (!confirm("Apagar este template? Documentos já gerados com ele não são afetados.")) return;
    try {
      await api.removeTemplate(id);
      navigate("/templates");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function undo(b: TemplateBlock) {
    try {
      setTemplate(await api.changeTemplateBlock(id, b.index, b.original!.action, b.original!.purpose));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (error && !template) {
    return <main className="page wide"><p className="error">{error}</p><Link to="/templates" className="back">← Todos os templates</Link></main>;
  }
  if (!template) return <main className="page wide"><p className="muted">Carregando…</p></main>;

  const removed = template.blocks.filter((b) => b.action === "remove");
  const filled = template.blocks.filter((b) => TEMPLATE_ACTIONS[b.action]?.tone === "fill" && b.kind !== "steps");

  return (
    <main className="page wide">
      <Link to="/templates" className="back">← Todos os templates</Link>
      <section className="card">
        <div className="page-head">
          <h1 style={{ fontSize: 34 }}>{template.name}</h1>
          <p className="subtle small">{template.language} · adicionado em {dateTime(template.created_at)}</p>
        </div>
        <dl className="stats">
          <div><dt>Partes preenchidas por processo</dt><dd>{filled.length}</dd></div>
          <div><dt>Removidas</dt><dd>{removed.length}</dd></div>
          <div><dt>Marcadores</dt><dd>{template.placeholders.length}</dd></div>
          <div><dt>Passos escritos como</dt><dd className="mono">{template.step_label}…</dd></div>
        </dl>
        <p className="small muted">
          Tudo o que a gravação não diz (contatos, versões, volumes…) é escrito como{" "}
          <mark>{template.missing_label}</mark> para você completar.
        </p>
      </section>

      {template.placeholders.length > 0 && (
        <section className="card">
          <h2>Marcadores</h2>
          <ul className="plain">
            {template.placeholders.map((p) => (
              <li key={p.text}><code>{p.text}</code> <span className="subtle small">— {p.meaning}</span></li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h2>Como o template é usado</h2>
          <p>
            Cada parte do template, em ordem, com o que acontece com ela. Se o Canine errou alguma parte, mude:
            projetos criados depois seguem a sua mudança, e os já feitos mantêm a deles.
          </p>
        </div>
        <div className="table-scroll">
          <table className="blocks">
            <thead><tr><th>Parte do template</th><th>O que acontece</th></tr></thead>
            <tbody>
              {template.blocks.map((b) => {
                const action = TEMPLATE_ACTIONS[b.action] ?? { label: b.action, tone: "keep" };
                return (
                  <tr key={`${b.kind}-${b.index}`} className={`block-${action.tone}${b.kind === "heading" ? " block-heading" : ""}`}>
                    <td>
                      {b.kind === "table" && <span className="subtle small">Tabela: </span>}
                      {b.kind === "steps" ? <em>Novo: os passos detalhados</em> : b.text || <span className="muted">(vazio)</span>}
                    </td>
                    <td>
                      {editing === b.index && b.kind !== "steps" ? (
                        <BlockEditor block={b} templateId={id} onSaved={(t) => { setTemplate(t); setEditing(null); }}
                                     onCancel={() => setEditing(null)} />
                      ) : (
                        <>
                          <span className={`tag tag-${action.tone}`}>{action.label}</span>
                          {(b.purpose || b.reason) && <div className="subtle">{b.purpose || b.reason}</div>}
                          {b.original && (
                            <div className="subtle small block-changed">
                              Alterado por você; o Canine tinha “{TEMPLATE_ACTIONS[b.original.action]?.label ?? b.original.action}”.{" "}
                              <button type="button" className="link-btn" onClick={() => undo(b)}>Desfazer</button>
                            </div>
                          )}
                          {b.editable && editing === null && (
                            <button type="button" className="link-btn block-change" onClick={() => setEditing(b.index)}>
                              Alterar
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      <div className="end">
        <button className="btn btn-danger-text" onClick={remove}>Apagar este template</button>
      </div>
    </main>
  );
}

const CHOICES: Record<string, { action: TemplateAction; label: string; hint: string }[]> = {
  paragraph: [
    { action: "keep", label: "Manter como está", hint: "Texto fixo que serve para qualquer processo." },
    { action: "remove", label: "Remover", hint: "Instruções, ou sobras de outro processo." },
    { action: "write", label: "Escrever para cada processo", hint: "O Canine escreve esta parte a partir da gravação." },
  ],
  table: [
    { action: "keep", label: "Manter como está", hint: "Uma tabela que serve para qualquer processo." },
    { action: "remove", label: "Remover", hint: "Um exemplo de outro processo." },
    { action: "table_rows", label: "Preencher as linhas", hint: "Uma linha por item do processo, ex.: por sistema." },
    { action: "table_answers", label: "Preencher as respostas", hint: "Uma coluna de respostas às perguntas da tabela." },
  ],
};

/** Changes what happens to one part of the template. */
function BlockEditor({ block, templateId, onSaved, onCancel }: {
  block: TemplateBlock; templateId: string; onSaved: (t: TemplateDetail) => void; onCancel: () => void;
}) {
  const choices = CHOICES[block.kind === "table" ? "table" : "paragraph"];
  const [action, setAction] = useState<TemplateAction>(block.action);
  const [purpose, setPurpose] = useState(block.purpose);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fills = action === "write" || action === "table_rows" || action === "table_answers";

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onSaved(await api.changeTemplateBlock(templateId, block.index, action, fills ? purpose : ""));
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form className="block-editor" onSubmit={save}>
      <fieldset>
        <legend className="sr-only">O que acontece com esta parte</legend>
        {choices.map((c) => (
          <label key={c.action} className="block-choice">
            <input type="radio" name={`block-${block.index}`} checked={action === c.action}
                   onChange={() => setAction(c.action)} />
            <span><strong>{c.label}</strong><span className="subtle small">{c.hint}</span></span>
          </label>
        ))}
      </fieldset>
      {fills && (
        <label className="block-purpose">
          <span className="small">O que ela deve conter para cada processo</span>
          <textarea rows={2} maxLength={300} required value={purpose} onChange={(e) => setPurpose(e.target.value)}
                    placeholder={action === "table_rows" ? "ex.: Uma linha por sistema usado no processo"
                      : "ex.: Uma breve descrição do processo"} />
        </label>
      )}
      {error && <p className="error small" role="alert">{error}</p>}
      <div className="block-actions">
        <button className="btn btn-dark btn-sm" disabled={saving}>{saving ? "Salvando…" : "Salvar"}</button>
        <button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}
