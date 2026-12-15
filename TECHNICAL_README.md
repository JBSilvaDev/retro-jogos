# Guia técnico

## Arquitetura

Aplicação estática sem backend de aplicação. A interface é feita em HTML, CSS e JavaScript; as regras são modeladas por classes Python no pacote `src/games/` e executadas no navegador pelo Pyodide.

- `index.html`: catálogo e tela inicial.
- `game.html`: página compartilhada de jogo; o parâmetro `game` da URL identifica qual jogo abrir.
- `index.html` e `game.html`: rodapé com crédito a JB Silva, link de e-mail e link para o repositório; `src/styles.css` mantém a apresentação responsiva e o componente flutuante expansível de instalação (FAB).
- `src/app.js`: catálogo `gameCatalog`, módulo `Logger` centralizado (`window.AppLogger`, `window.getAppLogs()`), inicialização não-bloqueante de Service Worker, menu flutuante expansível de instalação (`setupInstallFabMenu`), carregamento resiliente do Pyodide, renderização contextual da página e gerenciamento unificado de overlays comemorativos de fim de jogo (`createArcadeGameOverOverlay`, `createArcadeReopenButton`, `arcadeOverlayDismissed`) integrados aos motores de Lig 4, Jogo da Velha, Complete os Quadrados e Damas.
- `src/games/base.py`: comportamento compartilhado entre jogos.
- `src/games/tic_tac_toe.py`: estado e regras do Jogo da velha.
- `src/games/dots_and_boxes.py`: estado e regras de Complete os quadrados; a grade aceita 4×4 a 8×8 pontos (3×3 a 7×7 quadros).
- `src/games/hangman.py`: fases, validação de palavras/letras e regras de vitória do Jogo da forca.
- `src/games/board_race.py`: estado, rolagem do dado, efeitos de casas e vitória da Corrida das Casas.
- `src/games/chess.py`: estado, lances legais, roque, en passant, promoção, xeque, xeque-mate e regras de empate do Xadrez.
- `src/games/checkers.py`: estado, lances simples, capturas obrigatórias encadeadas (lei da maioria), promoção e movimentação de damas voadoras e detecção precisa de vitória por eliminação de peças ou por bloqueio total/encurralamento (`loss_reason`: `"blocked"` vs `"eliminated"`).
- `src/games/connect_four.py`: estado, física de gravidade por colunas em grade 6×7, detecção de alinhamento em 4 eixos (horizontal, vertical e diagonais) e empate do Lig 4.
- `src/games/__init__.py`: interface pública e fábrica de jogos, mantendo os métodos usados pela interface e pelos testes.
- `src/hangman-words.json`: catálogo com mais de 100 palavras e dicas temáticas em formato chave-valor (palavra: dica) consumido pelo Jogo da forca.
- `src/qrcode.js`: gerador de QR Code ISO/IEC 18004 100% offline em JavaScript puro (sem bibliotecas externas) para renderização em `<canvas>`.
- `src/p2p.js`: gerenciador WebRTC DataChannel serverless (`P2PManager`) para partidas P2P em rede Wi-Fi local sem backend de sinalização; troca de Offer/Answer em Base64 compactado com QR Code, scanner via câmera (`BarcodeDetector` / `getUserMedia`) e botões de cópia para a área de transferência.
- `src/styles.css`: sistema de design com tokens CSS, paleta Dark Arcade / Bento grid, efeitos glassmorphism, micro-interações táteis, modo de tela cheia focado na arena de jogo, modais e componentes de pareamento P2P (QR Code, scanner de câmera e painéis de status), arquitetura unificada de overlays animados de fim de jogo (`.arcade-gameover-overlay` e `.checkers-gameover-overlay`) com partículas flutuantes, carimbo dinâmico de anulação com símbolo e cor do vencedor (`.stamp-by-x` / `.stamp-by-o`), pódios temáticos para vitória/derrota/empate (fichas 3D chanfradas no Lig 4, marcas neon em Jogo da Velha, miniaturas de caixas conquistadas em Pontinhos e peças coroadas/tombadas em Damas), suporte a `@media (prefers-reduced-motion)` e controles flutuantes de alternância/inspeção de tabuleiro. Na home, o breakpoint de até 768px transforma os cards em linhas compactas com arte lateral e mantém os filtros em uma faixa horizontal rolável para reduzir a altura da galeria. Na tela de jogo, o modo tela cheia usa um contêiner flexível sem overflow externo, redimensiona tabuleiros quadrados conforme o menor espaço disponível e evita barras laterais ou verticais desnecessárias. O painel também compacta o cabeçalho e os controles no mobile.
- `src/updater.js`: verificação de atualizações via `version.json`, diálogo de nova versão e acionador de download do APK em qualquer dispositivo.
- `version.json`: manifesto público com versão, código de versão, notas e URL do binário `.apk` publicado no GitHub Releases.
- `assets/icon.svg` e `generate_icons.py`: identidade visual do app e geração dos PNGs usados pelo navegador, PWA e build Android.
- `capacitor.config.json` e `package.json`: configuração de empacotamento nativo Android com Capacitor 7.
- `service-worker.js` e `manifest.webmanifest`: instalação PWA e cache offline.
- `tests/test_games.py`: testes das regras Python.

O carregamento no navegador busca cada módulo Python separadamente e instala o pacote no sistema de arquivos virtual do Pyodide. O service worker inclui todos os módulos no cache do app para preservar o uso offline.

Os cards apontam para URLs como `game.html?game=tic-tac-toe`, `game.html?game=dots-and-boxes`, `game.html?game=hangman`, `game.html?game=board-race`, `game.html?game=chess` e `game.html?game=connect-four`. A home também oferece filtros por categoria (`ESTRATÉGIA`, `TERRITÓRIO`, `PALAVRAS` e `TABULEIRO`), controlados por `setupGameFilters()` e `renderGameCards(filter)`. Para adicionar um jogo, registre seus dados em `gameCatalog` no `src/app.js`; o card, a URL e o contador são gerados automaticamente. Controles de tamanho definidos em `sizeControl` aparecem na tela do jogo, não no card; somem durante a partida e não voltam em **Nova partida**. Ficam disponíveis ao abrir um jogo ainda não iniciado ou depois de **Reiniciar jogo**. Os dois botões ficam disponíveis para todos os jogos: **Nova partida** preserva o placar e alterna quem começa; na forca, alterna quem escolhe a palavra e quem adivinha. **Reiniciar jogo** zera o placar do jogo atual e reinicia com X, após confirmação personalizada quando há progresso ou pontos. Também é necessário implementar as regras no pacote `src/games/`, registrar o jogo na fábrica Python e incluir o módulo em `GAME_MODULES` e na lista do service worker.

Na Corrida das Casas, X e O avançam por uma trilha serpentina de 50 casas, usando um dado de seis faces. Chegar ou passar da casa 50 encerra a partida com vitória. Algumas casas avançam ou recuam o jogador, fazem perder a próxima vez, concedem uma nova rolagem ou o levam ao início ou a uma casa indicada. Efeitos ativam apenas na casa em que o dado para; deslocamentos causados por um efeito não acionam outros efeitos.

A interface mostra uma trilha fortemente inclinada em perspectiva frontal, com relevo e base sombreada. A projeção é recalculada a partir da posição média dos jogadores: a casa ocupada mantém tamanho de primeiro plano, enquanto as seguintes encolhem à distância, dando a impressão de que a trilha avança sob os mascotes. O zoom se adapta para manter os dois visíveis; casas antigas saem do enquadramento, e a área fixa do tabuleiro continua alinhada enquanto a cena se move. Placas em escala de perspectiva identificam os efeitos das casas especiais, mas o texto só aparece quando um mascote para nela ou quando a placa ou casa é ativada; a câmera então aproxima o trecho selecionado. Árvores, arbustos, cabanas e uma barragem são desenhados como SVGs locais e acompanham a paisagem da trilha, complementada por relevos ao fundo. A visão normal revela seis casas além do mascote mais avançado. Mouse, toque e setas do teclado permitem arrastar a câmera e revelar outras casas sem barras de rolagem; ao terminar o arrasto, a perspectiva é recalculada ao redor do trecho explorado para manter as casas legíveis, e a rolagem do dado retoma o acompanhamento dos jogadores. O foco do dado é removido antes de ocultá-lo para que a rolagem não mova a página. O dado flutuante permanece acessível sem rolar a página; ao acioná-lo, ele primeiro se expande até o centro como um cubo 3D e então gira por 2,6 segundos até a face sorteada, revela o resultado e desaparece antes de os mascotes saltarem casa por casa. O movimento pausa nos efeitos, respeita a preferência por movimento reduzido e não carrega imagens externas.

Na forca, o estado Python controla a escolha secreta da palavra, a troca do dispositivo e os palpites. A interface oferece o teclado virtual para palpites de letras e um campo de texto apenas para tentar a palavra completa. No modo multijogador, o campo de senha para definir a palavra conta com botão de visualização ("olhinho") para conferência antes do envio. A palavra aceita de 3 a 32 letras; letras acentuadas são comparadas sem diferenciar acentos. Cada letra incorreta adiciona um erro até o limite de seis; errar a palavra completa aplica imediatamente os seis erros. Ao perder, a forca some e uma cena animada do bonequinho no caixão aparece no centro da tela por cerca de cinco segundos. O placar vai para quem adivinha ao revelar a palavra, ou para quem a escolheu quando o boneco é completado.

### Modo 1 Jogador (Contra o Computador - 100% Offline)

O modo de jogo contra o computador opera de forma totalmente desacoplada de rede e sem dependência de inteligência artificial generativa, LLMs ou serviços externos. A lógica é executada localmente no cliente através de algoritmos clássicos e heurísticas em JavaScript (`src/app.js`):

- **Jogo da Velha:** Estratégia de prioridades clássica (vencer em 1 lance -> bloquear vitória do oponente -> ocupar centro -> ocupar cantos -> ocupar laterais).
- **Complete os Quadrados:** Heurística de busca em grade (completar caixas com 3 lados -> jogar em bordas seguras com 0 ou 1 lado adjacente -> sacrifício tático minimizando perdas caso obrigado).
- **Jogo da Forca:** No modo contra o computador, a máquina sempre escolhe a palavra e o jogador humano sempre adivinha. Um banco de dados offline com mais de 100 palavras e dicas em português (`src/hangman-words.json`) sorteia uma palavra aleatória e apresenta um card com a dica temática (`💡 Dica`) para guiar os palpites do jogador.
- **Corrida das Casas:** Rolagem automatizada e cadenciada do dado no turno do computador.
- **Xadrez:** Lógica clássica de prioridades em JavaScript (buscar xeque-mate em 1 lance -> capturar peça adversária de maior valor -> lance legal aleatório).
- **Damas:** Heurística de prioridades táticas (execução obrigatória de capturas com prioridade para cadeias maiores -> busca de promoção a dama voadora -> ocupação de casas seguras -> lance legal aleatório).
- **Lig 4:** Heurística tática baseada em simulação local (vencer de imediato com 4 em linha -> bloquear vitória iminente do adversário no próximo lance -> evitar jogadas que criem setup vencedor para o oponente na coluna -> prioridade ponderada por proximidade da coluna central).
- **Fluxo e Interações:** O método `checkTriggerComputerMove()` monitora o estado e dispara a ação da máquina com delay de ~500ms para simular tempo de resposta natural, bloqueando cliques do usuário enquanto o computador joga.

### Modo 2 Jogadores em Rede Local / Wi-Fi (P2P WebRTC Serverless)

A conectividade multiplayer entre dois dispositivos na mesma rede Wi-Fi ou rede local é implementada de forma 100% serverless através da API nativa WebRTC (`RTCPeerConnection` + `RTCDataChannel`) e arquitetura SPA (Single Page Application):

1. **Arquitetura Serverless de Sinalização:** O Host cria uma `RTCPeerConnection` e gera uma Offer SDP compacta após o término da coleta de ICE candidates locais (`iceGatheringState === "complete"`).
2. **Compactação e Formato de Troca:** O SDP completo é serializado em JSON e codificado em Base64 prefixado com `JJ1:OFFER` e `JJ1:ANSWER`.
3. **QR Code e Privacidade na Interface:**
   - O código Base64 é renderizado graficamente em elementos `<canvas>` (`#p2p-qrcode-canvas` e `#p2p-qrcode-canvas-guest`) pelo módulo autônomo `src/qrcode.js`.
   - O texto bruto da sinalização não é exposto na interface visual do usuário para manter a UI limpa e amigável.
   - Um botão `📋 Copiar Código` transfere a string Base64 diretamente para a área de transferência com fallback multiplataforma para origens HTTP/Inseguras (`navigator.clipboard` e `execCommand`).
   - Botões dedicados `📋 Colar` nos formulários de entrada permitem colar rapidamente o código sem depender do menu de contexto do navegador.
   - O código bruto e eventos de handshake são registrados detalhadamente no módulo de telemetria `Logger.info("P2P", ...)` e no console de desenvolvedor.
4. **Scanner por Câmera e Fallback:** O Guest pode ler o QR Code diretamente pela câmera utilizando `BarcodeDetector` com fallback para processamento frame-a-frame de imagem ou colar o código recebido em um campo de texto.
5. **Navegação SPA e Persistência do Canal WebRTC:**
   - Para evitar a perda e interrupção do `RTCDataChannel` (`User-Initiated Abort`) decorrente do descarregamento da página ao navegar entre catálogo e arena de jogo, a transição é feita internamente em modo Single Page Application (`launchGameInApp` e `returnToCatalogInApp`).
   - Banner de sessão conectado (`#p2p-session-banner`) na tela inicial identifica o papel do jogador (Host ou Guest) e status do pareamento.
   - O Convidado (Guest) permanece em estado de espera no catálogo ("Aguardando o Criador da Sala escolher o jogo..."), tendo os cards de jogo bloqueados para seleção individual com aviso amigável.
   - Quando o Criador da Sala (Host) escolhe um jogo no catálogo, a mensagem `{ type: "SELECT_GAME", gameKind, size }` é enviada pelo canal e ambos os participantes entram na arena sincronizados.
   - Ao clicar em "Voltar aos Jogos", o Host envia `{ type: "RETURN_TO_CATALOG" }`, fazendo com que ambos retornem juntos ao catálogo mantendo a conexão P2P estabelecida e pronta para novas partidas.
6. **Sincronização em Tempo Real e Nomes dos Jogadores:** Uma vez estabelecido o canal `RTCDataChannel` ("joga-junto-p2p"), o `P2PManager` sincroniza:
   - **Identificação e Prompt Automático de Nomes (`PLAYER_NAME` e `#p2p-name-dialog`):** Imediatamente após a abertura do canal (`dataChannel.onopen`), a função `promptPlayerNameOnConnection()` exibe um modal nativo (`<dialog id="p2p-name-dialog">`) na tela de cada participante. O modal indica a marca atribuída (X para o Criador da Sala, O para o Convidado) e permite ao jogador definir ou confirmar seu apelido. Ao confirmar, o nome é salvo no `localStorage` local e transmitido via WebRTC com o payload `{ type: "PLAYER_NAME", playerName, senderRole, mark }`. O par remoto recebe a mensagem, atualiza `window.playerNames`, preenche os campos de input correspondentes, persiste em disco e executa `renderGame()`, atualizando o placar e cabeçalhos em tempo real em ambas as telas.
   - Handshake inicial de nomes legados (`NAME_SYNC`).
   - Seleção e troca sincronizada de jogos (`SELECT_GAME` e `RETURN_TO_CATALOG`).
   - Jogadas em tempo real (`MOVE` com payload `{ action, ...args }`), acionando os métodos de tabuleiro do jogo aberto.
   - Ações de ciclo de vida (`NEW_MATCH`, `RESET_GAME`).
   - Forçamento automático e bidirecional do modo de jogo para `pvp` (`setPlayMode("pvp")`), desativando o robô CPU e qualquer timer de jogada do computador (`isComputerTurn() = false` sob conexão ativa).
   - Bloqueio de alternância acidental para o modo CPU no botão de modo da arena (`is-p2p-active` e estado desabilitado).
   - Proteção de segurança contra referências nulas (`!currentGame`) em conexões iniciadas fora da arena de jogo.
   - Controle rígido de turnos no cliente (`isP2PBlocked()`), garantindo que cada participante só consiga interagir no tabuleiro quando for a sua vez de jogar.

### Overlays Comemorativos de Fim de Jogo (Game Over Overlays)

A arena de jogos adota componentes visuais comemorativos de encerramento em padrão arcade moderno sobrepostos ao tabuleiro:

1. **Damas (`createCheckersVictoryOverlay`):** Celebra a vitória e identifica o motivo da derrota (todas as peças capturadas ou bloqueio/encurralamento total sem lances legais possíveis). A peça derrotada executa animação de moeda caindo no chão (`checkers-coin-fall` com inclinação em perspectiva 3D a 76º), repousando na horizontal de forma limpa, sem sobreposição de marcas.
2. **Arcade (`createArcadeGameOverOverlay`):** Utilizado em Jogo da Velha, Complete os Quadrados e Lig 4, exibindo pódios com a peça ou ficha do vencedor (troféu 🏆) contra o derrotado ou estado comemorativo de empate (🤝 / "Deu Velha!"). Em Jogo da Velha e Complete os Quadrados, utiliza selo dinâmico carimbado (`.stamp-by-x` ou `.stamp-by-o`) evitando duplicações de símbolos. No **Lig 4**, o selo com "X" foi removido e a ficha derrotada executa animação de esvaziamento e perda de cor (`c4-deflate-fall`), achatando-se no chão como uma bola murcha (`scale(0.82, 0.54) translateY(12px)`) e desaturando para preto e branco (`grayscale(1)`).
3. **Xadrez (`createChessGameOverOverlay` e `createChessReopenButton`):**
   - **Duelo de Reis com Arte Vetorial SVG:** Renderiza dinamicamente os Reis Branco (`K`) e Preto (`k`) através de `createChessPieceSvg()`, adaptando-os com gradientes e sombras ao pódio temático.
   - **Rei Triunfante:** Recebe anel de brilho pulsante (`.winner-glow-ring`), troféu dourado flutuante (`.winner-trophy-badge`) e elevação contínua (`chess-winner-king-float`).
   - **Rei Derrotado:** Executa animação física limpa de tombo lateral a -90º (`chess-king-fall`), destacando a queda do monarca no tabuleiro sem sobreposição de marcas.
   - **Tratamento de Empates:** Apresenta ambos os reis lado a lado em harmonia com badge de empate e subtextos detalhando a causa (afogamento/stalemate, regra dos 50 lances ou insuficiência de material).
   - **Placar da Série:** Barra integrada (`.chess-score-bar` e `.chess-score-pill`) exibindo os nomes customizados dos jogadores, ícones dos lados (`⚪` e `⚫`) e placar acumulado em tempo real de `scores.chess`.
   - **Ações e Reabertura:** Botões de **Revanche** (`startNewMatch()`) e **Ver Tabuleiro** (`chessOverlayDismissed = true`). Ao inspecionar o tabuleiro após o término da partida, um botão flutuante discreto (`createChessReopenButton()`) permite reabrir o resultado a qualquer momento.

### Modo 1 Jogador (Inteligência Artificial Offline no Cliente)

Para manter a jogabilidade 100% offline, ágil e sem dependência de servidores, APIs externas ou modelos em nuvem, a inteligência do computador roda integralmente no cliente em JavaScript puro (`src/app.js`). A dificuldade foi calibrada para um nível competitivo entre médio e alto, com tempo de processamento por turno inferior a 25ms:

1. **Jogo da Velha (`getComputerTicTacToeMove`):**
   - Implementação de **Minimax** clássico para avaliar os nós terminais da árvore de possibilidades.
   - Balanço de dificuldade 85/15: executa o lance estritamente ótimo em 85% dos turnos e, nos 15% restantes, opta por jogadas subótimas seguras (evitando derrotas imediatas em 1 lance).
   - Reconhece e previne ativamente a formação de "garfos" (duplas ameaças de vitória simultânea), exigindo atenção estratégica do jogador humano.

2. **Complete os Quadrados (`getComputerDotsAndBoxesMove`):**
   - **Conquista Imediata:** Fecha caixas com 3 lados preenchidos imediatamente para acumular pontos e manter o turno ativo.
   - **Minimização de Sacrifício (`evaluateSacrificeLength`):** Quando todas as bordas disponíveis cedem caixas ao oponente, a CPU simula a extensão da cadeia gerada e escolhe a borda que entrega o menor número de quadrados possíveis.
   - **Heurística de Controle Neutro:** Evita abrir o terceiro lado de caixas neutras e prioriza bordas externas/periféricas para postergar a abertura de corredores.

3. **Xadrez (`getComputerChessMove`):**
   - **Minimax Alpha-Beta (2 plies):** Substitui escolhas aleatórias por busca em árvore de 2 lances com poda alfa-beta para avaliar respostas imediatas do oponente.
   - **Piece-Square Tables (PST):** Matrizes de pontuação posicional para Peões, Cavalos, Bispos, Torres, Damas e Reis, incentivando domínio central, desenvolvimento de peças menores e segurança do rei.
   - **Segurança Tática:** Detecção de casas atacadas (`isSquareAttackedByOpponent`) para evitar pendurar peças e priorizar trocas favoráveis e ameaças de xeque.

4. **Damas (`getComputerCheckersMove`):**
   - **Simulação de Capturas em Cadeia:** Busca recursiva para selecionar rotas de captura múltipla com maior valor líquido de peças eliminadas.
   - **Anti-Pendura e Trocas Desfavoráveis:** Simula o contra-ataque imediato do adversário e penaliza fortemente (-260 pontos) lances que exponham a peça a capturas no turno seguinte.
   - **Posicionamento e Damas:** Defesa da primeira fileira nas fases iniciais, avanço progressivo com apoio para coroação e alta mobilidade para damas.

5. **Lig 4 (`getComputerConnectFourMove`):**
   - **Minimax Alpha-Beta de Profundidade 4:** Simula 4 turnos adiante em todas as 7 colunas válidas.
   - **Avaliação de Janelas:** Pontuação heurística de sequências de 4, 3 e 2 fichas alinhadas com bloqueio preventivo de trincas abertas de duas extremidades.
   - **Prioridade da Coluna Central:** Ordenação estática de lances a partir da coluna 3 (centro do tabuleiro) em direção às bordas, maximizando as linhas geométricas de vitória.

6. **Jogo da Forca (`getComputerHangmanMove`):**
   - Dicionário offline (`src/hangman-words.json`) calibrado com dicas conceituais e temáticas amplas, eliminando termos anatômicos ou funcionais óbvios que entregavam a palavra de imediato.
   - Filtragem de palavras ricas entre 6 e 12 letras para partidas contra o computador.
   - Seleção de palpites guiada pela contagem contextual de frequência de letras nas palavras candidatas não eliminadas.

## Dependências e recursos externos

O motor Python é carregado no navegador pelo Pyodide 0.27.7, servido pelo CDN jsDelivr. A interface também carrega as fontes DM Sans e Space Grotesk do Google Fonts; se elas não estiverem disponíveis, o navegador usa fontes alternativas.

Para o site estático, não há etapa obrigatória de build. O empacotamento Android usa Node.js 20, npm e Capacitor 7 (`@capacitor/core`, `@capacitor/android`, `@capacitor/app` e `@capacitor/cli`). O workflow de CI usa JDK 21, Android SDK do runner Ubuntu e Pillow para gerar os ícones PNG. O projeto não versiona `package-lock.json`; o workflow usa `npm install`.

## Execução local

Use Python para servir os arquivos estáticos em localhost:

```powershell
python -m http.server 8000
```

Abra `http://localhost:8000`. Esse servidor serve arquivos; não executa lógica de backend. `file://` não oferece o contexto necessário para service workers.

As páginas dos jogos usam URLs como `http://localhost:8000/game.html?game=dots-and-boxes`.

## Publicação no Firebase Hosting

Site publicado: [Jogos de Papel](https://jogosdepapel.web.app/).

O `firebase.json` publica os arquivos do site a partir da raiz do projeto, excluindo documentação e testes. Os cabeçalhos `Cache-Control: no-cache` permitem que o navegador verifique atualizações do app e do service worker. Não há rewrite de rotas: `index.html` serve o catálogo e `game.html` usa o parâmetro `game` para abrir cada jogo.

Confirme que o projeto padrão em `.firebaserc` corresponde ao projeto Firebase desejado, autentique o Firebase CLI e publique:

```powershell
firebase login
firebase deploy --only hosting
```

O Firebase Hosting fornece HTTPS, necessário para instalação do PWA e service workers fora de `localhost`.

## Configurações públicas

- `PYODIDE_VERSION` em `src/app.js`: versão do runtime Python carregado pelo navegador.
- `CURRENT_APP_VERSION`, `VERSION_MANIFEST_URL` e `GITHUB_RELEASE_APK_URL` em `src/updater.js`: versão local, manifesto de atualização e fallback público do APK.
- `version.json`: atualize `version`, `versionCode`, `apkUrl`, `minRequiredVersion`, `releaseNotes` e `publishedAt` ao publicar uma versão. Não coloque tokens, senhas ou credenciais nesse arquivo.
- Os nomes e placares usam `localStorage` com as chaves `joga-junto-player-names`, `joga-junto-scores` e `joga-junto-play-mode` (para alternar entre modo 2 jogadores local `pvp` e contra computador `pvc`); os dados são locais ao navegador ou ao app instalado.
- Mecanismo de Limpeza Total e Recarga Online (`clearAllLocalDataAndReload` no `src/app.js`): disponível exclusivamente quando conectado à internet (`navigator.onLine`), limpa `localStorage`, `sessionStorage`, todos os caches do `CacheStorage`, desregistra instâncias de `ServiceWorker`, purga bancos `IndexedDB` e força um reload com bypass de cache de rede.
- **Indicadores de Status Offline nos Cards (`updateAllOfflineBadges` no `src/app.js`):** Cada card do catálogo possui um badge dinâmico (`✔️ Offline` / `🌐 Online`) que inspeciona o `localStorage` e o `CacheStorage` (`joga-junto-runtime-v1`). A função `markPyodideAsCached()` grava explicitamente os binários do Pyodide (`pyodide.js`, `pyodide.asm.wasm`, `pyodide.asm.js`, `python_stdlib.zip`) no cache ao final da inicialização de qualquer jogo, fazendo com que ao retornar para o catálogo todos os jogos passem a exibir `✔️ Offline`.
- **Barra de Progresso Visual de 0% a 100% (`setGameLoadingProgress` no `src/app.js`):** Na tela de jogo (`game.html`), durante a execução de `loadPyodideEngine()`, um componente dedicado exibe o progresso percentual (10% -> 25% -> 50% -> 70% -> 88% -> 95% -> 100%) com trilha animada neon e texto descritivo de cada estágio (download de scripts, compilação WebAssembly, injeção dos módulos Python no FS virtual e importação da ponte de regras).
- **Menu Flutuante Expansível de Instalação (`setupInstallFabMenu` no `src/app.js`):** Os botões de PWA e APK ficam compactados em um FAB trigger (`#install-fab-trigger`) no canto inferior esquerdo. Ao ser acionado, expande o menu com animação suave e suporte a fechamento ao clicar fora, teclar `Escape` ou interagir com uma opção.
- Sistema de Logs em Tempo de Execução (`Logger` no `src/app.js`): armazena até 300 eventos estruturados em memória (`window.AppLogger.getLogs()` ou `window.getAppLogs()`) com níveis `INFO`, `WARN`, `ERROR` e `DEBUG`, formatados com timestamp e estilo no console para facilitar diagnósticos remotos e auditorias de inicialização.
- O `service-worker.js` usa caches versionados (`joga-junto-shell-v40` e `joga-junto-runtime-v1`). Incremente o nome do shell quando alterar os arquivos essenciais do app. A instalação utiliza `Promise.allSettled` para garantir resiliência caso algum ativo estático falhe.

## PWA e cache

A primeira partida precisa de internet para carregar o runtime Pyodide e armazená-lo no cache. O service worker mantém o catálogo e a página compartilhada de jogos disponíveis offline; os parâmetros da URL identificam o jogo sem exigir páginas HTML duplicadas. Em visitas seguintes, os arquivos do app e o runtime podem ser carregados offline. A instalação e os service workers requerem HTTPS ou localhost.

Os nomes dos jogadores ficam no armazenamento local do navegador e podem ser removidos pelo botão **Limpar nomes**, que restaura os nomes padrão. As partidas são locais, entre duas pessoas no mesmo dispositivo. **Nova partida** mantém o placar acumulado; **Reiniciar jogo** apaga os pontos do jogo atual e inicia uma nova partida com X.

## Empacotamento Android (Capacitor) e Pipeline CI/CD no GitHub Actions

O projeto utiliza o **Capacitor 7** para empacotar a aplicação web e seus módulos Python como um aplicativo nativo Android (`.apk`), fornecendo execução em tela cheia, retenção local de dados isolada e suporte total ao modo offline.

```mermaid
flowchart TD
    subgraph Trigger["1. Gatilho do Pipeline"]
        A1["Git Push (main / master)"]
        A2["Disparo Manual (workflow_dispatch)"]
    end

    subgraph Provisioning["2. Ambiente do Runner (Ubuntu Latest)"]
        B1["Checkout do Repositório (actions/checkout@v4)"]
        B2["Configuração Java JDK 21 (Temurin)"]
        B3["Configuração Node.js 20 & npm install"]
        B4["Instalação do Python + Pillow"]
    end

    subgraph AssetsAndBundle["3. Assets & Bundle Web"]
        C1["python generate_icons.py<br/>(Gera PNGs 512, 192 e apple-touch)"]
        C2["npm run prepare-www<br/>(Copia HTML, CSS, JS, Python e Assets para www/)"]
        C3["@capacitor/assets generate<br/>(Gera mipmaps nativos no res/ do Android)"]
        C4["npx cap sync android<br/>(Sincroniza bundle web com projeto nativo)"]
    end

    subgraph Compilation["4. Compilação Nativa"]
        D1["chmod +x android/gradlew"]
        D2["./gradlew assembleDebug --no-daemon<br/>(Compila APK nativo)"]
        D3["Renomeia APK para jogos-de-papel.apk"]
    end

    subgraph Distribution["5. Distribuição e Entrega"]
        E1["actions/upload-artifact@v4<br/>(Artefato temporário por 30 dias)"]
        E2["softprops/action-gh-release@v2<br/>(Release pública no GitHub com binário)"]
        E3["In-App Updater (updater.js)<br/>(Detecta nova versão via version.json)"]
    end

    Trigger --> Provisioning
    Provisioning --> AssetsAndBundle
    AssetsAndBundle --> Compilation
    Compilation --> Distribution
```

---

### 1. Etapas Detalhadas do Workflow (`.github/workflows/build-apk.yml`)

1. **Gatilhos de Execução:**
   - **Automático:** A cada `push` nas branches principais (`main` ou `master`).
   - **Manual:** Via `workflow_dispatch` na aba *Actions* do GitHub, permitindo gerar o APK sob demanda sem realizar novos commits.

2. **Provisionamento do Runner (`ubuntu-latest`):**
   - **Java JDK 21 (Temurin) & Gradle Cache:** Configurado via `actions/setup-java@v4` e `gradle/actions/setup-gradle@v4`, persistindo caches de dependências Maven e wrapper para evitar bloqueios de taxa (*HTTP 429 Too Many Requests*).
   - **Node.js 20:** Configurado via `actions/setup-node@v4` para execução do CLI do Capacitor.
   - **Python 3 & Pillow:** Instalado no runner para gerar dinamicamente os ícones rasterizados de alta fidelidade antes da compilação.

3. **Geração Automatizada de Ícones e Mipmaps:**
   - O script `generate_icons.py` cria `assets/icon-512.png`, `assets/icon-192.png` e `assets/apple-touch-icon.png` a partir da geometria vetorial original.
   - O comando `npx @capacitor/assets generate --android --assetPath assets` injeta automaticamente os ícones de launcher adaptativos em todas as densidades nativas do Android (`mipmap-mdpi`, `hdpi`, `xhdpi`, `xxhdpi`, `xxxhdpi` em `android/app/src/main/res/`).

4. **Preparação do Bundle Web (`npm run prepare-www`):**
   - Copia de forma limpa e isolada os arquivos essenciais para o diretório `www/`:
     - `index.html`, `game.html`, `manifest.webmanifest`, `service-worker.js`, `version.json`
     - Diretório de estilos e scripts (`src/`) e regras Python (`src/games/`)
     - Diretório de mídias e ícones (`assets/`)

5. **Sincronização com o Capacitor (`cap sync android`):**
   - Cria o projeto nativo Android caso ainda não exista (`npx cap add android`).
   - Atualiza a pasta `android/app/src/main/assets/public/` com o conteúdo recente de `www/` e sincroniza plugins nativos.

6. **Compilação Gradle:**
   - Garante permissões de execução para o script wrapper (`chmod +x android/gradlew`).
   - Executa a compilação via Gradle em modo Debug: `./gradlew assembleDebug --no-daemon`.
   - Gera o arquivo `.apk` em `android/app/build/outputs/apk/debug/app-debug.apk` e o renomeia para `release-apk/jogos-de-papel.apk`.

7. **Publicação e Disponibilização:**
   - **GitHub Artifacts:** Salva o binário na aba Actions por até 30 dias para download interno e inspeção.
   - **GitHub Releases:** Cria ou atualiza a release pública com a tag correspondente (`v1.0.5`), anexando o arquivo `jogos-de-papel.apk` com download direto pelo endpoint `releases/latest/download/jogos-de-papel.apk`.

---

### 2. Configurações do Capacitor (`capacitor.config.json`)

O arquivo de configuração define as propriedades de tempo de execução nativas:

```json
{
  "appId": "com.jogosdepapel.app",
  "appName": "Jogos de Papel",
  "webDir": "www",
  "bundledWebRuntime": false,
  "server": {
    "androidScheme": "https"
  },
  "android": {
    "allowMixedContent": true,
    "captureInput": true,
    "backgroundColor": "#101522"
  }
}
```

* **`appId` (`com.jogosdepapel.app`):** Identificador exclusivo do pacote no Android.
* **`webDir` (`www`):** Pasta contendo o bundle web preparado pelo script `prepare-www`.
* **`androidScheme` (`https`):** Força o carregamento da WebView interna via esquema HTTPS seguro (`https://localhost`), garantindo total compatibilidade com Service Workers, IndexedDB, Web Cryptography e chamadas ao Pyodide.
* **`backgroundColor` (`#101522`):** Evita flash branco durante o carregamento inicial da WebView antes da renderização do CSS.

### 3. Integração com o Botão Voltar Nativo (Hardware Back Button)
O app integra o plugin `@capacitor/app` (`App.addListener('backButton')`) para replicar o comportamento nativo do Android:
- **Diálogos Abertos:** Se houver modais abertos (como confirmação de reinício ou atualização), pressionar voltar fecha o diálogo.
- **Tela de Jogo (`game.html`):** Pressionar voltar retorna à tela inicial de seleção de jogos.
- **Tela Inicial (`index.html`):** Pressionar voltar duas vezes em até 2 segundos encerra o aplicativo (`App.exitApp()`), exibindo aviso tátil amigável contra fechamento acidental.

---

### 3. Compilação Local Alternativa (Desenvolvimento)

Caso possua o **Android Studio** ou o **Java JDK 17+** e o **Android SDK** instalados na sua máquina de desenvolvimento:

```powershell
# 1. Instalar dependências e preparar www
npm install
npm run build

# 2. Abrir no Android Studio (para rodar em emulador ou dispositivo físico)
npx cap open android

# 3. Ou compilar diretamente pelo terminal via Gradle Wrapper
cd android
.\gradlew.bat assembleDebug
```

O arquivo gerado localmente estará em `android/app/build/outputs/apk/debug/app-debug.apk`.

---

### 4. Sistema de Atualização In-App (In-App Updater)

O aplicativo conta com verificação e download contínuo de novas versões sem intermediação obrigatória de lojas de aplicativos:

1. **Manifesto Público (`version.json`):**
   ```json
   {
     "version": "1.0.5",
     "versionCode": 1,
     "apkUrl": "https://github.com/JBSilvaDev/retro-jogos/releases/latest/download/jogos-de-papel.apk",
     "minRequiredVersion": "1.0.5",
     "releaseNotes": "Versão inicial com Jogo da Velha, Complete os Quadrados, Forca e Corrida das Casas.",
     "publishedAt": "2026-12-09T00:00:00Z"
   }
   ```
2. **Ciclo de Verificação e Download (`src/updater.js`):**
   - A cada inicialização, o script consulta `version.json` com `cache: "no-store"`.
   - Compara a versão retornada com `CURRENT_APP_VERSION`.
   - Se houver versão mais recente, um diálogo modal é apresentado ao usuário destacando as notas da versão, instruções explícitas para desinstalar a versão legada (evitando conflitos de assinatura/keystore entre builds do CI) e o botão direto para baixar e instalar o novo `.apk`.
   - Ao acionar o botão **Baixar APK** na barra de instalação, um modal instrutivo contextualiza o usuário sobre o processo de substituição limpa do aplicativo no dispositivo.

## Testes

```powershell
python -m unittest discover -s tests
```
