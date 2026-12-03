"""Gera uma página de entrada por pessoa a partir de index.html.
Cada página já entra logada como aquela pessoa (window.USUARIO_FIXO).
Rodar de dentro de prototipo/:  python3 acesso/gerar.py"""
import pathlib
base = pathlib.Path(__file__).resolve().parent.parent
modelo = (base / 'index.html').read_text()
pessoas = {
    'recepcao': ('u-recepcao', 'Agenda da Recepção'),
    'gleuberson': ('u-gleuberson', 'Agenda Dr. Gleuberson'),
    'laiane': ('u-laiane', 'Agenda Dra. Laiane'),
    'jackson': ('u-jackson', 'Agenda Dr. Jackson'),
    'laura': ('u-laura', 'Agenda Dra. Laura'),
}
for arq, (uid, titulo) in pessoas.items():
    html = modelo.replace('<title>Agenda da Clínica</title>', f'<title>{titulo}</title>', 1)
    html = html.replace('<script src="regras.js"></script>', f'<script>window.USUARIO_FIXO = "{uid}";</script>\n<script src="regras.js"></script>', 1)
    (base / 'acesso' / f'{arq}.html').write_text(html)
    print('gerado', arq)
