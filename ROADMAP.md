# TV Launcher — Mapa do projeto

Este arquivo é o mapa: o que construir, em que ordem e como saber que cada etapa está pronta.
O trajeto (código, build e testes) é feito no PC.
Visual e experiência estão em [DESIGN.md](DESIGN.md).

## 1. Arquitetura (visão geral)

```
┌──────────────────────────────────────────────┐
│ Activity principal (tela inicial / HOME)     │
│  ├─ Relógio                                  │
│  ├─ Linha de favoritos                       │
│  └─ Grade de todos os apps                   │
└───────────────┬──────────────────────────────┘
                │ observa
┌───────────────▼──────────────────────────────┐
│ Camada de dados                              │
│  ├─ AppRepository  (lista de apps)           │
│  ├─ Cache local    (última lista salva)      │
│  ├─ Favoritos      (ordem e seleção)         │
│  └─ Preferências   (fundo, modo economia)    │
└───────────────┬──────────────────────────────┘
                │ lê/escreve
┌───────────────▼──────────────────────────────┐
│ Sistema Android                              │
│  ├─ PackageManager (apps instalados)         │
│  ├─ Broadcasts (instalar/remover app)        │
│  └─ Intents (abrir app)                      │
└──────────────────────────────────────────────┘
```

Regra central: a tela **nunca** consulta o sistema diretamente. Ela mostra o que está no cache e recebe atualizações da camada de dados.

## 2. Mapa de módulos (a criar no PC)

| Módulo | Responsabilidade | Depende de |
|---|---|---|
| `ui/home` | Tela inicial, grade, linha de favoritos, relógio | `data` |
| `ui/cinema` | Modo cinema (fundo e relógio) | `data` |
| `ui/settings` | Configurações do launcher | `data` |
| `ui/common` | Card de app, efeito de foco, tema (cores e tipos de DESIGN.md) | — |
| `data/apps` | Lista de apps instalados, ícones sob demanda | sistema |
| `data/cache` | Persistência da última lista | — |
| `data/prefs` | Favoritos, fundo, modo economia | — |
| `system/receivers` | Reage a instalar/remover app | sistema |

## 3. Fluxo principal

1. Usuário liga a TV ou pressiona HOME.
2. A tela inicial mostra **imediatamente** a última lista do cache.
3. Em segundo plano, a lista é comparada com o sistema e atualizada se mudou.
4. OK sobre um app: abre o app pelo Intent. O launcher fica em segundo plano.
5. Voltar no app retorna à tela inicial, no mesmo foco de antes.

## 4. Etapas

Cada etapa tem um critério de pronto. Só avança para a próxima quando o critério estiver cumprido na TV real.

### Etapa 0 — Ambiente no PC
- Kotlin, JDK 17, Android SDK (command-line tools), adb.
- Conexão ADB com a TV funcionando (`adb connect <ip>:5555`).
- **Pronto quando**: `adb devices` lista a TV e um app de teste instala.

### Etapa 1 — Esqueleto
- Projeto com módulos da seção 2 vazios, tema escuro com os tokens de DESIGN.md.
- Launcher aparece como opção de HOME e de Leanback na TV.
- **Pronto quando**: ao pressionar HOME, a TV abre o app com tela de fundo escura.

### Etapa 2 — Lista de apps
- `AppRepository` lista apps com ícone de Leanback, ordenados por nome.
- Grade de 6 colunas, foco inicial no primeiro item, OK abre o app.
- **Pronto quando**: todos os apps da TV aparecem e abrem.

### Etapa 3 — Foco e navegação
- Efeito de foco conforme DESIGN.md (escala 1.06, borda 3dp, 120 ms).
- Voltar não fecha o launcher; bordas da grade não dão a volta.
- **Pronto quando**: navegação inteira com controle remoto, sem travar o foco em nenhum ponto.

### Etapa 4 — Cache e inicialização
- Cache local da lista. Mostrar cache primeiro, atualizar em segundo plano.
- Receivers para instalar/remover app.
- **Pronto quando**: tempo até a grade aparecer é **< 1 s com cache** e **< 2 s sem cache**, medido com `adb shell am start -W`.

### Etapa 5 — Favoritos e configurações
- Linha de favoritos no topo (até 6 apps). Tela de configurações para escolher favoritos, fundo e modo economia.
- **Pronto quando**: favoritos persistem após reiniciar a TV.

### Etapa 6 — Imersão
- Modo cinema (fundo, relógio, voltar para a grade).
- Fundo escolhido pelo usuário, carregado uma vez.
- **Pronto quando**: alternar entre grade e cinema funciona sem vazamento de memória ao repetir 20 vezes.

### Etapa 7 — Consumo
- Medir RAM e CPU em repouso com a tela inicial aberta e com a TV em standby.
- Confirmar que nenhum processo roda com a tela inicial fechada.
- **Pronto quando**: RAM em repouso **< 80 MB** e CPU em repouso sem picos periódicos.

### Etapa 8 — Polimento
- Ajustes visuais com as inspirações.
- Textos de erro e estados vazios (sem apps, falha ao abrir app).
- **Pronto quando**: você aprova a tela em uso real por alguns dias.

## 5. Critérios gerais (valem para todas as etapas)

- Nenhuma tela trava o foco do controle.
- Nenhuma animação em loop na tela inicial.
- Nenhuma consulta ao sistema na thread principal.
- Metas de desempenho medidas na TV, não no emulador.

## 6. Em aberto (decidir antes da Etapa 5)

1. O que é o **FreeMyTv** no seu setup. Define se o launcher precisa ser o HOME padrão e como ele convive com esse app.
2. Lista de favoritos: escolha manual ou automática (apps usados mais vezes)?
3. Fundo do modo cinema: imagem fixa, cor sólida ou arte dos apps?
