"""Gera as páginas derivadas de index.html.
Rodar de dentro de prototipo/:  python3 acesso/gerar.py

- acesso/<pessoa>.html: protótipo já logado como aquela pessoa (links de teste).
- app.html: o app de verdade (Vercel), documento completo para iPhone/Android.
"""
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
    print('gerado acesso/' + arq + '.html')

PWA = '''<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icones/apple-touch-icon.png">
<link rel="icon" href="icones/icone-192.png" type="image/png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Agenda">
'''
NUVEM = '''<script src="config.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>
'''
cabeca = '''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#5b47e0">
'''
corpo = modelo.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '')
corpo = corpo.replace('Protótipo da agenda compartilhada da clínica', 'Agenda compartilhada da clínica')
corpo = corpo.replace('<link rel="stylesheet" href="app.css">\n', '<link rel="stylesheet" href="app.css">\n' + PWA, 1)
corpo = corpo.replace('<script src="regras.js"></script>', NUVEM + '<script src="regras.js"></script>', 1)
corpo = corpo.replace('<script src="dados.js"></script>', '<script src="dados.js"></script>\n<script src="dados-nuvem.js"></script>', 1)
i = corpo.index('<div id="app">')
app_html = cabeca + corpo[:i] + '</head>\n<body>\n' + corpo[i:] + '</body>\n</html>\n'
(base / 'app.html').write_text(app_html)
print('gerado app.html')
