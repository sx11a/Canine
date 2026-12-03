import type { RunStatus } from "./api";

export const STATUS_LABELS: Record<RunStatus, string> = {
  queued: "Na fila",
  running: "Processando",
  done: "Pronto",
  failed: "Falhou",
};

// The pipeline's stages (pipeline.STAGES and TEMPLATE_STAGES), as the user sees them.
export const STAGE_LABELS: Record<string, string> = {
  analyze_template: "Ler o template da empresa",
  translate_template: "Traduzir o template do Canine",
  extract_frames: "Encontrar mudanças de tela",
  caption: "Descrever cada captura de tela",
  transcribe: "Transcrever a narração",
  structure: "Montar os passos do processo",
  verify_names: "Conferir nomes de arquivos e telas",
  assess: "Avaliar se vale a pena automatizar",
  fill_template: "Escrever as seções do template",
  render: "Gerar o documento",
};

// What the template analysis decided for a part of the template.
export const TEMPLATE_ACTIONS: Record<string, { label: string; tone: "keep" | "remove" | "fill" }> = {
  keep: { label: "Mantido", tone: "keep" },
  remove: { label: "Removido", tone: "remove" },
  write: { label: "Escrito para cada processo", tone: "fill" },
  table_rows: { label: "Linhas preenchidas", tone: "fill" },
  table_answers: { label: "Respostas preenchidas", tone: "fill" },
  diagram: { label: "Diagrama do processo", tone: "fill" },
  steps: { label: "Passos com capturas de tela", tone: "fill" },
};

export function duration(seconds: number | null | undefined): string {
  if (seconds == null) return "–";
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}

export function dateTime(iso: string): string {
  // The API sends UTC; SQLite drops the zone, so mark it as UTC before converting to local time.
  const date = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`);
  return date.toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" });
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const reais = (cents: number) => BRL.format(cents / 100);

export function bytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export const INPUT_KINDS = { structured: "Estruturado", semi_structured: "Semiestruturado", unstructured: "Não estruturado" };

export const REQUIREMENT_LABELS: Record<string, string> = {
  frequency: "Frequência",
  volume: "Volume",
  business_rule: "Regra de negócio",
  reference_data: "Dados de referência",
  access: "Acesso",
  other: "Outro",
};
