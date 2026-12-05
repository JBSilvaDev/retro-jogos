# Guia técnico

## Arquitetura

Aplicação estática sem backend de aplicação. A interface é feita em HTML, CSS e JavaScript; as regras são modeladas por classes Python no pacote `src/games/` e executadas no navegador pelo Pyodide.

- `index.html`: estrutura e telas.
- `src/app.js`: inicialização do Pyodide, renderização e interação.
- `src/games/base.py`: comportamento compartilhado entre jogos.
- `src/games/tic_tac_toe.py`: estado e regras do Jogo da velha.
- `src/games/dots_and_boxes.py`: estado e regras de Complete os quadrados; a grade aceita 4×4 a 8×8 pontos (3×3 a 7×7 quadros).
- `src/games/__init__.py`: interface pública e fábrica de jogos, mantendo os métodos usados pela interface e pelos testes.
- `src/styles.css`: layout responsivo.
- `service-worker.js` e `manifest.webmanifest`: instalação PWA e cache offline.
- `tests/test_games.py`: testes das regras Python.

O carregamento no navegador busca cada módulo Python separadamente e instala o pacote no sistema de arquivos virtual do Pyodide. O service worker inclui todos os módulos no cache do app para preservar o uso offline.

## Dependências e recursos externos

O motor Python é carregado no navegador pelo Pyodide 0.27.7, servido pelo CDN jsDelivr. A interface também carrega as fontes DM Sans e Space Grotesk do Google Fonts; se elas não estiverem disponíveis, o navegador usa fontes alternativas. Não há etapa de build nem dependências npm.

## Execução local

Use Python para servir os arquivos estáticos em localhost:

```powershell
python -m http.server 8000
```

Abra `http://localhost:8000`. Esse servidor serve arquivos; não executa lógica de backend. `file://` não oferece o contexto necessário para service workers.

## Publicação no Firebase Hosting

O `firebase.json` publica os arquivos do site a partir da raiz do projeto, excluindo documentação e testes. Os cabeçalhos `Cache-Control: no-cache` permitem que o navegador verifique atualizações do app e do service worker. Não há rewrite de rotas: este app é estático e usa apenas `index.html`.

Confirme que o projeto padrão em `.firebaserc` corresponde ao projeto Firebase desejado, autentique o Firebase CLI e publique:

```powershell
firebase login
firebase deploy --only hosting
```

O Firebase Hosting fornece HTTPS, necessário para instalação do PWA e service workers fora de `localhost`.

## PWA e cache

A primeira visita precisa de internet para carregar o runtime Pyodide e armazená-lo no cache. Em visitas seguintes, os arquivos do app e o runtime podem ser carregados offline. A instalação e os service workers requerem HTTPS ou localhost.

Os nomes dos jogadores ficam no armazenamento local do navegador e podem ser removidos pelo botão **Limpar nomes**, que restaura os nomes padrão. Na conexão online, o criador envia o nome de X no convite e o segundo jogador envia o nome de O na resposta. O reinício alterna o marcador inicial entre X e O e sincroniza o estado com o adversário.

Fechar a janela de conexão limpa os campos de códigos e encerra uma negociação que ainda não conectou. O fechamento automático após conectar limpa os campos, mas preserva o DataChannel ativo.

## Multiplayer WebRTC

A conexão usa WebRTC DataChannel e troca manual de oferta/resposta. Os dados SDP e metadados são compactados com a API Compression Streams (`deflate`) e codificados em Base64 URL-safe, reduzindo o tamanho sem depender de bibliotecas ou servidores. Códigos JSON de versões anteriores continuam aceitos. A compressão não transforma a negociação em um código curto; isso exigiria sinalização remota.

O botão de copiar tenta a Clipboard API e usa `document.execCommand("copy")` como alternativa para navegadores que a bloqueiam. Para multiplayer em outros dispositivos, sirva o site por HTTPS com certificado confiável. `http://192.168.x.x` não é um contexto seguro e pode impedir WebRTC; `localhost` é uma exceção para desenvolvimento no próprio aparelho. O app mostra um aviso quando detecta uma origem insegura.

O navegador usa o serviço STUN público `stun.l.google.com:19302` para descobrir candidatos de rede; nenhum servidor de aplicação ou sinalização recebe o estado do jogo. O endereço IP público é usado na negociação WebRTC. Sem um servidor TURN, firewalls, VPNs e alguns tipos de NAT podem impedir a conexão mesmo quando ambos os aparelhos usam HTTPS. Ambos os jogadores precisam de internet.

## Testes

```powershell
python -m unittest discover -s tests
```
