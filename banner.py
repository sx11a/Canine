"""A abertura da linha de comando: CANINE em letra gótica, em azul elétrico quando o terminal tem cor."""
import shutil
import sys

ARTE = "\n".join([
    '      ...               ..                   ...     ...         .....     .       ...     ...           ..      .',
    '   xH88"`~ .x8X      :**888H: `: .xH""    .=*8888n.."%888:     .d88888Neu. \'L   .=*8888n.."%888:      x88f` `..x88. .>',
    ' :8888   .f"8888Hf  X   `8888k XX888     X    ?8888f \'8888     F""""*8888888F  X    ?8888f \'8888    :8888   xf`*8888%',
    ':8888>  X8L  ^""`  \'8hx  48888 ?8888     88x. \'8888X  8888>   *      `"*88*"   88x. \'8888X  8888>  :8888f .888  `"`',
    'X8888  X888h       \'8888 \'8888 `8888    \'8888k 8888X  \'"*8h.   -....    ue=:. \'8888k 8888X  \'"*8h. 88888\' X8888. >"8x',
    '88888  !88888.      %888>\'8888  8888     "8888 X888X .xH8             :88N  `  "8888 X888X .xH8    88888  ?88888< 888>',
    '88888   %88888        "8 \'888"  8888       `8" X888!:888X             9888L      `8" X888!:888X    88888   "88888 "8%',
    '88888 \'> `8888>      .-` X*"    8888      =~`  X888 X888X      uzu.   `8888L    =~`  X888 X888X    88888 \'  `8888>',
    '`8888L %  ?888   !     .xhx.    8888       :h. X8*` !888X    ,""888i   ?8888     :h. X8*` !888X    `8888> %  X88!',
    ' `8888  `-*""   /    .H88888h.~`8888.>    X888xX"   \'8888..: 4  9888L   %888>   X888xX"   \'8888..:  `888X  `~""`   :',
    '   "888.      :"    .~  `%88!` \'888*~   :~`888f     \'*888*"  \'  \'8888   \'88%  :~`888f     \'*888*"     "88k.      .~',
    '     `""***~"`            `"     ""         ""        `"`         "*8Nu.z*"       ""        `"`         `""*==~~`',
])

COMPACTA = "\n  ⸸  𝕮 𝕬 𝕹 𝕴 𝕹 𝕰  ⸸\n"
LEGENDA = "  Gera Documentos de Desenho de Processo (PDD) a partir de gravações de tela.\n"
AUTOR = "  autor: Samuel Calixto · https://calixto.rip/\n"


def mostrar() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    cor = sys.stdout.isatty()
    azul, fim = ("\033[1;38;2;3;2;255m", "\033[0m") if cor else ("", "")
    cinza = "\033[2m" if cor else ""
    largura = max(len(linha) for linha in ARTE.splitlines())
    arte = "\n" + ARTE + "\n" if shutil.get_terminal_size((80, 24)).columns > largura else COMPACTA
    print(f"{azul}{arte}{fim}\n{LEGENDA}{cinza}{AUTOR}{fim}")
