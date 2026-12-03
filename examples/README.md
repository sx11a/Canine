# Exemplo: aprovação de notas fiscais

`invoice-approval.mp4` é uma gravação muda de 77 segundos de um portal financeiro inventado (`sample_app/index.html`).
Todas as empresas, pessoas, notas e valores nela são fictícios.

**O que acontece no vídeo:** um analista de contas a pagar entra no sistema, filtra as notas aguardando aprovação, abre
cada uma ao lado do pedido de compra, aprova as que batem, marca a INV-20437 (US$ 110,50 acima do pedido) para revisão e
exporta a lista de aprovadas em CSV.

**O que esperar do Canine:** um documento com os passos, as capturas de tela, um fluxograma com a decisão
aprovar/marcar, entradas, saídas e exceções. `invoice-approval-PDD.docx` é um exemplo dessa saída.

Como o vídeo não tem narração, o primeiro rascunho não sabe *por que* o analista abre o pedido de compra. Adicione uma
anotação na revisão ("depois de abrir a nota, compare o total com o pedido de compra") e peça uma refação: a comparação
e a regra por trás da decisão aparecem na versão seguinte. Narrar enquanto grava evita essa volta.

```bash
.venv/bin/python main.py examples/invoice-approval.mp4
```

`make_sample.py` recria o vídeo a partir de `sample_app/` usando Chrome headless e ffmpeg.
