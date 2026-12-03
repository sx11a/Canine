import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, type Credits, type Keys } from "../api";
import { useAuth } from "../App";
import { initials } from "../components";
import { dateTime } from "../format";
import { useSite } from "../site";

export default function AccountPage() {
  const { user } = useAuth();
  const site = useSite();

  if (!user || !site) return null;
  const credits = site.billing === "credits";
  return (
    <main className="page medium">
      <div className="page-head">
        <h1>Conta</h1>
        <p>Seus dados pessoais, {credits ? "créditos" : "provedor de IA"} e informações.</p>
      </div>
      <InfoSection />
      {credits ? <CreditsSection /> : <KeysSection />}
      <DataSection />
    </main>
  );
}

function useStatus() {
  const [status, setStatus] = useState<{ ok?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<string>) {
    setBusy(true);
    setStatus({});
    try {
      setStatus({ ok: await action() });
    } catch (e) {
      setStatus({ error: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  const message = status.ok ? <p className="notice-ok" role="status">{status.ok}</p>
    : status.error ? <p className="error" role="alert">{status.error}</p> : null;
  return { busy, run, message };
}

function InfoSection() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const { busy, run, message } = useStatus();

  function save(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      setUser(await api.updateProfile(name));
      return "Salvo.";
    });
  }

  if (!user) return null;
  return (
    <form className="card" aria-labelledby="sec-info" onSubmit={save}>
      <div className="section-head">
        <span className="avatar large" aria-hidden="true">{initials(user)}</span>
        <h2 id="sec-info">Seus dados</h2>
      </div>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="ac-name">Nome</label>
          <input id="ac-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ac-email">E-mail</label>
          <input id="ac-email" type="email" value={user.email} readOnly aria-describedby="ac-email-hint" />
          <p id="ac-email-hint" className="subtle small">Vem da conta Google com que você entra.</p>
        </div>
      </div>
      {message}
      <div className="actions"><button className="btn btn-dark" disabled={busy}>Salvar alterações</button></div>
    </form>
  );
}

/** People's own AI provider keys (billing "keys"): projects run on them, so the provider bills their owner. */
function KeysSection() {
  const [keys, setKeys] = useState<Keys | null>(null);
  const [provider, setProvider] = useState("openai");
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const { busy, run, message } = useStatus();
  const { hash } = useLocation();

  useEffect(() => {
    api.keys().then(setKeys, () => setKeys({ keys: [], server_key: false, providers: [] }));
  }, []);
  useEffect(() => {
    // Linked from the new-project page as /account#api-key.
    if (hash === "#api-key" && keys) document.getElementById("api-key")?.scrollIntoView();
  }, [hash, keys]);

  const chosen = keys?.providers.find((p) => p.id === provider);
  const label = (id: string) => keys?.providers.find((p) => p.id === id)?.label ?? id;

  function connect(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api.addKey(provider, name, chosen?.needs_key ? key : "", model);
      setKeys(await api.keys());
      setName("");
      setKey("");
      setModel("");
      return chosen?.needs_key ? "Chave conectada." : "Conectado.";
    });
  }

  function remove(id: string, text: string) {
    if (!confirm(`Remover “${text}”? Os projetos aguardando para rodar nela vão parar.`)) return;
    run(async () => {
      await api.removeKey(id);
      setKeys(await api.keys());
      return "Removido.";
    });
  }

  return (
    <section className="card" id="api-key" aria-labelledby="sec-api">
      <div className="card-head">
        <h2 id="sec-api">Provedor de IA</h2>
        <p>
          O Canine processa as suas gravações com o seu próprio provedor de IA, que cobra diretamente de você o que cada
          projeto usar. Conecte uma chave da OpenAI, Anthropic (Claude) ou Google (Gemini)
          {keys?.providers.some((p) => p.id === "ollama") ? ", ou use o Ollama deste servidor" : ""}.
        </p>
      </div>

      {keys?.keys.map((k) => (
        <div key={k.id} className="key-row">
          <div className="who">
            <span className="dot" aria-hidden="true" />
            <div>
              <div className="label">{label(k.provider)}{k.name !== label(k.provider) ? ` · ${k.name}` : ""}</div>
              <div className="hint">
                {[k.hint, k.model ? `modelo ${k.model}` : "modelos padrão", `conectado em ${dateTime(k.created_at)}`]
                  .filter(Boolean).join(" · ")}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-danger-text" disabled={busy} onClick={() => remove(k.id, k.name)}>
            Remover
          </button>
        </div>
      ))}
      {keys && keys.keys.length === 0 && (
        <p className="notice">
          {keys.server_key
            ? "Nenhum provedor próprio ainda: seus projetos rodam na chave OpenAI do site até você conectar um."
            : "Nenhum provedor conectado ainda. Conecte um para criar projetos."}
        </p>
      )}

      <form className="divider" onSubmit={connect}>
        <h3>Conectar um provedor</h3>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="ac-provider">Provedor</label>
            <select id="ac-provider" value={provider} onChange={(e) => setProvider(e.target.value)}>
              {keys?.providers.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            {chosen && (
              <p className="subtle small">
                {chosen.needs_key
                  ? <>Crie uma chave em <a href={chosen.keys_url} target="_blank" rel="noreferrer">{new URL(chosen.keys_url).host}</a>.</>
                  : <>Roda nos modelos instalados no Ollama deste servidor; não precisa de chave. <a href={chosen.keys_url} target="_blank" rel="noreferrer">Modelos</a></>}
              </p>
            )}
          </div>
          {chosen?.needs_key !== false && (
            <div className="field">
              <label htmlFor="ac-key">Chave de API</label>
              <input id="ac-key" type="password" placeholder="Cole a chave" autoComplete="off" spellCheck={false}
                     required value={key} onChange={(e) => setKey(e.target.value)} />
            </div>
          )}
          <div className="field">
            <label htmlFor="ac-model">Modelo <span className="subtle small">(opcional)</span></label>
            <input id="ac-model" type="text" spellCheck={false} maxLength={120} value={model}
                   placeholder={chosen ? `Padrão: ${chosen.models.join(" e ")}` : ""}
                   onChange={(e) => setModel(e.target.value)} />
            <p className="subtle small">
              Deixe vazio para usar os padrões. Um modelo escolhido por você precisa ler imagens
              {chosen?.id === "ollama" ? " e estar instalado no servidor" : ""}.
            </p>
          </div>
          <div className="field">
            <label htmlFor="ac-keyname">Nome <span className="subtle small">(opcional)</span></label>
            <input id="ac-keyname" type="text" placeholder="ex.: Trabalho" maxLength={60} value={name}
                   onChange={(e) => setName(e.target.value)} />
          </div>
        </div>
        <p className="subtle small">
          O Canine verifica {chosen?.needs_key === false ? "a conexão" : "a chave"} antes. As chaves ficam criptografadas e
          nunca são exibidas de novo: só os primeiros e últimos caracteres. Com Claude, Gemini ou Ollama, a narração é
          transcrita pelo Whisper neste servidor.
        </p>
        {message}
        <div className="actions"><button className="btn btn-dark" disabled={busy || !keys}>{busy ? "Verificando…" : "Conectar"}</button></div>
      </form>
    </section>
  );
}

const KIND_LABELS = { grant: "Créditos adicionados", purchase: "Comprados", charge: "Projeto", refund: "Devolvidos", reversal: "Compra estornada" };

function CreditsSection() {
  const [credits, setCredits] = useState<Credits | null>(null);
  const [error, setError] = useState<string | null>(null);
  const site = useSite();
  const { hash } = useLocation();

  useEffect(() => {
    api.credits().then(setCredits, (e) => setError(e.message));
  }, []);

  useEffect(() => {
    // Linked from the new-project page as /account#credits.
    if (hash === "#credits" && credits) document.getElementById("credits")?.scrollIntoView();
  }, [hash, credits]);

  return (
    <section className="card" id="credits" aria-labelledby="sec-credits">
      <div className="card-head">
        <h2 id="sec-credits">Créditos</h2>
        <p>
          Os projetos são pagos com créditos
          {site ? `: ${site.credits.per_minute} por minuto iniciado de vídeo` : ""}. Se um projeto falhar, tentar de novo
          é grátis.
        </p>
      </div>
      <div><Link to="/credits" className="btn btn-outline">Comprar créditos</Link></div>
      {error && <p className="error" role="alert">{error}</p>}
      {credits && (
        <>
          <p className="balance"><strong>{credits.balance}</strong> crédito{credits.balance === 1 ? "" : "s"} restante{credits.balance === 1 ? "" : "s"}</p>
          {credits.entries.length > 0 && (
            <table className="ledger">
              <caption className="sr-only">Histórico de créditos, mais recentes primeiro</caption>
              <thead><tr><th scope="col">Data</th><th scope="col">O quê</th><th scope="col">Créditos</th></tr></thead>
              <tbody>
                {credits.entries.map((e, i) => (
                  <tr key={i}>
                    <td className="subtle">{dateTime(e.created_at)}</td>
                    <td>
                      <span className="subtle">{KIND_LABELS[e.kind]}</span>{e.note && " · "}
                      {e.run_id && e.kind === "charge" ? <Link to={`/runs/${e.run_id}`}>{e.note}</Link> : e.note}
                    </td>
                    <td className={e.amount > 0 ? "plus-amount" : "minus-amount"}>
                      {e.amount > 0 ? `+${e.amount}` : `−${-e.amount}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}

function DataSection() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [email, setEmail] = useState("");
  const { busy, run, message } = useStatus();
  const site = useSite();

  function remove(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api.deleteAccount(email);
      setUser(null);
      navigate("/", { replace: true });
      return "Conta apagada.";
    });
  }

  return (
    <section className="card" aria-labelledby="sec-data">
      <h2 id="sec-data">Seus dados guardados</h2>
      <p className="muted">
        Baixe o que o Canine guarda sobre você (conta, projetos, templates, {site?.billing === "keys" ? "chaves de API" : "créditos"}), ou apague a sua
        conta com tudo o que há nela. Veja o <Link to="/privacy">aviso de privacidade</Link>.
      </p>
      <div className="actions" style={{ justifyContent: "flex-start" }}>
        <a className="btn btn-outline" href={api.exportUrl} download>Baixar meus dados</a>
        {!confirming && (
          <button type="button" className="btn btn-danger-text" onClick={() => setConfirming(true)}>Apagar minha conta</button>
        )}
      </div>
      {confirming && (
        <form className="danger-zone" onSubmit={remove}>
          <p>
            <strong>Isto apaga a sua conta, todos os projetos (gravações, documentos, capturas), seus templates e
            {site?.billing === "keys" ? " chaves de API." : " créditos, inclusive os comprados."}</strong> Não dá para desfazer. Baixe antes os documentos que quiser guardar.
          </p>
          <div className="field">
            <label htmlFor="ac-delete-email">Digite o seu e-mail ({user?.email}) para confirmar</label>
            <input id="ac-delete-email" type="email" autoComplete="off" required value={email}
                   onChange={(e) => setEmail(e.target.value)} />
          </div>
          {message}
          <div className="actions">
            <button type="button" className="btn btn-outline" onClick={() => setConfirming(false)}>Cancelar</button>
            <button className="btn btn-danger" disabled={busy}>{busy ? "Apagando…" : "Apagar minha conta"}</button>
          </div>
        </form>
      )}
    </section>
  );
}
