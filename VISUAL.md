# TV Launcher: resumo visual

Tudo o que foi definido visualmente até agora. Detalhes de medidas e tokens estão em `DESIGN.md`.

## Links de referência

- Layout da TV: https://claude.ai/artifact/PxrGtqWANm682uQT3TJfC5
- Layout da tela de descanso: https://claude.ai/artifact/EcWGU32foVxRFae766LWok
- Moodboard: https://claude.ai/artifact/3tgM6CyxLYXjHW3roJdNKg
- Dock (demonstração): https://claude.ai/artifact/QvY24uMwGkXjy5tZF3VVhL

## Cores e tipografia

- Fundo escuro `#0B0D10`, cartões `#161A20`, foco `#232A34`.
- Destaque azul `#4FA3FF`, usado só no foco e em indicadores.
- Fonte Inter. Títulos grossos e espaçamento apertado. Rótulos pequenos em cinza.

## Cabeçalho

- Data e hora no canto superior esquerdo, com o dia da semana em destaque.
- Ilha de três abas no centro: Início, Explorar e Geral.
- Perfil no canto superior direito: avatar com emoji, saudação e frase que muda conforme o contexto (calor, frio, casal, manhã, tarde, noite).
- O emoji e a cor do avatar mudam com a frase.

## Início

- Três widgets na mesma altura: clima à esquerda, filme no centro e série à direita.
- Cartão de clima fixo: temperatura, condição, máxima e mínima, e as próximas horas em uma pílula de vidro.
- Filme e série se alternam: o focado abre (940 px) e o outro recolhe (380 px), com transição suave.
- Altura dos cartões reduzida em 15% em relação à primeira versão.
- Filme e série trocam de sugestão a cada 10 segundos.

## Explorar

- Ranking em cartões com número grande, grade por gênero e alternância entre filmes e séries com a tecla F.
- Títulos ainda são de exemplo. Os dados reais virão do TMDB.

## Geral

- Grade de apps no estilo da tela inicial do iOS: ícones grandes e arredondados.
- O app selecionado cresce com efeito de mola, os outros ficam levemente apagados e o nome aparece embaixo.
- Ao abrir um app, o ícone cresce até ocupar a tela. Ao voltar, ele encolhe de volta ao lugar.

## Dock

- Barra inferior de vidro com os apps favoritos.
- O app selecionado sobe e aumenta, o vizinho cresce um pouco e o nome aparece.

## Tela de descanso

- Relógio grande, data, dois cartões de vidro (música e clima) e uma pílula com a frase do contexto.
- Mesma tipografia do layout da TV.
- Fundo ainda é um degradê de placeholder, porque a foto será definida depois.

## Modos

- Economia: remove animações e transparências, deixando os cartões sólidos.
- Claro e escuro: definidos como requisito, ainda sem versão visual no simulador.
