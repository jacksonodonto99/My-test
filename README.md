# TV Launcher

Launcher próprio para Google TV / Android TV (Mi Box Stick). Visual e comportamento seguem `DESIGN.md`; etapas e critérios de pronto estão em `ROADMAP.md`.

## Estado

Etapa 1 (esqueleto): grade de apps com foco, cores e tipografia dos tokens, e declaração de launcher (`HOME` e `LEANBACK_LAUNCHER`). Sem cache, favoritos, clima, TMDB ou protetor de tela ainda.

## Como compilar e instalar (no PC)

Pré-requisitos: JDK 17, Android SDK Command-line Tools e adb (ver ROADMAP, etapa 0).

1. Gerar o Gradle wrapper, uma vez:
   ```
   gradle wrapper --gradle-version 8.10.2
   ```
   (Se não tiver o `gradle` instalado, abra a pasta no Android Studio: ele cria o wrapper sozinho.)
2. Compilar:
   ```
   ./gradlew assembleDebug
   ```
   No Windows, use `gradlew.bat assembleDebug`.
3. Conectar na TV (ver o passo a passo de depuração):
   ```
   adb connect IP_DA_TV:5555
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```
4. Para usar como tela inicial: Configurações → Apps → Apps padrão → Início.

## Antes de publicar

- Trocar o `applicationId` e o pacote `com.example.tvlauncher` pelo nome definitivo.
- Trocar o `tv_banner.xml` pela arte final.
