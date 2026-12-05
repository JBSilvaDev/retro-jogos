# Guia técnico

## Arquitetura

Aplicação estática sem backend de aplicação. A interface é feita em HTML, CSS e JavaScript; as regras são modeladas por classes Python no pacote `src/games/` e executadas no navegador pelo Pyodide.

- `index.html`: estrutura e telas.
- `src/app.js`: inicialização do Pyodide, catálogo `gameCatalog` e renderização automática dos cards.
- `src/games/base.py`: comportamento compartilhado entre jogos.
- `src/games/tic_tac_toe.py`: estado e regras do Jogo da velha.
- `src/games/dots_and_boxes.py`: estado e regras de Complete os quadrados; a grade aceita 4×4 a 8×8 pontos (3×3 a 7×7 quadros).
- `src/games/__init__.py`: interface pública e fábrica de jogos, mantendo os métodos usados pela interface e pelos testes.
- `src/styles.css`: layout responsivo.
- `service-worker.js` e `manifest.webmanifest`: instalação PWA e cache offline.
- `tests/test_games.py`: testes das regras Python.

O carregamento no navegador busca cada módulo Python separadamente e instala o pacote no sistema de arquivos virtual do Pyodide. O service worker inclui todos os módulos no cache do app para preservar o uso offline.

Para adicionar um jogo, registre seus dados em `gameCatalog` no `src/app.js`; o card, o botão **Jogar** e o contador são gerados automaticamente. Controles de tamanho definidos em `sizeControl` aparecem na tela do jogo, não no card; somem durante a partida e não voltam em **Nova partida**. Ficam disponíveis ao abrir um jogo ainda não iniciado ou depois de **Reiniciar jogo**. Os dois botões ficam disponíveis para todos os jogos: **Nova partida** preserva o placar e alterna quem começa; **Reiniciar jogo** zera o placar do jogo atual e reinicia com X, após confirmação personalizada quando há progresso ou pontos. Também é necessário implementar as regras no pacote `src/games/`, registrar o jogo na fábrica Python e incluir o módulo em `GAME_MODULES` e na lista do service worker.

## Dependências e recursos externos

O motor Python é carregado no navegador pelo Pyodide 0.27.7, servido pelo CDN jsDelivr. A interface também carrega as fontes DM Sans e Space Grotesk do Google Fonts; se elas não estiverem disponíveis, o navegador usa fontes alternativas. Não há etapa de build nem dependências npm.

## Execução local

Use Python para servir os arquivos estáticos em localhost:

```powershell
python -m http.server 8000
```

Abra `http://localhost:8000`. Esse servidor serve arquivos; não executa lógica de backend. `file://` não oferece o contexto necessário para service workers.

## Publicação no Firebase Hosting

Site publicado: [Jogos de Papel](https://jogosdepapel.web.app/).

O `firebase.json` publica os arquivos do site a partir da raiz do projeto, excluindo documentação e testes. Os cabeçalhos `Cache-Control: no-cache` permitem que o navegador verifique atualizações do app e do service worker. Não há rewrite de rotas: este app é estático e usa apenas `index.html`.

Confirme que o projeto padrão em `.firebaserc` corresponde ao projeto Firebase desejado, autentique o Firebase CLI e publique:

```powershell
firebase login
firebase deploy --only hosting
```

O Firebase Hosting fornece HTTPS, necessário para instalação do PWA e service workers fora de `localhost`.

## PWA e cache

A primeira visita precisa de internet para carregar o runtime Pyodide e armazená-lo no cache. Em visitas seguintes, os arquivos do app e o runtime podem ser carregados offline. A instalação e os service workers requerem HTTPS ou localhost.

Os nomes dos jogadores ficam no armazenamento local do navegador e podem ser removidos pelo botão **Limpar nomes**, que restaura os nomes padrão. As partidas são locais, entre duas pessoas no mesmo dispositivo. **Nova partida** mantém o placar acumulado; **Reiniciar jogo** apaga os pontos do jogo atual e inicia uma nova partida com X.

## Testes

```powershell
python -m unittest discover -s tests
```
