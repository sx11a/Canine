import argparse
from dotenv import load_dotenv
import banner
from pipeline import run_pdd_pipeline, new_run_dir, print_report

load_dotenv()
banner.mostrar()

# Os textos fixos do argparse ("usage:", "options"...) também em português.
_PT = {"usage: ": "uso: ", "positional arguments": "argumentos", "options": "opções",
       "show this help message and exit": "mostra esta ajuda e sai",
       "the following arguments are required: %s": "faltam os argumentos: %s", "%(prog)s: error: %(message)s\n":
       "%(prog)s: erro: %(message)s\n"}
argparse._ = lambda text: _PT.get(text, text)

parser = argparse.ArgumentParser(description="Gera um Documento de Desenho de Processo (PDD) a partir de uma gravação de tela.")
parser.add_argument("video", help="caminho da gravação de tela")
parser.add_argument("--runs-dir", default="runs", help="onde a pasta de cada execução é criada (padrão: runs/)")
parser.add_argument("--window", type=int, default=30, help="observações por chamada de estruturação (padrão: 30)")
parser.add_argument("--sample-every", type=float, default=0.5, help="segundos entre as capturas comparadas (padrão: 0.5)")
parser.add_argument("--change-threshold", type=float, default=0.001,
                    help="fração de pixels alterados que conta como um novo estado de tela (padrão: 0.001)")
parser.add_argument("--caption-width", type=int, default=1366,
                    help="largura para a qual as capturas são reduzidas antes da descrição; menor é mais barato, mas "
                         "textos pequenos (nomes de arquivo, cabeçalhos) são mal lidos (padrão: 1366, o máximo útil)")
parser.add_argument("--from-run", metavar="PASTA",
                    help="reaproveita capturas, descrições e transcrição de uma execução anterior do mesmo vídeo "
                         "(só a estruturação e o documento são refeitos)")
parser.add_argument("--template", metavar="DOCX",
                    help="um template de PDD da empresa para receber o documento no lugar do template do Canine "
                         "(exemplos e instruções são removidos, as seções preenchidas); uma execução retomada usa o "
                         "template com que começou")
parser.add_argument("--standard-layout", action="store_true",
                    help="sem --template, gera o documento no layout padrão antigo em vez do template do Canine")
parser.add_argument("--language", default="pt-BR",
                    help="idioma do template do Canine: pt-BR, en, es, fr, de... ou o nome de qualquer idioma "
                         "(padrão: pt-BR); idiomas além de português e inglês são traduzidos pelo modelo na primeira "
                         "vez. Um template da empresa é escrito no próprio idioma")
parser.add_argument("--resume", metavar="PASTA",
                    help="continua uma execução interrompida na própria pasta; etapas já feitas não são refeitas")
args = parser.parse_args()
if args.resume and args.from_run:
    parser.error("use --resume ou --from-run, não os dois")

run_dir = args.resume or new_run_dir(args.video, args.runs_dir)
output, report = run_pdd_pipeline(
    args.video,
    run_dir,
    max_frames_per_window=args.window,
    frame_options={"sample_every": args.sample_every, "change_threshold": args.change_threshold},
    caption_width=args.caption_width,
    from_run=args.from_run,
    template_path=args.template,
    standard_layout=args.standard_layout,
    language=args.language,
)
print_report(report)
print(f"Documento gerado: {output}")
print(f"Pasta da execução (capturas, descrições, relatório): {run_dir}")
