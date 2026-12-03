import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../components";
import { useSite } from "../site";

const OUTPUT = [
  ["Visão geral", "Sistemas envolvidos, entradas, saídas e pontos de decisão."],
  ["Fluxograma", "O processo inteiro, com todas as ramificações."],
  ["Passo a passo", "Instruções numeradas, cada uma com a captura da tela correspondente."],
  ["Regras e exceções", "Regras de negócio, requisitos e exceções do processo."],
];

// How projects are paid for, by the site's billing mode.
const API_POINTS = {
  credits: [
    ["Sem configuração", "A IA já vem conectada; não é preciso chave de API."],
    ["Preço antecipado", "Os créditos são calculados pela duração do vídeo e exibidos antes do envio."],
    ["Nova tentativa sem custo", "Um projeto que falhar pode ser processado de novo, continuando de onde parou."],
  ],
  keys: [
    ["Provedores", "OpenAI, Claude, Gemini ou um servidor Ollama. O uso é cobrado pelo provedor."],
    ["Custo", "Um projeto típico custa centavos por minuto de gravação."],
    ["Chaves protegidas", "As chaves são validadas, guardadas criptografadas e nunca exibidas por inteiro."],
  ],
};
const API_TITLES = {
  credits: ["Créditos", "Contas novas começam com créditos. O custo de cada projeto aparece antes do envio."],
  keys: ["Provedor de IA", "O Canine usa o provedor de IA que você conectar, e o uso é cobrado por ele."],
};

export default function LandingPage() {
  const billing = useSite()?.billing ?? "keys";
  const api = useRef<HTMLElement>(null);
  const [apiInView, setApiInView] = useState(false);

  useEffect(() => {
    const el = api.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setApiInView(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setApiInView(true);
        observer.disconnect();
      }
    }, { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="landing">
      <div className="landing-top landing-header-wrap">
      <header className="landing-header">
        <Logo to="/" large />
        <nav aria-label="Principal" className="landing-nav">
          <Link to="/login">Entrar</Link>
          <Link to="/login" className="outline">Começar</Link>
        </nav>
      </header>

      <section id="top" className="hero">
        <div className="hero-copy">
          <h1>Documentação de processo a partir de gravações de tela</h1>
          <p>Envie uma gravação de tela e receba a documentação do processo: passos, capturas de tela, fluxograma e exceções, para revisão.</p>
          <div className="hero-actions">
            <Link to="/login" className="btn btn-dark btn-lg">Começar</Link>
            <a href="#output" className="btn btn-outline btn-lg">O que vem no documento</a>
          </div>
        </div>
        <div className="hero-art">
          <HeroAnimation />
        </div>
      </section>
      </div>

      <section id="output" className="band">
        <div className="band-inner">
          <h2 className="section-title" style={{ maxWidth: 640 }}>O que vem no documento</h2>
          <div className="flow">
            {OUTPUT.map(([title, text], i) => (
              <FlowItem key={title} index={i} title={title} text={text} last={i === OUTPUT.length - 1} />
            ))}
          </div>
        </div>
      </section>

      <section id="api" className="api" ref={api}>
        <div className="api-inner">
          <div className="api-intro">
            <h2 className="section-title">{API_TITLES[billing][0]}</h2>
            <p>{API_TITLES[billing][1]}</p>
          </div>
          <div className="api-list">
            {API_POINTS[billing].map(([title, text], i) => (
              <div key={title} className={`api-item rv rv${i + 1}${apiInView ? " on" : ""}`}>
                <span className="num">{String(i + 1).padStart(2, "0")}</span>
                <div><h3>{title}</h3><p>{text}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-wrap">
        <div className="cta">
          <img className="cta-mark" src="/logo.png" alt="" />
          <h2>Criar um projeto</h2>
          <p>Envie uma gravação de tela para gerar o primeiro rascunho do PDD.</p>
          <Link to="/login" className="btn btn-brand btn-lg">Começar</Link>
        </div>
      </section>

      <footer className="landing-footer">
        <span>© {new Date().getFullYear()} canine</span>
        <Link to="/privacy">Privacidade</Link>
      </footer>
    </div>
  );
}

function FlowItem({ index, title, text, last }: { index: number; title: string; text: string; last: boolean }) {
  return (
    <>
      <div className={`flow-card dc d${index + 1}`}>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
      {!last && (
        <div className={`flow-arrow a${index + 1}`} aria-hidden="true">
          <span className="track"><span className="dcl" /></span>
          <svg width="8" height="12" viewBox="0 0 8 12" style={{ marginLeft: -2 }}>
            <path d="M1 1l6 5-6 5" fill="none" stroke="var(--dash)" strokeWidth="1.5" />
          </svg>
        </div>
      )}
    </>
  );
}

/** Upload → reading → writing → ready, looping (static on reduced motion). */
function HeroAnimation() {
  return (
    <div className="hero-card" aria-hidden="true">
      <div className="hero-stage">
        <div className="st s1">
          <div className="upload-circle">
            <svg className="pd-bob" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 16v3h14v-3" />
            </svg>
          </div>
          <div className="caption">Envie a gravação</div>
        </div>
        <div className="st s2">
          <div className="video">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="#F5F3EF"><path d="M8 5.5v13l11-6.5z" /></svg>
          </div>
          <div className="video-bar"><div className="pd-fill" /></div>
          <div className="caption">Lendo cada tela</div>
        </div>
        <div className="st s3">
          <div className="paper">
            <div className="title">Documento de processo</div>
            <div className="mini-flow">
              <span className="box" /><span className="link" /><span className="diamond" />
              <span className="link" /><span className="box" />
            </div>
            {[100, 82, 92, 64, 88].map((w) => <div key={w} className="pd-line" style={{ width: `${w}%` }} />)}
          </div>
          <div className="caption">Escrevendo o documento</div>
        </div>
        <div className="st s4">
          <div className="pd-pop">
            <img src="/logo.png" alt="" width="112" height="112" style={{ borderRadius: "50%", display: "block" }} />
            <span className="check">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#FFFFFF" strokeWidth="2.4"
                   strokeLinecap="round" strokeLinejoin="round"><path d="m3.5 8.5 3 3 6-7" /></svg>
            </span>
          </div>
          <div className="caption">Pronto para revisar</div>
        </div>
      </div>
    </div>
  );
}
