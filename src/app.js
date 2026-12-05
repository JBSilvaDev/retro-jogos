const PYODIDE_VERSION = "0.27.7";
const STORAGE_KEY = "joga-junto-scores";
const PLAYER_NAMES_KEY = "joga-junto-player-names";
const CONNECTION_CODE_PREFIX = "JJ1:";
const GAME_MODULES = ["__init__.py", "base.py", "tic_tac_toe.py", "dots_and_boxes.py"];
const defaultPlayerNames = { X: "Jogador X", O: "Jogador O" };
const gameNames = {
  "tic-tac-toe": "Jogo da velha",
  "dots-and-boxes": "Complete os quadrados",
};

const elements = {
  home: document.querySelector("#home-screen"),
  game: document.querySelector("#game-screen"),
  board: document.querySelector("#board"),
  boardScroll: document.querySelector(".board-scroll"),
  title: document.querySelector("#game-title"),
  gameEyebrow: document.querySelector("#game-eyebrow"),
  message: document.querySelector("#game-message"),
  status: document.querySelector("#connection-status"),
  scoreX: document.querySelector("#score-x"),
  scoreO: document.querySelector("#score-o"),
  playerXName: document.querySelector("#player-x-name"),
  playerOName: document.querySelector("#player-o-name"),
  toast: document.querySelector("#toast"),
  install: document.querySelector("#install-button"),
  onlineDialog: document.querySelector("#online-dialog"),
  onlineInstructions: document.querySelector("#online-instructions"),
  onlineOptions: document.querySelector("#online-options"),
  hostPanel: document.querySelector("#host-panel"),
  guestPanel: document.querySelector("#guest-panel"),
  onlineError: document.querySelector("#online-error"),
  onlineCopyStatus: document.querySelector("#online-copy-status"),
};

const peerConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

let pyodide;
let currentGame;
let installPrompt;
let toastTimer;
let peerConnection;
let dataChannel;
let onlineRole;
let onlineGameKind;
let onlineBoardSize = 3;
let onlineGame = false;
let scores = loadScores();
let playerNames = loadPlayerNames();

elements.playerXName.value = playerNames.X;
elements.playerOName.value = playerNames.O;

function loadScores() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      "tic-tac-toe": stored["tic-tac-toe"] || { X: 0, O: 0 },
      "dots-and-boxes": stored["dots-and-boxes"] || { X: 0, O: 0 },
    };
  } catch (error) {
    console.error("Não foi possível carregar o placar salvo:", error);
    showToast("O placar salvo não pôde ser carregado; a partida começará com zero pontos.");
    return {
      "tic-tac-toe": { X: 0, O: 0 },
      "dots-and-boxes": { X: 0, O: 0 },
    };
  }
}

function saveScores() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
  } catch (error) {
    console.error("Não foi possível salvar o placar:", error);
    showToast("A partida continua, mas o placar não pôde ser salvo neste dispositivo.");
  }
}

function normalizePlayerName(value, fallback) {
  return String(value || "").trim().slice(0, 20) || fallback;
}

function loadPlayerNames() {
  try {
    const stored = JSON.parse(localStorage.getItem(PLAYER_NAMES_KEY) || "{}");
    return {
      X: normalizePlayerName(stored.X, defaultPlayerNames.X),
      O: normalizePlayerName(stored.O, defaultPlayerNames.O),
    };
  } catch (error) {
    console.error("Não foi possível carregar os nomes salvos:", error);
    return { ...defaultPlayerNames };
  }
}

function savePlayerNames() {
  try {
    localStorage.setItem(PLAYER_NAMES_KEY, JSON.stringify(playerNames));
  } catch (error) {
    console.error("Não foi possível salvar os nomes:", error);
    showToast("Os nomes não puderam ser salvos neste dispositivo.");
  }
}

function setPlayerNames(names) {
  playerNames = {
    X: normalizePlayerName(names.X, defaultPlayerNames.X),
    O: normalizePlayerName(names.O, defaultPlayerNames.O),
  };
  elements.playerXName.value = playerNames.X;
  elements.playerOName.value = playerNames.O;
  savePlayerNames();
}

function clearPlayerNames() {
  try {
    localStorage.removeItem(PLAYER_NAMES_KEY);
  } catch (error) {
    console.error("Não foi possível limpar os nomes salvos:", error);
    showToast("Não foi possível limpar os nomes neste dispositivo.");
    return;
  }
  playerNames = { ...defaultPlayerNames };
  elements.playerXName.value = playerNames.X;
  elements.playerOName.value = playerNames.O;
  showToast("Nomes personalizados removidos.");
}

function getPlayerName(mark) {
  return playerNames[mark] || defaultPlayerNames[mark];
}

function setStatus(message, state = "") {
  elements.status.textContent = message;
  elements.status.classList.toggle("status-error", state === "error");
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    elements.toast.hidden = true;
  }, 2800);
}

function newGame(kind, size = 3, startingPlayer = "X") {
  if (!pyodide) {
    showToast("Os jogos ainda estão carregando.");
    return;
  }
  currentGame = JSON.parse(pyodide.globals.get("create_game_json")(kind, size, startingPlayer));
  currentGame.player_names = { ...playerNames };
  elements.title.textContent = gameNames[kind];
  elements.gameEyebrow.textContent = onlineGame ? "DUELO ONLINE" : "DUELO LOCAL";
  elements.home.hidden = true;
  elements.game.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
  renderGame();
}

function restartGame() {
  if (!currentGame) return;
  if (onlineGame && onlineRole !== "host") {
    showToast("Só quem criou a partida pode reiniciá-la.");
    return;
  }
  const startingPlayer = currentGame.starting_player === "X" ? "O" : "X";
  newGame(currentGame.kind, currentGame.columns || 3, startingPlayer);
  showToast(`${getPlayerName(startingPlayer)} começa a nova partida.`);
  if (onlineGame) sendCurrentGame();
}

function playerForRole() {
  return onlineRole === "host" ? "X" : "O";
}

function canPlayOnline() {
  if (!onlineGame) return true;
  return dataChannel?.readyState === "open" && currentGame.current_player === playerForRole();
}

function playMove(move) {
  if (!canPlayOnline()) {
    showToast(dataChannel?.readyState === "open" ? "Agora é a vez do outro jogador." : "A conexão com o outro jogador foi perdida.");
    return;
  }
  try {
    const previousWinner = currentGame.winner;
    currentGame = JSON.parse(
      pyodide.globals.get("apply_move_json")(
        JSON.stringify(currentGame),
        JSON.stringify(move),
      ),
    );
    recordWinner(previousWinner, currentGame.winner);
    renderGame();
    if (onlineGame) sendCurrentGame();
  } catch (error) {
    showToast(error.message || "Não foi possível fazer essa jogada.");
  }
}

function recordWinner(previousWinner, winner) {
  if (!previousWinner && winner && winner !== "draw") {
    scores[currentGame.kind][winner] += 1;
    saveScores();
  }
}

function renderGame() {
  const isTicTacToe = currentGame.kind === "tic-tac-toe";
  elements.board.replaceChildren();
  elements.board.className = `board ${isTicTacToe ? "board-tic" : "board-dots"}`;
  elements.board.setAttribute("aria-label", gameNames[currentGame.kind]);

  if (isTicTacToe) renderTicTacToe();
  else renderDotsAndBoxes();

  elements.scoreX.textContent = scores[currentGame.kind].X;
  elements.scoreO.textContent = scores[currentGame.kind].O;
  document.querySelector(".player-x .player-label").textContent = getPlayerName("X");
  document.querySelector(".player-o .player-label").textContent = getPlayerName("O");
  for (const mark of ["X", "O"]) {
    const playerRow = document.querySelector(`.player-${mark.toLowerCase()}`);
    const isTurn = currentGame.current_player === mark && !currentGame.winner && !currentGame.draw;
    playerRow.classList.toggle("is-turn", isTurn);
    playerRow.setAttribute("aria-label", `${getPlayerName(mark)}${isTurn ? ", jogada pendente" : ""}`);
  }
  elements.message.textContent = getGameMessage();
  const turnHint = onlineGame
    ? `Você joga como ${getPlayerName(playerForRole())}${onlineRole === "host" ? " e pode reiniciar a partida." : "."}`
    : "Passe o dispositivo para o próximo jogador.";
  document.querySelector(".turn-hint").textContent = currentGame.kind === "dots-and-boxes" && currentGame.columns >= 7
    ? `${turnHint} Deslize o tabuleiro para ver tudo.`
    : turnHint;
  document.querySelector("#restart-button").disabled = onlineGame && onlineRole !== "host";
}

function renderTicTacToe() {
  const winningCells = new Set(currentGame.winning_line || []);
  currentGame.board.forEach((mark, index) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = `tic-cell${mark ? ` mark-${mark.toLowerCase()}` : ""}${winningCells.has(index) ? " winning-cell" : ""}`;
    cell.textContent = mark || "";
    cell.disabled = Boolean(mark || currentGame.winner || currentGame.draw || !canPlayOnline());
    cell.setAttribute("aria-label", `Casa ${index + 1}${mark ? `, ${mark}` : ", vazia"}`);
    cell.addEventListener("click", () => playMove({ index }));
    elements.board.append(cell);
  });

  if (currentGame.winning_line) {
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    const line = document.createElementNS(namespace, "line");
    const [first, last] = [currentGame.winning_line[0], currentGame.winning_line[2]];
    const position = (index) => ({
      x: (index % 3) * 100 + 50,
      y: Math.floor(index / 3) * 100 + 50,
    });
    const start = position(first);
    const end = position(last);
    svg.setAttribute("class", "winning-line");
    svg.setAttribute("viewBox", "0 0 300 300");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    line.setAttribute("x1", start.x);
    line.setAttribute("y1", start.y);
    line.setAttribute("x2", end.x);
    line.setAttribute("y2", end.y);
    svg.append(line);
    elements.board.append(svg);
  }
}

function renderDotsAndBoxes() {
  const { rows, columns, horizontal, vertical, owners } = currentGame;
  elements.board.style.setProperty("--columns", columns);
  elements.board.style.setProperty("--board-min-width", `${(columns * 2 + 1) * 26}px`);
  elements.boardScroll.classList.toggle("board-scroll-large", columns >= 7);
  for (let row = 0; row <= rows * 2; row += 1) {
    for (let column = 0; column <= columns * 2; column += 1) {
      const isDot = row % 2 === 0 && column % 2 === 0;
      if (isDot) {
        const dot = document.createElement("span");
        dot.className = "dot";
        dot.setAttribute("aria-hidden", "true");
        elements.board.append(dot);
        continue;
      }

      const isHorizontal = row % 2 === 0;
      const edgeRow = Math.floor(row / 2);
      const edgeColumn = Math.floor(column / 2);
      if (isHorizontal) {
        const button = createEdgeButton(
          "horizontal-edge",
          horizontal[edgeRow][edgeColumn],
          `Traço horizontal, linha ${edgeRow + 1}, coluna ${edgeColumn + 1}`,
          { orientation: "h", row: edgeRow, column: edgeColumn },
        );
        elements.board.append(button);
      } else if (column % 2 === 0) {
        const button = createEdgeButton(
          "vertical-edge",
          vertical[edgeRow][edgeColumn],
          `Traço vertical, linha ${edgeRow + 1}, coluna ${edgeColumn + 1}`,
          { orientation: "v", row: edgeRow, column: edgeColumn },
        );
        elements.board.append(button);
      } else {
        const boxRow = edgeRow;
        const boxColumn = edgeColumn;
        const owner = owners[boxRow][boxColumn];
        const box = document.createElement("span");
        box.className = `box-cell${owner ? ` owner-${owner.toLowerCase()}` : ""}`;
        box.textContent = owner || "";
        box.setAttribute("aria-label", owner ? `Quadrado do jogador ${owner}` : "Quadrado vazio");
        elements.board.append(box);
      }
    }
  }
}

function createEdgeButton(className, used, label, move) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `${className}${used ? " edge-used" : ""}`;
  button.disabled = Boolean(used || currentGame.winner || !canPlayOnline());
  button.setAttribute("aria-label", label);
  button.addEventListener("click", () => playMove(move));
  return button;
}

function getGameMessage() {
  const { current_player: player, winner, draw, kind, owners } = currentGame;
  if (winner === "draw" || draw) return "Deu velha! Que tal uma revanche?";
  if (winner) return `${getPlayerName(winner)} venceu! Que tal uma revanche?`;
  if (onlineGame && dataChannel?.readyState !== "open") return "Conexão perdida. Volte ao início para sair da partida.";
  if (onlineGame && player !== playerForRole()) return `Vez de ${getPlayerName(player)} · jogada pendente`;
  if (kind === "dots-and-boxes") {
    const score = { X: 0, O: 0 };
    owners.flat().forEach((owner) => {
      if (owner) score[owner] += 1;
    });
    const total = owners.length * owners[0].length;
    return `Vez de ${getPlayerName(player)} · ${score.X} × ${score.O} quadrados · ${total} no tabuleiro`;
  }
  return `Vez de ${getPlayerName(player)} · jogada pendente`;
}

function showOnlineError(error) {
  elements.onlineCopyStatus.hidden = true;
  elements.onlineError.textContent = error instanceof Error ? error.message : String(error);
  elements.onlineError.hidden = false;
}

function showCopySuccess() {
  elements.onlineError.hidden = true;
  elements.onlineCopyStatus.textContent = "Código copiado. Envie o texto completo ao outro jogador.";
  elements.onlineCopyStatus.hidden = false;
}

function clearPeerConnection() {
  const channel = dataChannel;
  const connection = peerConnection;
  dataChannel = undefined;
  peerConnection = undefined;
  if (channel) channel.close();
  if (connection) connection.close();
}

function resetOnlineConnection() {
  onlineGame = false;
  onlineRole = undefined;
  onlineGameKind = undefined;
  onlineBoardSize = 3;
  clearPeerConnection();
  setStatus("Pronto para jogar");
}

function clearOnlineDialogData() {
  for (const id of ["offer-code", "answer-input", "offer-input", "answer-code"]) {
    document.querySelector(`#${id}`).value = "";
  }
  elements.onlineError.textContent = "";
  elements.onlineError.hidden = true;
  elements.onlineCopyStatus.textContent = "";
  elements.onlineCopyStatus.hidden = true;
  elements.onlineInstructions.textContent = "Os dois jogadores trocam códigos de conexão. Não é preciso criar conta.";
  elements.onlineOptions.hidden = false;
  elements.hostPanel.hidden = true;
  elements.guestPanel.hidden = true;
  if (!onlineGame) resetOnlineConnection();
}

function openOnlineDialog(kind, size = 3) {
  if (!window.RTCPeerConnection) {
    showToast("Este navegador não oferece suporte a WebRTC.");
    return;
  }
  onlineGameKind = kind;
  onlineBoardSize = kind === "dots-and-boxes" ? size : 3;
  elements.onlineError.hidden = true;
  elements.onlineError.textContent = "";
  elements.onlineCopyStatus.hidden = true;
  elements.onlineCopyStatus.textContent = "";
  elements.onlineOptions.hidden = false;
  elements.hostPanel.hidden = true;
  elements.guestPanel.hidden = true;
  const secureContextWarning = window.isSecureContext
    ? ""
    : " Atenção: o site foi aberto por HTTP/IP local; alguns navegadores bloqueiam conexões WebRTC nesse contexto. Use HTTPS com certificado confiável.";
  elements.onlineInstructions.textContent = `Jogo: ${gameNames[kind]}. Troque os códigos com o outro jogador para conectar.${secureContextWarning}`;
  elements.onlineDialog.showModal();
}

function showConnectionPanel(role) {
  onlineRole = role;
  elements.onlineOptions.hidden = true;
  elements.hostPanel.hidden = role !== "host";
  elements.guestPanel.hidden = role !== "guest";
  elements.onlineError.hidden = true;
  elements.onlineCopyStatus.hidden = true;
  elements.onlineInstructions.textContent = role === "host"
    ? "Gere o convite e envie o código ao outro jogador. Depois, cole aqui a resposta dele."
    : "Cole o convite recebido, gere a resposta e envie o novo código de volta.";
}

function encodeBase64Url(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decodeBase64Url(value) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function serializeDescription(description, metadata = {}) {
  const payload = JSON.stringify({ type: description.type, sdp: description.sdp, ...metadata });
  if (!("CompressionStream" in window)) return payload;

  const compressedStream = new Blob([payload]).stream().pipeThrough(new CompressionStream("deflate"));
  const bytes = new Uint8Array(await new Response(compressedStream).arrayBuffer());
  const compactCode = `${CONNECTION_CODE_PREFIX}${encodeBase64Url(bytes)}`;
  return compactCode.length < payload.length ? compactCode : payload;
}

async function parseDescription(code, expectedType) {
  let payload = code;
  if (code.startsWith(CONNECTION_CODE_PREFIX)) {
    if (!("DecompressionStream" in window)) {
      throw new Error("Este navegador não consegue abrir códigos compactados. Atualize o navegador e tente novamente.");
    }
    try {
      const bytes = decodeBase64Url(code.slice(CONNECTION_CODE_PREFIX.length));
      const compressedStream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
      payload = await new Response(compressedStream).text();
    } catch (error) {
      throw new Error(`Não foi possível descompactar o convite: ${error.message}`);
    }
  }

  let description;
  try {
    description = JSON.parse(payload);
  } catch {
    throw new Error("Código inválido. Confira se copiou o convite ou a resposta completa.");
  }
  if (description.type !== expectedType || typeof description.sdp !== "string" || !description.sdp) {
    throw new Error("O código não é uma conexão válida. Confira se copiou o convite/resposta correto.");
  }
  return description;
}

function waitForIceGathering(connection) {
  if (connection.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      connection.removeEventListener("icegatheringstatechange", onStateChange);
      reject(new Error("A coleta de candidatos de rede demorou demais. Tente gerar o código novamente."));
    }, 30000);
    function onStateChange() {
      if (connection.iceGatheringState === "complete") {
        window.clearTimeout(timer);
        connection.removeEventListener("icegatheringstatechange", onStateChange);
        resolve();
      }
    }
    connection.addEventListener("icegatheringstatechange", onStateChange);
  });
}

function createPeerConnection() {
  const connection = new RTCPeerConnection(peerConfiguration);
  connection.addEventListener("connectionstatechange", () => {
    if (connection.connectionState !== "failed") return;
    const message = window.isSecureContext
      ? "A conexão direta falhou. No mesmo Wi-Fi, confira se os dois aparelhos estão na mesma rede e se o firewall permite WebRTC. Algumas redes exigem retransmissão TURN, que não está disponível no modo sem servidor."
      : "A conexão falhou porque o site está em HTTP por IP local, que não é um contexto seguro. Hospede o site em HTTPS com certificado confiável e gere novos códigos.";
    const error = new Error(message);
    setStatus("Falha na conexão online", "error");
    if (onlineGame) showToast(error.message);
    else showOnlineError(error);
  });
  return connection;
}

function attachDataChannel(channel) {
  dataChannel = channel;
  channel.addEventListener("open", () => {
    onlineGame = true;
    elements.onlineDialog.close();
    setStatus("Partida online conectada");
    newGame(onlineGameKind, onlineBoardSize, "X");
    if (onlineRole === "host") sendCurrentGame();
  });
  channel.addEventListener("message", (event) => {
    try {
      const message = JSON.parse(event.data);
      if (message.type !== "state" || message.state?.kind !== onlineGameKind) {
        throw new Error("O outro jogador enviou um estado de partida inválido.");
      }
      const previousWinner = currentGame?.winner;
      const previousStarter = currentGame?.starting_player;
      currentGame = message.state;
      if (currentGame.player_names && (
        playerNames.X !== currentGame.player_names.X
        || playerNames.O !== currentGame.player_names.O
      )) {
        setPlayerNames(currentGame.player_names);
      }
      if (previousStarter && previousStarter !== currentGame.starting_player) {
        showToast(`${getPlayerName(currentGame.starting_player)} começa a nova partida.`);
      }
      recordWinner(previousWinner, currentGame.winner);
      renderGame();
    } catch (error) {
      console.error("Mensagem inválida recebida pela conexão:", error);
      showToast(error.message || "Não foi possível atualizar a partida online.");
    }
  });
  channel.addEventListener("close", () => {
    if (!onlineGame) return;
    setStatus("Conexão online perdida", "error");
    if (currentGame) renderGame();
  });
}

function sendCurrentGame() {
  if (dataChannel?.readyState === "open") {
    dataChannel.send(JSON.stringify({ type: "state", state: currentGame }));
  }
}

async function copyCode(targetId) {
  const codeField = document.querySelector(`#${targetId}`);
  const code = codeField.value;
  if (!code) {
    showOnlineError(new Error("Gere o código antes de copiá-lo."));
    return;
  }

  let clipboardError;
  try {
    if (!navigator.clipboard?.writeText) throw new Error("A API de área de transferência não está disponível.");
    await navigator.clipboard.writeText(code);
    showCopySuccess();
    showToast("Código copiado.");
    return;
  } catch (error) {
    clipboardError = error;
    console.warn("A cópia pela API do navegador falhou; tentando o método compatível.", error);
  }

  let copied = false;
  const previousFocus = document.activeElement;
  try {
    codeField.focus();
    codeField.select();
    codeField.setSelectionRange(0, codeField.value.length);
    copied = document.execCommand("copy");
  } catch (error) {
    console.warn("A cópia compatível também falhou.", error);
  } finally {
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
  }

  if (copied) {
    showCopySuccess();
    showToast("Código copiado.");
  } else {
    showOnlineError(new Error(
      `Não foi possível copiar automaticamente${clipboardError ? `: ${clipboardError.message}` : ""}. Selecione o texto e copie manualmente.`,
    ));
  }
}

async function createOffer() {
  elements.onlineError.hidden = true;
  elements.onlineCopyStatus.hidden = true;
  clearPeerConnection();
  const button = document.querySelector("#create-offer-button");
  button.disabled = true;
  document.querySelector("#offer-code").value = "";
  try {
    peerConnection = createPeerConnection();
    attachDataChannel(peerConnection.createDataChannel("game-state"));
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    await waitForIceGathering(peerConnection);
    const code = await serializeDescription(peerConnection.localDescription, {
      game: { kind: onlineGameKind, pointsPerSide: onlineBoardSize + 1 },
      playerXName: getPlayerName("X"),
    });
    document.querySelector("#offer-code").value = code;
    elements.onlineInstructions.textContent = `${code.startsWith(CONNECTION_CODE_PREFIX) ? "Convite compactado" : "Convite pronto"} (${code.length.toLocaleString("pt-BR")} caracteres). Copie e envie o texto completo.`;
  } catch (error) {
    clearPeerConnection();
    showOnlineError(error);
  } finally {
    button.disabled = false;
  }
}

async function createAnswer() {
  elements.onlineError.hidden = true;
  elements.onlineCopyStatus.hidden = true;
  clearPeerConnection();
  const button = document.querySelector("#create-answer-button");
  button.disabled = true;
  document.querySelector("#answer-code").value = "";
  try {
    const offer = await parseDescription(document.querySelector("#offer-input").value.trim(), "offer");
    if (!offer.game || !["tic-tac-toe", "dots-and-boxes"].includes(offer.game.kind)) {
      throw new Error("O convite não contém um jogo compatível.");
    }
    const pointsPerSide = Number(offer.game.pointsPerSide);
    if (offer.game.kind === "dots-and-boxes" && (!Number.isInteger(pointsPerSide) || pointsPerSide < 4 || pointsPerSide > 8)) {
      throw new Error("O convite deve ter entre 4×4 e 8×8 pontos.");
    }
    onlineGameKind = offer.game.kind;
    onlineBoardSize = offer.game.kind === "dots-and-boxes" ? pointsPerSide - 1 : 3;
    setPlayerNames({
      X: normalizePlayerName(offer.playerXName, defaultPlayerNames.X),
      O: getPlayerName("O"),
    });
    elements.onlineInstructions.textContent = `Jogo: ${gameNames[onlineGameKind]}${onlineGameKind === "dots-and-boxes" ? ` (${onlineBoardSize} × ${onlineBoardSize})` : ""}. Gere e envie sua resposta.`;
    peerConnection = createPeerConnection();
    peerConnection.addEventListener("datachannel", (event) => attachDataChannel(event.channel));
    await peerConnection.setRemoteDescription(offer);
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    await waitForIceGathering(peerConnection);
    const code = await serializeDescription(peerConnection.localDescription, {
      playerOName: getPlayerName("O"),
    });
    document.querySelector("#answer-code").value = code;
    elements.onlineInstructions.textContent = `${code.startsWith(CONNECTION_CODE_PREFIX) ? "Resposta compactada" : "Resposta pronta"} (${code.length.toLocaleString("pt-BR")} caracteres). Copie e envie o texto completo.`;
  } catch (error) {
    clearPeerConnection();
    showOnlineError(error);
  } finally {
    button.disabled = false;
  }
}

async function finishHostConnection() {
  elements.onlineError.hidden = true;
  try {
    if (!peerConnection) throw new Error("Gere um convite antes de conectar.");
    const answer = await parseDescription(document.querySelector("#answer-input").value.trim(), "answer");
    setPlayerNames({
      X: getPlayerName("X"),
      O: normalizePlayerName(answer.playerOName, defaultPlayerNames.O),
    });
    await peerConnection.setRemoteDescription(answer);
    elements.onlineInstructions.textContent = "Código aceito. Aguardando a conexão direta com o outro jogador...";
  } catch (error) {
    showOnlineError(error);
  }
}

function selectedBoardSize(kind) {
  return kind === "dots-and-boxes" ? Number(document.querySelector("#dots-size").value) - 1 : 3;
}

document.querySelectorAll(".game-launch").forEach((button) => {
  button.addEventListener("click", () => newGame(button.dataset.game, selectedBoardSize(button.dataset.game)));
});
document.querySelectorAll(".online-launch").forEach((button) => {
  button.addEventListener("click", () => openOnlineDialog(button.dataset.game, selectedBoardSize(button.dataset.game)));
});
for (const [mark, input] of [["X", elements.playerXName], ["O", elements.playerOName]]) {
  input.addEventListener("change", () => {
    playerNames[mark] = normalizePlayerName(input.value, defaultPlayerNames[mark]);
    input.value = playerNames[mark];
    savePlayerNames();
  });
}
document.querySelector("#back-button").addEventListener("click", () => {
  resetOnlineConnection();
  elements.game.hidden = true;
  elements.home.hidden = false;
  currentGame = undefined;
  window.scrollTo({ top: 0, behavior: "smooth" });
});
document.querySelector("#restart-button").addEventListener("click", restartGame);
document.querySelector("#online-close").addEventListener("click", () => elements.onlineDialog.close());
elements.onlineDialog.addEventListener("close", clearOnlineDialogData);
document.querySelector("#create-room-button").addEventListener("click", () => showConnectionPanel("host"));
document.querySelector("#join-room-button").addEventListener("click", () => showConnectionPanel("guest"));
document.querySelector("#create-offer-button").addEventListener("click", createOffer);
document.querySelector("#create-answer-button").addEventListener("click", createAnswer);
document.querySelector("#finish-host-button").addEventListener("click", finishHostConnection);
document.querySelector("#clear-player-names-button").addEventListener("click", clearPlayerNames);
document.querySelectorAll(".copy-code-button").forEach((button) => {
  button.addEventListener("click", () => copyCode(button.dataset.copyTarget));
});
elements.install.addEventListener("click", async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = undefined;
  elements.install.hidden = true;
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  elements.install.hidden = false;
});

async function start() {
  try {
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      try {
        await navigator.serviceWorker.register("./service-worker.js");
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) {
          await new Promise((resolve) => {
            const timer = window.setTimeout(() => {
              navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
              resolve();
            }, 2500);
            function onControllerChange() {
              window.clearTimeout(timer);
              resolve();
            }
            navigator.serviceWorker.addEventListener("controllerchange", onControllerChange, { once: true });
          });
        }
      } catch (error) {
        console.error("Falha ao registrar o modo offline:", error);
      }
    }
    const script = document.createElement("script");
    script.src = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`;
    document.head.append(script);
    await new Promise((resolve, reject) => {
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", reject, { once: true });
    });
    pyodide = await loadPyodide({
      indexURL: `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
    });
    const gameSources = await Promise.all(GAME_MODULES.map(async (moduleName) => {
      const response = await fetch(`./src/games/${moduleName}`);
      if (!response.ok) throw new Error(`Não foi possível carregar ${moduleName} (${response.status}).`);
      return [moduleName, await response.text()];
    }));
    pyodide.FS.mkdirTree("/games");
    for (const [moduleName, source] of gameSources) {
      pyodide.FS.writeFile(`/games/${moduleName}`, source, { encoding: "utf8" });
    }
    await pyodide.runPythonAsync(
      "import sys\nsys.path.insert(0, '/')\nfrom games import apply_move_json, create_game_json",
    );
    setStatus("Pronto para jogar");
  } catch (error) {
    console.error(error);
    setStatus("Não foi possível carregar os jogos", "error");
    showToast("Conecte-se à internet uma vez para carregar o motor Python.");
  }
}

start();
