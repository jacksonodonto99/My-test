# TV Launcher — Visual e Experiência (v0.1)

Documento de decisões de UI/UX. O código e o build ficam no PC.
Estas decisões são propostas iniciais e devem ser ajustadas com as inspirações que você enviar.

## 1. Princípios

1. **Cinema primeiro**: a TV fica em sala escura. Interface escura, contraste alto no conteúdo e pouco ruído visual.
2. **Foco é o protagonista**: sempre existe um único item destacado. Ele é o que o usuário vê primeiro.
3. **Leve por padrão**: o que é bonito e não custa nada (cor, tipografia, espaço) é usado à vontade. O que custa CPU/GPU (blur, vídeo, animação contínua) é opcional e desligável.
4. **Previsível com controle remoto**: cada tecla tem um papel fixo em todas as telas.

## 2. Cores

Tokens (nomes para usar no código):

| Token | Hex | Uso |
|---|---|---|
| `bg.base` | `#0B0D10` | Fundo da tela |
| `bg.surface` | `#161A20` | Cards em repouso |
| `bg.surfaceFocus` | `#232A34` | Card focado |
| `text.primary` | `#F2F4F7` | Títulos e nomes de apps |
| `text.secondary` | `#9AA4B2` | Relógio, rótulos, dicas |
| `accent` | `#4FA3FF` | Borda e indicador de foco |
| `danger` | `#FF6B6B` | Erros |

- Sem gradientes coloridos no fundo. Se precisar de profundidade, usar uma imagem estática escurecida (carregada uma vez).
- A cor de destaque aparece **só** no foco e em indicadores. Não usar em decoração.

## 3. Tipografia

Fonte do sistema (Roboto), para não aumentar o APK nem o tempo de carregamento.

| Papel | Tamanho | Peso |
|---|---|---|
| Título de seção | 28sp | Medium |
| Nome do app | 20sp | Regular |
| Relógio | 24sp | Regular |
| Dica / rodapé | 16sp | Regular |

Mínimo de 16sp em qualquer texto. Em TV, o texto pequeno não é lido a 3 metros.

## 4. Layout

- Referência: **1920×1080** em landscape. Layouts testados também em 3840×2160 (escala automática).
- **Margem de segurança**: 48dp nas laterais e 27dp no topo e no rodapé (algumas TVs cortam as bordas).
- **Tela inicial**:
  - Topo esquerdo: título da seção atual ("Apps").
  - Topo direito: relógio (24sp, `text.secondary`).
  - Corpo: grade de apps, 6 colunas, cards de 16:9 com ícone centralizado.
  - Espaço entre cards: 24dp.
- Ícones grandes (96dp), sem moldura pesada.

## 5. Foco e navegação

- **Estado de foco**: o card focado ganha escala 1.06, borda de 3dp em `accent` e fundo `bg.surfaceFocus`. Sem sombra.
- **Transição de foco**: 120 ms, interpolação `ease-out`.
- **Teclas do controle**:
  - Direcionais: movem o foco pela grade.
  - OK: abre o app.
  - Voltar: sai de submenu. Na tela inicial, não faz nada (o launcher não fecha).
  - Menu/3 pontos: abre configurações do launcher.
  - Microfone: busca por voz.
- **Foco inicial**: sempre no primeiro app da grade ao abrir a tela.
- **Bordas da grade**: ao chegar no fim de uma linha ou coluna, o foco para. Não dá a volta, para não confundir.

## 6. Organização do conteúdo (MVP)

Ordem de cima para baixo:

1. **Favoritos**: linha de até 6 apps escolhidos pelo usuário (ex.: Netflix, YouTube).
2. **Todos os apps**: grade ordenada por nome, com opção de ordem manual.

Nada de widgets, notícias ou previews de vídeo no MVP. Entram depois, com modo econômico desligado por padrão.

## 7. Movimento

- Só animar: foco, troca de tela e abertura de app.
- Duração: 120 ms para foco, 250 ms para troca de tela.
- **Proibido**: animação em loop, blur em tempo real, parallax, vídeo automático.
- Ao abrir um app, o launcher não anima a saída. Ele só deixa o app assumir a tela.

## 8. Imersão

- **Modo cinema**: botão dedicado (ou pressionar OK por 2 s em um app favorito) esconde a grade e mostra só a imagem de fundo e o relógio. Voltar retorna.
- Imagem de fundo: escolhida pelo usuário, carregada uma vez, em resolução 1080p, escurecida 40%.
- Relógio sempre discreto, nunca ocupa o centro.

## 9. Consumo e inicialização (regras de projeto)

- Mostrar a última lista de apps salva **antes** de consultar o sistema. Atualizar em segundo plano.
- Ícones carregados sob demanda, na resolução exibida. Nada de imagem em 4K.
- Sem polling. O launcher reage a instalação e remoção de app por broadcast.
- Modo economia (ligado por padrão): sem animação de escala, transições instantâneas.
- Nenhum processo em segundo plano quando a tela inicial não está visível.
- Metas a medir no hardware (Xiaomi TV Box Stick):
  - Tempo até a grade aparecer com cache: **< 1 s**.
  - Tempo até a grade aparecer sem cache: **< 2 s**.
  - Consumo de RAM em repouso: **< 80 MB**.

## 10. Perguntas em aberto (para as inspirações)

1. Estilo: minimalista (como acima) ou mais cinematográfico, com arte do conteúdo?
2. Cor de destaque: azul (`#4FA3FF`) ou outra?
3. Fundo: sólido escuro ou imagem?
4. A linha de favoritos fica no topo ou depois dos apps?
5. O que é o **FreeMyTv** no seu setup (isso define se o launcher precisa ser o `HOME` padrão e como ele convive com esse app).
