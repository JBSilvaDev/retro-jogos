# Guia técnico

## Arquitetura

Aplicação estática sem backend de aplicação. A interface é feita em HTML, CSS e JavaScript; as regras são modeladas por classes Python no pacote `src/games/` e executadas no navegador pelo Pyodide.

- `index.html`: catálogo e tela inicial.
- `game.html`: página compartilhada de jogo; o parâmetro `game` da URL identifica qual jogo abrir.
- `src/app.js`: catálogo `gameCatalog`, renderização automática dos cards e inicialização contextual da página. O Pyodide só é carregado na página do jogo.
- `src/games/base.py`: comportamento compartilhado entre jogos.
- `src/games/tic_tac_toe.py`: estado e regras do Jogo da velha.
- `src/games/dots_and_boxes.py`: estado e regras de Complete os quadrados; a grade aceita 4×4 a 8×8 pontos (3×3 a 7×7 quadros).
- `src/games/hangman.py`: fases, validação de palavras/letras e regras de vitória do Jogo da forca.
- `src/games/board_race.py`: estado, rolagem do dado, efeitos de casas e vitória da Corrida das Casas.
- `src/games/__init__.py`: interface pública e fábrica de jogos, mantendo os métodos usados pela interface e pelos testes.
- `src/styles.css`: sistema de design com tokens CSS, paleta Dark Arcade / Bento grid, efeitos glassmorphism, micro-interações táteis e responsividade adaptativa para mobile, tablet e desktop.
- `src/updater.js`: verificação de atualizações do app via `version.json` e acionador de download do APK no mobile.
- `version.json`: manifesto de versão e endpoint do binário `.apk` atualizado.
- `capacitor.config.json` e `package.json`: configuração de empacotamento nativo Android com Capacitor.
- `service-worker.js` e `manifest.webmanifest`: instalação PWA e cache offline.
- `tests/test_games.py`: testes das regras Python.

O carregamento no navegador busca cada módulo Python separadamente e instala o pacote no sistema de arquivos virtual do Pyodide. O service worker inclui todos os módulos no cache do app para preservar o uso offline.

Os cards apontam para URLs como `game.html?game=tic-tac-toe`, `game.html?game=dots-and-boxes`, `game.html?game=hangman` e `game.html?game=board-race`. Para adicionar um jogo, registre seus dados em `gameCatalog` no `src/app.js`; o card, a URL e o contador são gerados automaticamente. Controles de tamanho definidos em `sizeControl` aparecem na tela do jogo, não no card; somem durante a partida e não voltam em **Nova partida**. Ficam disponíveis ao abrir um jogo ainda não iniciado ou depois de **Reiniciar jogo**. Os dois botões ficam disponíveis para todos os jogos: **Nova partida** preserva o placar e alterna quem começa; na forca, alterna quem escolhe a palavra e quem adivinha. **Reiniciar jogo** zera o placar do jogo atual e reinicia com X, após confirmação personalizada quando há progresso ou pontos. Também é necessário implementar as regras no pacote `src/games/`, registrar o jogo na fábrica Python e incluir o módulo em `GAME_MODULES` e na lista do service worker.

Na Corrida das Casas, X e O avançam por uma trilha serpentina de 50 casas, usando um dado de seis faces. Chegar ou passar da casa 50 encerra a partida com vitória. Algumas casas avançam ou recuam o jogador, fazem perder a próxima vez, concedem uma nova rolagem ou o levam ao início ou a uma casa indicada. Efeitos ativam apenas na casa em que o dado para; deslocamentos causados por um efeito não acionam outros efeitos.

A interface mostra uma trilha fortemente inclinada em perspectiva frontal, com relevo e base sombreada. A projeção é recalculada a partir da posição média dos jogadores: a casa ocupada mantém tamanho de primeiro plano, enquanto as seguintes encolhem à distância, dando a impressão de que a trilha avança sob os mascotes. O zoom se adapta para manter os dois visíveis; casas antigas saem do enquadramento, e a área fixa do tabuleiro continua alinhada enquanto a cena se move. Placas em escala de perspectiva identificam os efeitos das casas especiais, mas o texto só aparece quando um mascote para nela ou quando a placa ou casa é ativada; a câmera então aproxima o trecho selecionado. Árvores, arbustos, cabanas e uma barragem são desenhados como SVGs locais e acompanham a paisagem da trilha, complementada por relevos ao fundo. A visão normal revela seis casas além do mascote mais avançado. Mouse, toque e setas do teclado permitem arrastar a câmera e revelar outras casas sem barras de rolagem; ao terminar o arrasto, a perspectiva é recalculada ao redor do trecho explorado para manter as casas legíveis, e a rolagem do dado retoma o acompanhamento dos jogadores. O foco do dado é removido antes de ocultá-lo para que a rolagem não mova a página. O dado flutuante permanece acessível sem rolar a página; ao acioná-lo, ele primeiro se expande até o centro como um cubo 3D e então gira por 2,6 segundos até a face sorteada, revela o resultado e desaparece antes de os mascotes saltarem casa por casa. O movimento pausa nos efeitos, respeita a preferência por movimento reduzido e não carrega imagens externas.

Na forca, o estado Python controla a escolha secreta da palavra, a troca do dispositivo e os palpites. A interface oferece o teclado virtual para palpites de letras e um campo de texto apenas para tentar a palavra completa. A palavra aceita de 3 a 32 letras; letras acentuadas são comparadas sem diferenciar acentos. Cada letra incorreta adiciona um erro até o limite de seis; errar a palavra completa aplica imediatamente os seis erros. Ao perder, a forca some e uma cena animada do bonequinho no caixão aparece no centro da tela por cerca de cinco segundos. O placar vai para quem adivinha ao revelar a palavra, ou para quem a escolheu quando o boneco é completado.

## Dependências e recursos externos

O motor Python é carregado no navegador pelo Pyodide 0.27.7, servido pelo CDN jsDelivr. A interface também carrega as fontes DM Sans e Space Grotesk do Google Fonts; se elas não estiverem disponíveis, o navegador usa fontes alternativas. Não há etapa de build nem dependências npm.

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

## PWA e cache

A primeira partida precisa de internet para carregar o runtime Pyodide e armazená-lo no cache. O service worker mantém o catálogo e a página compartilhada de jogos disponíveis offline; os parâmetros da URL identificam o jogo sem exigir páginas HTML duplicadas. Em visitas seguintes, os arquivos do app e o runtime podem ser carregados offline. A instalação e os service workers requerem HTTPS ou localhost.

Os nomes dos jogadores ficam no armazenamento local do navegador e podem ser removidos pelo botão **Limpar nomes**, que restaura os nomes padrão. As partidas são locais, entre duas pessoas no mesmo dispositivo. **Nova partida** mantém o placar acumulado; **Reiniciar jogo** apaga os pontos do jogo atual e inicia uma nova partida com X.

## Empacotamento Android (Capacitor) e Gerenciamento de Atualizações

O projeto utiliza o **Capacitor** para empacotar a aplicação web/PWA como um aplicativo Android nativo (`.apk`), garantindo armazenamento isolado dos saves e execução em tela cheia.

### 1. Compilação e Publicação Automática via GitHub Releases (100% Nuvem)

O workflow `.github/workflows/build-apk.yml` compila e publica o `.apk` automaticamente:

1. Faça o push do seu código para o GitHub (`git push origin main` ou `master`).
2. O GitHub Actions compilará o aplicativo e criará um **Release Público** no repositório.
3. O download direto do APK fica disponível na URL pública:
   `https://github.com/JBSilvaDev/retro-jogos/releases/latest/download/jogos-de-papel.apk`
4. O botão no site mobile e as notificações de atualização apontam automaticamente para esse link direto, sem necessidade de hospedagem manual de arquivos pesados no Firebase.

### 2. Compilação Local (Opcional)

Caso prefira compilar na sua própria máquina com Android Studio ou Gradle:

```powershell
npm install
npx cap add android
npx cap sync android
npx cap open android # ou cd android && ./gradlew assembleDebug
```

### 3. Distribuição e Atualização Automática (In-App Updater)

- O arquivo `version.json` na raiz do site hospeda a versão mais recente e a URL de download do `.apk`.
- Quando uma nova versão é lançada, basta atualizar o número de versão em `version.json` e colocar o novo `.apk` no diretório público ou Firebase Hosting (ex: `/downloads/jogos-de-papel.apk`).
- O script `src/updater.js` consulta `version.json` a cada inicialização e abre automaticamente o diálogo modal de atualização caso uma versão superior seja detectada, permitindo que o usuário baixe o APK atualizado sem complicações.

## Testes

```powershell
python -m unittest discover -s tests
```
