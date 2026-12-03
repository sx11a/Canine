<p align="center">
  <img src="docs/assets/canine.jpg" alt="Um lobo preto com um sorriso largo e cheio de dentes sobre fundo azul vivo" width="300" />
</p>

<h1 align="center">Canine</h1>

<p align="center">
  Gera Documentos de Desenho de Processo (PDD) em Word a partir de gravações de tela.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-0302ff?style=flat-square" alt="MIT" />
  <img src="https://img.shields.io/badge/python-3.12-111111?style=flat-square" alt="Python 3.12" />
  <img src="https://img.shields.io/badge/web-FastAPI_+_React-111111?style=flat-square" alt="FastAPI e React" />
  <img src="https://img.shields.io/badge/deploy-Docker-111111?style=flat-square" alt="Docker" />
</p>

---

### O problema

Projetos de automação travam na documentação. Antes de alguém construir um robô, um analista precisa sentar com quem
conhece o processo, gravar a tela e depois passar uma tarde voltando o vídeo para anotar cada clique, colar capturas e
desenhar o fluxo.

### O que o Canine faz

Você entrega a gravação. Ele devolve um **Documento de Desenho de Processo (PDD)** em Word, já estruturado:

```
 gravação de tela ──▶  Canine  ──▶  PDD_final.docx
  (narrada ou não)                   ├─ visão geral: sistemas, entradas, saídas, pontos de decisão
                                     ├─ fluxograma
                                     ├─ passo a passo, cada passo com a sua captura de tela
                                     ├─ regras de negócio, requisitos, exceções
                                     ├─ viabilidade da automação e ROI
                                     └─ destaques em amarelo onde o vídeo não tinha a resposta
```

Depois uma pessoa revisa. Anotações como *"os passos 4 e 5 são uma ação só"* ou *"falta algo depois do passo 9"*
mandam o Canine de volta à gravação para corrigir só esses passos. Toda versão fica guardada.

### Para quem é

- **Analistas de processos e de RPA** que escrevem PDDs e querem um primeiro rascunho em minutos, não em horas.
- **Times de operações** documentando como o trabalho é feito de verdade, no template da própria empresa.
- **Desenvolvedores e agentes de IA** que constroem a automação: cada projeto também exporta uma especificação em
  Markdown com as capturas.

---

## Como rodar

Há duas formas de usar o Canine: um **app web**, aberto no navegador, ou a **linha de comando**, que transforma um
vídeo em um documento.

### App web (Docker)

```bash
git clone https://github.com/sx11a/Canine.git && cd Canine
echo "PDD_LOCAL_LOGIN=true" > .env
docker build -t canine .
docker run --rm -p 127.0.0.1:8000:8000 --env-file .env -v canine-data:/data canine
```

O servidor imprime um link de acesso de uso único. Abra-o, vá em **Conta**, conecte um provedor de IA e crie o seu
primeiro projeto. Para uma instalação compartilhada com login Google e HTTPS, siga o [`deploy/DEPLOY.md`](deploy/DEPLOY.md).

### Linha de comando

Precisa de Python 3.12, `ffmpeg`, `graphviz` e uma chave OpenAI no `.env`.

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python main.py examples/invoice-approval.mp4
.venv/bin/python main.py meu-video.mp4 --language en --template nosso-template.docx
.venv/bin/python main.py --help
```

O resultado fica em `runs/<vídeo>-<hora>/output/PDD_final.docx`. O documento sai em português por padrão.

---

## Bom saber

| | |
|---|---|
| **Provedores de IA** | OpenAI, Anthropic Claude, Google Gemini ou um Ollama próprio. Cada pessoa conecta a própria chave, ou o servidor roda numa chave compartilhada com créditos. |
| **Templates** | Envie o `.docx` da sua empresa uma vez. O Canine descobre o que é fixo, o que é exemplo e o que deve ser escrito, e mostra o plano para você corrigir. |
| **Idiomas** | Português do Brasil e inglês prontos para uso; outros idiomas são traduzidos no primeiro uso. |
| **Custo** | Cerca de US$ 0,10 por minuto de vídeo com os modelos padrão da OpenAI. Grátis com um modelo local no Ollama. |
| **Seus dados** | Os vídeos ficam no seu servidor e vão só para o provedor de IA escolhido. São apagados depois de 30 dias por padrão; os documentos ficam. Cada pessoa pode exportar ou apagar tudo sobre si. |
| **Narração** | Opcional, mas valiosa: a tela mostra *o que* acontece, a sua voz explica *por quê*, e isso vira as regras de negócio. |

## Segurança

O Canine lida com telas internas e às vezes com dados pessoais, então já vem endurecido:

- as sessões são ligadas a uma chave aleatória por conta e terminam no servidor quando você sai;
- só arquivos de vídeo de verdade são aceitos, e os decodificadores de vídeo não acessam a rede nem outros arquivos;
- limites de envio por pessoa, checagem de tamanho dos templates Word enviados, descrição da API desligada em produção;
- chaves de IA criptografadas em repouso; webhooks de pagamento autenticados, com valor conferido e estorno em reembolsos;
- dependências mantidas em versões corrigidas.

Informe vulnerabilidades em privado pelos security advisories do GitHub, não em uma issue pública.

## Para ir mais fundo

- [`docs/reference.md`](docs/reference.md): todas as opções e configurações, a pasta de execução, as etapas, o app web.
- [`deploy/DEPLOY.md`](deploy/DEPLOY.md): como rodar para um time.
- [`deploy/env.example`](deploy/env.example): todas as variáveis de configuração, comentadas.
- [`examples/`](examples/): uma gravação de exemplo de um portal financeiro inventado.

Os testes rodam offline com modelos falsos: `OPENAI_API_KEY=unused .venv/bin/python -m pytest tests`.

## Licença

MIT. Veja [LICENSE](LICENSE).
