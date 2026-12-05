const PYODIDE_VERSION = "0.27.7";
const STORAGE_KEY = "joga-junto-scores";
const gameNames = {
  "tic-tac-toe": "Jogo da velha",
  "dots-and-boxes": "Complete os quadrados",
};

const elements = {
  home: document.querySelector("#home-screen"),
  game: document.querySelector("#game-screen"),
  board: document.querySelector("#board"),
  title: document.querySelector("#game-title"),
  gameEyebrow: document.querySelector("#game-eyebrow"),
  message: document.querySelector("#game-message"),
  status: document.querySelector("#connection-status"),
  scoreX: document.querySelector("#score-x"),
  scoreO: document.querySelector("#score-o"),
  toast: document.querySelector("#toast"),
  install: document.querySelector("#install-button"),
  onlineDialog: document.querySelector("#online-dialog"),
  onlineInstructions: document.querySelector("#online-instructions"),
  onlineOptions: document.querySelector("#online-options"),
  hostPanel: document.querySelector("#host-panel"),
  guestPanel: document.querySelector("#guest-panel"),
  onlineError: document.querySelector("#online-error"),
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
let onlineGame = false;
let scores = loadScores();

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

function newGame(kind) {
  if (!pyodide) {
    showToast("Os jogos ainda estão carregando.");
    return;
  }
  currentGame = JSON.parse(pyodide.globals.get("create_game_json")(kind));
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
  newGame(currentGame.kind);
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
  elements.message.textContent = getGameMessage();
  document.querySelector(".turn-hint").textContent = onlineGame
    ? `Você joga como ${playerForRole()}${onlineRole === "host" ? " e pode reiniciar a partida." : "."}`
    : "Passe o dispositivo para o próximo jogador.";
  document.querySelector("#restart-button").disabled = onlineGame && onlineRole !== "host";
}

function renderTicTacToe() {
  currentGame.board.forEach((mark, index) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = `tic-cell${mark ? ` mark-${mark.toLowerCase()}` : ""}`;
    cell.textContent = mark || "";
    cell.disabled = Boolean(mark || currentGame.winner || currentGame.draw || !canPlayOnline());
    cell.setAttribute("aria-label", `Casa ${index + 1}${mark ? `, ${mark}` : ", vazia"}`);
    cell.addEventListener("click", () => playMove({ index }));
    elements.board.append(cell);
  });
}

function renderDotsAndBoxes() {
  const { rows, columns, horizontal, vertical, owners } = currentGame;
  elements.board.style.setProperty("--columns", columns);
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
  if (winner) return `Jogador ${winner} venceu! Que tal uma revanche?`;
  if (onlineGame && dataChannel?.readyState !== "open") return "Conexão perdida. Volte ao início para sair da partida.";
  if (onlineGame && player !== playerForRole()) return `Vez do adversário · jogador ${player}`;
  if (kind === "dots-and-boxes") {
    const score = { X: 0, O: 0 };
    owners.flat().forEach((owner) => {
      if (owner) score[owner] += 1;
    });
    const total = owners.length * owners[0].length;
    return `Vez do jogador ${player} · ${score.X} × ${score.O} quadrados · ${total} no tabuleiro`;
  }
  return `Vez do jogador ${player}`;
}

function showOnlineError(error) {
  elements.onlineError.textContent = error instanceof Error ? error.message : String(error);
  elements.onlineError.hidden = false;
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
  clearPeerConnection();
  setStatus("Pronto para jogar");
}

function openOnlineDialog(kind) {
  if (!window.RTCPeerConnection) {
    showToast("Este navegador não oferece suporte a WebRTC.");
    return;
  }
  onlineGameKind = kind;
  elements.onlineError.hidden = true;
  elements.onlineError.textContent = "";
  elements.onlineOptions.hidden = false;
  elements.hostPanel.hidden = true;
  elements.guestPanel.hidden = true;
  elements.onlineInstructions.textContent = `Jogo: ${gameNames[kind]}. Troque os códigos com o outro jogador para conectar.`;
  elements.onlineDialog.showModal();
}

function showConnectionPanel(role) {
  onlineRole = role;
  elements.onlineOptions.hidden = true;
  elements.hostPanel.hidden = role !== "host";
  elements.guestPanel.hidden = role !== "guest";
  elements.onlineError.hidden = true;
  elements.onlineInstructions.textContent = role === "host"
    ? "Gere o convite e envie o código ao outro jogador. Depois, cole aqui a resposta dele."
    : "Cole o convite recebido, gere a resposta e envie o novo código de volta.";
}

function serializeDescription(description) {
  return JSON.stringify({ type: description.type, sdp: description.sdp });
}

function parseDescription(code, expectedType) {
  const description = JSON.parse(code);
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
    const error = new Error("A conexão direta falhou. Firewall ou tipo de rede podem bloquear WebRTC sem retransmissão.");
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
    newGame(onlineGameKind);
    if (onlineRole === "host") sendCurrentGame();
  });
  channel.addEventListener("message", (event) => {
    try {
      const message = JSON.parse(event.data);
      if (message.type !== "state" || message.state?.kind !== onlineGameKind) {
        throw new Error("O outro jogador enviou um estado de partida inválido.");
      }
      const previousWinner = currentGame?.winner;
      currentGame = message.state;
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

function copyCode(targetId) {
  const code = document.querySelector(`#${targetId}`).value;
  if (!code) {
    showOnlineError(new Error("Gere o código antes de copiá-lo."));
    return;
  }
  if (!navigator.clipboard?.writeText) {
    showOnlineError(new Error("A cópia automática não está disponível. Selecione e copie o código manualmente."));
    return;
  }
  navigator.clipboard.writeText(code).then(
    () => showToast("Código copiado."),
    (error) => showOnlineError(new Error(`Não foi possível copiar o código: ${error.message}`)),
  );
}

async function createOffer() {
  elements.onlineError.hidden = true;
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
    document.querySelector("#offer-code").value = serializeDescription(peerConnection.localDescription);
  } catch (error) {
    clearPeerConnection();
    showOnlineError(error);
  } finally {
    button.disabled = false;
  }
}

async function createAnswer() {
  elements.onlineError.hidden = true;
  clearPeerConnection();
  const button = document.querySelector("#create-answer-button");
  button.disabled = true;
  document.querySelector("#answer-code").value = "";
  try {
    const offer = parseDescription(document.querySelector("#offer-input").value.trim(), "offer");
    peerConnection = createPeerConnection();
    peerConnection.addEventListener("datachannel", (event) => attachDataChannel(event.channel));
    await peerConnection.setRemoteDescription(offer);
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    await waitForIceGathering(peerConnection);
    document.querySelector("#answer-code").value = serializeDescription(peerConnection.localDescription);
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
    const answer = parseDescription(document.querySelector("#answer-input").value.trim(), "answer");
    await peerConnection.setRemoteDescription(answer);
    elements.onlineInstructions.textContent = "Código aceito. Aguardando a conexão direta com o outro jogador...";
  } catch (error) {
    showOnlineError(error);
  }
}

document.querySelectorAll(".game-launch").forEach((button) => {
  button.addEventListener("click", () => newGame(button.dataset.game));
});
document.querySelectorAll(".online-launch").forEach((button) => {
  button.addEventListener("click", () => openOnlineDialog(button.dataset.game));
});
document.querySelector("#back-button").addEventListener("click", () => {
  resetOnlineConnection();
  elements.game.hidden = true;
  elements.home.hidden = false;
  currentGame = undefined;
  window.scrollTo({ top: 0, behavior: "smooth" });
});
document.querySelector("#restart-button").addEventListener("click", restartGame);
document.querySelector("#online-close").addEventListener("click", () => {
  elements.onlineDialog.close();
  if (!onlineGame) resetOnlineConnection();
});
elements.onlineDialog.addEventListener("cancel", () => {
  if (!onlineGame) resetOnlineConnection();
});
document.querySelector("#create-room-button").addEventListener("click", () => showConnectionPanel("host"));
document.querySelector("#join-room-button").addEventListener("click", () => showConnectionPanel("guest"));
document.querySelector("#create-offer-button").addEventListener("click", createOffer);
document.querySelector("#create-answer-button").addEventListener("click", createAnswer);
document.querySelector("#finish-host-button").addEventListener("click", finishHostConnection);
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
    const response = await fetch("./src/games.py");
    if (!response.ok) throw new Error(`Não foi possível carregar as regras (${response.status}).`);
    await pyodide.runPythonAsync(await response.text());
    setStatus("Pronto para jogar");
  } catch (error) {
    console.error(error);
    setStatus("Não foi possível carregar os jogos", "error");
    showToast("Conecte-se à internet uma vez para carregar o motor Python.");
  }
}

start();
