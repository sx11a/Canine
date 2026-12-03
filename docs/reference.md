# Manual do Canine

Os detalhes por trás do README: opções da linha de comando, o que uma execução deixa no disco, como os templates são
tratados, o que cada etapa faz e como o app web é configurado.

---

## 1. Linha de comando

Instale `ffmpeg` e `graphviz` (este só desenha o fluxograma), crie um virtualenv com Python 3.12, instale o
`requirements.txt` e coloque `OPENAI_API_KEY` no `.env`. Então:

```bash
.venv/bin/python main.py video.mp4                          # template embutido, em português
.venv/bin/python main.py video.mp4 --language en            # qualquer código ou nome de idioma ("es", "Tagalo")
.venv/bin/python main.py video.mp4 --template nosso.docx    # um template da empresa, escrito no próprio idioma
.venv/bin/python main.py video.mp4 --resume runs/<pasta>    # continua uma execução que parou
.venv/bin/python main.py video.mp4 --from-run runs/<pasta>  # reaproveita capturas, descrições e transcrição; refaz o resto
```

| Opção | Padrão | Efeito |
|---|---|---|
| `--sample-every` | `0.5` | Segundos entre as capturas comparadas |
| `--change-threshold` | `0.001` | Fração de pixels que precisa mudar para contar como nova tela. Diminua se telas forem perdidas, aumente se houver quase-duplicatas |
| `--caption-width` | `1366` | Largura para a qual as capturas são reduzidas antes de o modelo de visão lê-las |
| `--window` | `30` | Observações por chamada de refinamento |
| `--standard-layout` | desligado | Usa o layout fixo antigo (`render.py`) em vez de um template |

Os modelos vêm do ambiente: `PDD_MODEL` lê as capturas (padrão `gpt-4.1-mini`; é onde vai a maior parte do custo) e
`PDD_STRUCTURE_MODEL` escreve (padrão `gpt-4.1`, temperatura 0). Os preços do relatório de custo ficam em `costs.py`;
modelos que faltam lá são sinalizados no relatório.

### O que uma execução deixa

```
runs/<vídeo>-<data-hora>/
├── frames/ F001.jpg …        capturas mantidas          ├── process_model.json   fonte do documento
├── frames.json               ids e tempos               ├── name_checks.json     nomes relidos em tamanho real
├── audio/ chunk_000.mp3 …    narração em pedaços        ├── assessment.json      viabilidade da automação
├── captions.json             o que cada captura mostra  ├── roi.json             dados de ROI opcionais
├── transcript.json           narração com tempos        ├── template*.{docx,json} template, plano e preenchimento
└── report.json               contagens, checagens, custo └── output/PDD_final.docx
```

Cada etapa grava o seu arquivo e é pulada quando ele já existe. Apague um arquivo para forçar aquela etapa (e as
seguintes) a rodar de novo; `process_model.json` mais `name_checks.json` refaz a estruturação.

---

## 2. Templates

**Template embutido.** Português do Brasil (`templates/canine.docx`) e inglês (`templates/canine.en.docx`) são
mantidos à mão. Qualquer outro idioma é gerado uma vez pelo modelo a partir do arquivo em inglês (`canine_template.py`,
uma chamada) e guardado em `templates/translated/` (ou `data/canine_templates/` no servidor). Os dois arquivos feitos
à mão compartilham um plano conferido manualmente, `templates/canine*.analysis.json`; atualize-o sempre que o `.docx`
mudar (`describe_template` em `template.py` lista os índices dos blocos).

**Templates da empresa** passam por três passos em `template.py` / `render_template.py`:

1. **Plano.** O modelo lê o template bloco a bloco e classifica cada um: *manter* (texto fixo), *remover* (instruções
   ao autor, sobras de um processo anterior), *escrever* (texto deste processo), *linhas de tabela*, *respostas de
   tabela* ou *diagrama*. Ele também encontra marcadores como `<Nome do processo>`, o formato do passo de exemplo e o
   idioma do documento. `python template.py nosso.docx` imprime o plano.
2. **Preenchimento.** Com os passos prontos, uma chamada escreve todos os blocos marcados para escrita, no idioma do
   template e no estilo do passo de exemplo.
3. **Renderização.** O arquivo original é editado no lugar, então capa, logos, estilos, cabeçalhos e numeração
   sobrevivem. Blocos de exemplo saem, tabelas mantêm o cabeçalho e a formatação da primeira linha, o fluxograma vai
   onde o template tinha um, e o sumário é atualizado quando o Word abre o arquivo.

Fatos que a gravação não traz nunca são inventados. Eles são escritos com a marca de "a completar" do próprio template
(ou o marcador é mantido) e destacados em amarelo; o `report.json` os conta como `missing_marks`. No site, o plano pode
ser corrigido bloco a bloco antes de o template ser usado.

---

## 3. Etapas

`pipeline.py` é um grafo LangGraph. Todas as etapas compartilham um estado cujo núcleo é o **modelo do processo**
(`ProcessModel` em `schemas.py`): passos, entradas, nomes-chave, regras, requisitos e exceções.

| # | Etapa | Módulo | O que acontece |
|---|---|---|---|
| 1 | Capturas | `create_video.py` | Guarda uma captura quando a tela muda e se estabiliza, mais o último estado antes de uma mudança (um formulário preenchido antes de *Salvar*). Cada uma ganha um id (`F001`…). |
| 2 | Descrições | `create_video.py` | Um modelo de visão descreve cada captura: tela, ação, texto visível. Várias rodam em paralelo (`PDD_CAPTION_CONCURRENCY`, padrão 6) e são salvas uma a uma. |
| 3 | Narração | `transcribe.py` | O áudio é cortado em pedaços MP3 de 10 minutos e transcrito; os tempos são mapeados de volta ao vídeo. Vídeos mudos pulam esta etapa. |
| 4 | Estrutura | `structure.py` | *Esboço*: uma chamada vê todas as capturas (de forma compacta) e toda a narração e fixa a lista ordenada de passos, entradas, regras, exceções e grafias corretas. *Refinamento*: os passos são processados em janelas para afinar cada instrução e escolher sua captura, sem acrescentar nem reordenar passos. |
| 5 | Checagem de nomes | `verify_names.py` | Nomes que diferem por um ou dois caracteres são conferidos em recortes de resolução total para decidir qual grafia é a real. |
| 6 | Viabilidade | `assess.py` | Se o processo serve para automação, o que ajuda e o que atrapalha, tempo por execução sem as pausas da narração, frequência só quando a narração diz. |
| 7 | Preenchimento e renderização | `template.py`, `render_template.py` | As seções são escritas, o fluxograma é desenhado (decisões como losangos, processos longos em colunas) e o `.docx` é gerado. |

Código, não o modelo, cuida de numeração, tempos, mapeamento de ids para arquivos e troca de nomes mal lidos. As saídas
do modelo têm tamanho máximo, então uma gravação longa não faz uma lista crescer até a resposta ser cortada.

### Lendo o `report.json`

- `frames_kept` → `frames_referenced` → `images_inserted`: capturas que sobrevivem a cada etapa.
- `frames_not_used`: capturas para as quais nenhum passo aponta; vale olhar se algo parecer faltar.
- `steps_without_image`, `steps_not_refined`, `invalid_frame_refs`: passos sem captura, passos que ficaram com o texto
  do esboço, ids de captura que o modelo inventou.
- `steps_framed_by_narration`: passos cujas capturas foram escolhidas pelo momento em que são mencionados.
- `names_fixed`, `names_verified`, `names_fixed_by_vision`: correções de grafia e como foram decididas.
- `recorded_seconds`: inclui as pausas da narração, então superestima quanto a tarefa realmente leva.

---

## 4. App web

O FastAPI (`web/`) serve a API e o app React compilado (`web/frontend/`). Compile o front-end uma vez com Node 22
(`npm ci && npm run build`) e inicie `uvicorn web.app:create_app --factory`. Para recarregar ao vivo, acrescente
`--reload` e rode `npm run dev` em `web/frontend` (o Vite repassa `/api` para a porta 8000).

### Processamento e armazenamento
- Os envios entram numa fila no banco e são processados por `PDD_WORKERS` threads (padrão 2), no máximo
  `PDD_RUNS_PER_USER` (padrão 1) por pessoa ao mesmo tempo. Execuções interrompidas retomam após um reinício; as que
  falharam podem ser tentadas de novo pela página delas.
- Cada pessoa pode ter `PDD_QUEUED_PER_USER` (5) projetos aguardando ou em andamento e enviar `PDD_UPLOADS_PER_DAY`
  (30) gravações por dia. Arquivos têm limite de `PDD_MAX_UPLOAD_MB` (2048) e precisam ser um contêiner de vídeo real.
- Tudo fica em `PDD_DATA_DIR` (`data/`): o banco SQLite (ou `PDD_DATABASE_URL`), uma pasta por execução e por template,
  e `secret_key` se `PDD_SECRET_KEY` não estiver definida.
- `PDD_RETENTION_DAYS` (30) depois de um projeto terminar, o vídeo, o áudio e as capturas não usadas são apagados; o
  documento, suas capturas e o modelo do processo ficam. `0` desliga isso.

### Login e sessões
- Google OpenID Connect (`web/google.py`). Crie um cliente OAuth do tipo *Aplicativo da Web* com a URI de
  redirecionamento `<site>/api/auth/google/callback` e defina `PDD_GOOGLE_CLIENT_ID`, `PDD_GOOGLE_CLIENT_SECRET` e, num
  servidor, `PDD_PUBLIC_URL`. Só o id, o e-mail e o nome do Google são guardados.
- `PDD_SIGNUP_DOMAINS=example.com` restringe as contas a um domínio; `PDD_ALLOW_SIGNUP=false` fecha o cadastro, e
  `python -m web.create_user pessoa@example.com` adiciona pessoas à mão.
- `PDD_LOCAL_LOGIN=true` imprime um link de acesso de uso único ao iniciar, para uso local por uma pessoa só. Nunca num
  servidor compartilhado.
- O cookie de sessão é httpOnly e SameSite=Lax, dura `PDD_SESSION_DAYS` (7) e carrega uma chave aleatória por conta:
  sair ou apagar a conta invalida todas as cópias dele.

### Pagando pela IA (`PDD_BILLING`)
- **`keys`** (padrão): cada pessoa conecta OpenAI, Anthropic, Gemini ou o Ollama do servidor (`PDD_OLLAMA_URL`) na
  página Conta, podendo indicar um modelo. As chaves são validadas, criptografadas com uma chave derivada do segredo do
  servidor e exibidas só como `sk-…WXYZ`. Sem chave OpenAI, a narração é transcrita localmente com faster-whisper
  (`PDD_WHISPER_MODEL`). `PDD_ALLOW_SERVER_KEY=true` deixa quem não tem chave usar a `OPENAI_API_KEY`.
- **`credits`**: tudo roda na `OPENAI_API_KEY`. Um projeto custa `PDD_CREDITS_PER_MINUTE` por minuto iniciado (+1 na
  primeira vez que um idioma é traduzido), cobrado no envio. Os créditos só voltam se um projeto for apagado antes do
  processamento ou parar em `PDD_MAX_COST_PER_CREDIT_USD`. Contas novas ganham `PDD_SIGNUP_CREDITS`, uma vez por pessoa;
  `python -m web.grant_credits pessoa@example.com 30 "observação"` ajusta saldos.
- **Compra de créditos** (Asaas, Pix ou cartão): defina `PDD_ASAAS_API_KEY`, `PDD_ASAAS_WEBHOOK_TOKEN` e
  `PDD_ASAAS_SANDBOX`. Os créditos só entram pelo webhook autenticado, depois de conferir o valor pago, e saem em
  estornos e chargebacks.

### Outros recursos
- **ROI**: templates de ROI guardam as premissas de uma empresa (custo por hora, custo de construção e operação,
  período, moeda, indicadores). Um projeto ganha uma cópia própria editável; salvar refaz o documento sem chamar modelo.
- **Especificação da automação** (`spec.py`): um zip com `automation.md` e as capturas, gerado dos resultados salvos,
  feito para um desenvolvedor ou um agente de IA. `python spec.py runs/<pasta>` gera pela linha de comando.
- **Privacidade**: `/privacy` identifica o operador (`PDD_OPERATOR_NAME`, `PDD_CONTACT_EMAIL`). As pessoas aceitam o
  aviso antes do primeiro envio e confirmam o consentimento a cada gravação; podem exportar ou apagar todos os seus
  dados. Aumente `PRIVACY_VERSION` em `web/auth.py` quando o aviso mudar.
- **Monitoramento**: falhas vão para `PDD_ALERT_EMAIL` (no máximo um por tipo a cada 15 minutos); `/api/health`
  responde 503 se uma thread de processamento morreu.
- **Descrição da API**: `/api/docs` só existe com `PDD_API_DOCS=true`.

A implantação está em [`deploy/DEPLOY.md`](../deploy/DEPLOY.md).

---

## 5. Testes

```bash
OPENAI_API_KEY=unused .venv/bin/python -m pytest tests
```

A suíte roda offline: ela monta uma gravação de tela sintética e usa modelos e transcrição falsos.
`tests/test_web.py` exercita a API de ponta a ponta e `tests/test_security.py` as proteções listadas no README.
`python -m tests.measure_frames create_video` informa quantos estados de tela conhecidos o extrator captura.
