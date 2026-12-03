# Implantando o Canine

O Canine roda em dois containers: o app (`Dockerfile`) e o Caddy como porta de entrada HTTPS (`compose.yaml`,
`deploy/Caddyfile`). Qualquer host Linux com Docker serve: uma VM na sua nuvem, um servidor on-premises ou uma VPS
pequena.

**Você vai precisar de:** um host com 2 GB de RAM ou mais e algumas dezenas de GB de disco, um nome DNS apontando para
ele, as portas 80 e 443 abertas para quem vai acessar, e uma chave de provedor de IA (ou um servidor Ollama).

---

## Passo 1 — Preparar o host

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
sudo usermod -aG docker $USER     # depois saia e entre de novo
```

Em hosts com pouca memória, adicione swap antes do primeiro build:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Crie um **registro DNS A** para o endereço que as pessoas vão usar (por exemplo `canine.example.com`) apontando para o
host. O Caddy precisa da porta 80 acessível para obter o certificado.

## Passo 2 — Configurar

```bash
git clone https://github.com/sx11a/Canine.git && cd Canine
cp deploy/env.example .env && chmod 600 .env
```

Edite o `.env`. O mínimo:

| Variável | Valor |
|---|---|
| `PDD_DOMAIN` | O nome DNS do passo 1 |
| `PDD_GOOGLE_CLIENT_ID` / `PDD_GOOGLE_CLIENT_SECRET` | Um cliente OAuth do Google do tipo *Aplicativo da Web* com a URI de redirecionamento `https://<PDD_DOMAIN>/api/auth/google/callback` |
| `PDD_ALLOW_SIGNUP` | `false`, e adicione as pessoas com `create_user` (abaixo) — ou deixe aberto e defina `PDD_SIGNUP_DOMAINS` com o domínio da empresa |
| `PDD_OPERATOR_NAME` / `PDD_CONTACT_EMAIL` | Quem responde pelos dados, exibido em `/privacy` |
| `PDD_BILLING` | `keys` (cada pessoa traz uma chave) ou `credits` (tudo roda na `OPENAI_API_KEY`) |

Todas as outras opções estão comentadas em `deploy/env.example`.

## Passo 3 — Subir

```bash
docker compose up -d --build
docker compose logs -f caddy      # espere o certificado, depois Ctrl+C
docker compose exec app python -m web.create_user voce@example.com
```

Abra `https://<PDD_DOMAIN>` e entre com essa conta Google.

## Passo 4 — Operar

**Backup** do volume Docker `canine-data`: ele guarda o banco, as gravações, os documentos e a chave secreta. Perder
a chave secreta desconecta todo mundo e torna ilegíveis as chaves de IA guardadas. Snapshots de disco do host
funcionam bem.

**Alertas.** Defina `PDD_SMTP_HOST`, `PDD_SMTP_PORT`, `PDD_SMTP_USER`, `PDD_SMTP_PASSWORD`, `PDD_MAIL_FROM` e
`PDD_ALERT_EMAIL` para receber e-mails sobre projetos com falha e erros do servidor. Sem SMTP eles só aparecem em
`docker compose logs app`.

**Health check.** Aponte o seu monitoramento para `https://<PDD_DOMAIN>/api/health`: 200 quando está saudável, 503
quando um worker morreu.

**Pagamentos (opcional, só no modo `credits`).** Crie uma chave de API do Asaas e um token aleatório para o webhook
(`openssl rand -hex 32`), defina `PDD_ASAAS_API_KEY` (entre aspas simples), `PDD_ASAAS_WEBHOOK_TOKEN` e
`PDD_ASAAS_SANDBOX`, e cadastre `https://<PDD_DOMAIN>/api/payments/webhook` no Asaas com o mesmo token e os eventos de
checkout e pagamento (incluindo estornos e chargebacks). Teste primeiro no sandbox.

| Tarefa | Comando |
|---|---|
| Atualizar | `git pull && docker compose up -d --build` |
| Acompanhar os logs | `docker compose logs -f app` |
| Adicionar uma pessoa | `docker compose exec app python -m web.create_user pessoa@example.com` |
| Ajustar créditos | `docker compose exec app python -m web.grant_credits pessoa@example.com 30 "observação"` |
| Reiniciar | `docker compose restart` |

## Dimensionamento

- Uma gravação de 40 minutos ocupa cerca de 550 MB enquanto é mantida; depois de `PDD_RETENTION_DAYS` só sobram o
  documento e as capturas dele (alguns MB).
- `PDD_WORKERS` (2) projetos são processados ao mesmo tempo. Cada um mantém capturas na memória, então aumente só com
  mais RAM.
- Com os modelos padrão da OpenAI um projeto custa cerca de US$ 0,10 por minuto de vídeo. Dê à chave do servidor um
  projeto próprio com limite mensal de gastos.
