const PYODIDE_VERSION = "0.27.7";
const STORAGE_KEY = "joga-junto-scores";
const PLAYER_NAMES_KEY = "joga-junto-player-names";
const GAME_MODULES = ["__init__.py", "base.py", "tic_tac_toe.py", "dots_and_boxes.py", "hangman.py"];
const defaultPlayerNames = { X: "Jogador X", O: "Jogador O" };
const gameCatalog = [
  {
    kind: "tic-tac-toe",
    title: "Jogo da velha",
    category: "ESTRATÉGIA",
    description: "Três em linha. Uma mente afiada. Quem leva a melhor?",
    icon: { primary: "✕", secondary: "○" },
    artwork: {
      className: "tic-art",
      symbols: ["×", "○", "×", "○", "×", "○", "×", "○", "×"],
    },
  },
  {
    kind: "dots-and-boxes",
    title: "Complete os quadrados",
    category: "TERRITÓRIO",
    description: "Ligue os pontos, feche quadrados e conquiste o tabuleiro.",
    icon: { primary: "⠿", className: "dots-icon" },
    artwork: {
      className: "dots-art",
      symbols: Array(16).fill("•"),
    },
    sizeControl: {
      id: "dots-size",
      label: "Pontos por lado (quadros = pontos − 1)",
      ariaLabel: "Tamanho do tabuleiro de Complete os quadrados",
      options: [
        { value: 4, gameSize: 3, label: "4 × 4 pontos · 3 × 3 quadros" },
        { value: 5, gameSize: 4, label: "5 × 5 pontos · 4 × 4 quadros" },
        { value: 6, gameSize: 5, label: "6 × 6 pontos · 5 × 5 quadros" },
        { value: 7, gameSize: 6, label: "7 × 7 pontos · 6 × 6 quadros" },
        { value: 8, gameSize: 7, label: "8 × 8 pontos · 7 × 7 quadros" },
      ],
    },
  },
  {
    kind: "hangman",
    title: "Jogo da forca",
    category: "PALAVRAS",
    description: "Descubra a palavra letra por letra antes que o bonequinho complete a forca.",
    icon: { primary: "A", secondary: "?", className: "hangman-icon" },
    artwork: {
      className: "hangman-art",
      symbols: ["A", "_", "_", "_"],
    },
  },
];
const gameNames = Object.fromEntries(gameCatalog.map(({ kind, title }) => [kind, title]));

const elements = {
  gameContent: document.querySelector("#game-content"),
  invalidGame: document.querySelector("#invalid-game"),
  board: document.querySelector("#board"),
  boardScroll: document.querySelector(".board-scroll"),
  title: document.querySelector("#game-title"),
  gameEyebrow: document.querySelector("#game-eyebrow"),
  message: document.querySelector("#game-message"),
  hangmanCompanion: document.querySelector("#hangman-companion"),
  funeralOverlay: document.querySelector("#funeral-overlay"),
  funeralTitle: document.querySelector("#funeral-title"),
  status: document.querySelector("#app-status"),
  newGameButton: document.querySelector("#new-game-button"),
  resetGameButton: document.querySelector("#restart-button"),
  gameOptions: document.querySelector("#game-options"),
  resetDialog: document.querySelector("#reset-dialog"),
  cancelResetButton: document.querySelector("#cancel-reset-button"),
  confirmResetButton: document.querySelector("#confirm-reset-button"),
  scoreX: document.querySelector("#score-x"),
  scoreO: document.querySelector("#score-o"),
  playerXName: document.querySelector("#player-x-name"),
  playerOName: document.querySelector("#player-o-name"),
  toast: document.querySelector("#toast"),
  install: document.querySelector("#install-button"),
};

let pyodide;
let currentGame;
let installPrompt;
let toastTimer;
let funeralAnimationTimer;
const sizeSelectionLocked = new Set();
let scores = loadScores();
let playerNames = loadPlayerNames();

function loadScores() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      "tic-tac-toe": stored["tic-tac-toe"] || { X: 0, O: 0 },
      "dots-and-boxes": stored["dots-and-boxes"] || { X: 0, O: 0 },
      hangman: stored.hangman || { X: 0, O: 0 },
    };
  } catch (error) {
    console.error("Não foi possível carregar o placar salvo:", error);
    showToast("O placar salvo não pôde ser carregado; a partida começará com zero pontos.");
    return {
      "tic-tac-toe": { X: 0, O: 0 },
      "dots-and-boxes": { X: 0, O: 0 },
      hangman: { X: 0, O: 0 },
    };
  }
}

function saveScores() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
    return true;
  } catch (error) {
    console.error("Não foi possível salvar o placar:", error);
    showToast("A partida continua, mas o placar não pôde ser salvo neste dispositivo.");
    return false;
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
  elements.newGameButton.disabled = false;
  elements.resetGameButton.disabled = false;
  elements.title.textContent = gameNames[kind];
  document.title = `${gameNames[kind]} | Jogos de Papel`;
  elements.gameEyebrow.textContent = "DUELO LOCAL";
  elements.gameContent.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
  renderGame();
}

function createGameCard(game) {
  const card = document.createElement("article");
  card.className = "game-card";

  const topLine = document.createElement("div");
  topLine.className = "card-topline";
  const icon = document.createElement("span");
  icon.className = `game-icon${game.icon.className ? ` ${game.icon.className}` : ""}`;
  icon.setAttribute("aria-hidden", "true");
  icon.append(document.createTextNode(game.icon.primary));
  if (game.icon.secondary) {
    const secondaryIcon = document.createElement("i");
    secondaryIcon.textContent = game.icon.secondary;
    icon.append(secondaryIcon);
  }
  const category = document.createElement("span");
  category.className = "card-tag";
  category.textContent = game.category;
  topLine.append(icon, category);

  const artwork = document.createElement("div");
  artwork.className = `card-art ${game.artwork?.className || "generic-art"}`;
  artwork.setAttribute("aria-hidden", "true");
  const symbols = game.artwork?.symbols || [game.icon.primary];
  for (const symbol of symbols) {
    const item = document.createElement("span");
    item.textContent = symbol;
    artwork.append(item);
  }

  const copy = document.createElement("div");
  copy.className = "card-copy";
  const title = document.createElement("h3");
  title.textContent = game.title;
  const description = document.createElement("p");
  description.textContent = game.description;
  copy.append(title, description);

  const cardContent = [topLine, artwork, copy];

  const actions = document.createElement("div");
  actions.className = "card-actions";
  const playButton = document.createElement("a");
  playButton.className = "button button-primary game-launch";
  playButton.href = `./game.html?game=${encodeURIComponent(game.kind)}`;
  playButton.append(document.createTextNode("Jogar"));
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "→";
  playButton.append(arrow);
  actions.append(playButton);
  cardContent.push(actions);
  card.append(...cardContent);
  return card;
}

function createSizeControl(control) {
  const label = document.createElement("label");
  label.className = "game-size-control";
  label.htmlFor = control.id;
  label.append(document.createTextNode(control.label));
  const select = document.createElement("select");
  select.id = control.id;
  select.setAttribute("aria-label", control.ariaLabel);
  for (const optionData of control.options) {
    const option = document.createElement("option");
    option.value = optionData.value;
    option.dataset.gameSize = optionData.gameSize;
    option.textContent = optionData.label;
    select.append(option);
  }
  select.addEventListener("change", () => {
    if (sizeSelectionLocked.has(currentGame.kind) || gameHasMoves(currentGame)) {
      select.value = String(currentGame.columns + 1);
      return;
    }
    const selectedOption = select.selectedOptions[0];
    const size = Number(selectedOption.dataset.gameSize);
    const startingPlayer = currentGame.starting_player || "X";
    newGame(currentGame.kind, size, startingPlayer);
    showToast("Tamanho do tabuleiro atualizado.");
  });
  label.append(select);
  return label;
}

function renderGameCards() {
  const grid = document.querySelector(".game-grid");
  grid.replaceChildren(...gameCatalog.map(createGameCard));
  document.querySelector(".game-count").textContent = `${String(gameCatalog.length).padStart(2, "0")} JOGOS`;
}

function selectedGameSize(game) {
  return game.sizeControl ? Number(game.sizeControl.options[0].gameSize) : 3;
}

function gameHasMoves(game) {
  if (game.kind === "hangman") return game.phase !== "setting-word";
  if (game.kind === "dots-and-boxes") {
    return game.horizontal.flat().some(Boolean) || game.vertical.flat().some(Boolean);
  }
  return game.board.some(Boolean);
}

function resetGame() {
  if (!currentGame) return;
  const hasScores = scores[currentGame.kind].X > 0 || scores[currentGame.kind].O > 0;
  if (gameHasMoves(currentGame) || hasScores) {
    elements.resetDialog.showModal();
  } else {
    confirmGameReset();
  }
}

function confirmGameReset() {
  if (!currentGame) return;
  if (elements.resetDialog.open) elements.resetDialog.close();
  const kind = currentGame.kind;
  const size = currentGame.columns || 3;
  scores[kind] = { X: 0, O: 0 };
  const scoresSaved = saveScores();
  sizeSelectionLocked.delete(kind);
  newGame(kind, size, "X");
  if (scoresSaved) showToast("Jogo e placar zerados.");
}

function startNewMatch() {
  if (!currentGame) return;
  const startingPlayer = currentGame.starting_player === "X" ? "O" : "X";
  sizeSelectionLocked.add(currentGame.kind);
  newGame(currentGame.kind, currentGame.columns || 3, startingPlayer);
  const message = currentGame.kind === "hangman"
    ? `${getPlayerName(startingPlayer)} escolhe a palavra na nova partida. Placar mantido.`
    : `${getPlayerName(startingPlayer)} começa a nova partida. Placar mantido.`;
  showToast(message);
}

function playMove(move) {
  try {
    const previousWinner = currentGame.winner;
    currentGame = JSON.parse(
      pyodide.globals.get("apply_move_json")(
        JSON.stringify(currentGame),
        JSON.stringify(move),
      ),
    );
    if (gameHasMoves(currentGame)) sizeSelectionLocked.add(currentGame.kind);
    recordWinner(previousWinner, currentGame.winner);
    renderGame();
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
  const isDotsAndBoxes = currentGame.kind === "dots-and-boxes";
  renderGameOptions();
  elements.board.replaceChildren();
  elements.board.className = `board ${isTicTacToe ? "board-tic" : isDotsAndBoxes ? "board-dots" : "board-hangman"}`;
  elements.board.setAttribute("aria-label", gameNames[currentGame.kind]);
  elements.boardScroll.classList.toggle("board-scroll-hangman", currentGame.kind === "hangman");
  elements.hangmanCompanion.hidden = currentGame.kind !== "hangman";

  if (isTicTacToe) renderTicTacToe();
  else if (isDotsAndBoxes) renderDotsAndBoxes();
  else renderHangman();

  elements.scoreX.textContent = scores[currentGame.kind].X;
  elements.scoreO.textContent = scores[currentGame.kind].O;
  document.querySelector(".player-x .player-label").textContent = getPlayerName("X");
  document.querySelector(".player-o .player-label").textContent = getPlayerName("O");
  for (const mark of ["X", "O"]) {
    const playerRow = document.querySelector(`.player-${mark.toLowerCase()}`);
    const isTurn = currentGame.current_player === mark && !currentGame.winner && !currentGame.draw;
    const activity = currentGame.kind === "hangman"
      ? mark === currentGame.word_setter ? "DEFINE A PALAVRA" : "ADIVINHA"
      : "";
    playerRow.classList.toggle("is-turn", isTurn);
    playerRow.dataset.activity = activity;
    playerRow.setAttribute("aria-label", `${getPlayerName(mark)}${isTurn ? ", jogada pendente" : ""}`);
  }
  elements.message.textContent = getGameMessage();
  const turnHint = "Passe o dispositivo para o próximo jogador.";
  document.querySelector(".turn-hint").textContent = currentGame.kind === "hangman"
    ? "Passe o dispositivo na troca de papéis; a palavra fica escondida durante os palpites."
    : currentGame.kind === "dots-and-boxes" && currentGame.columns >= 7
      ? `${turnHint} Deslize o tabuleiro para ver tudo.`
      : turnHint;
}

function renderGameOptions() {
  const game = gameCatalog.find((entry) => entry.kind === currentGame.kind);
  elements.gameOptions.replaceChildren();
  const canAdjustSize = !sizeSelectionLocked.has(currentGame.kind) && !gameHasMoves(currentGame);
  elements.gameOptions.hidden = !game?.sizeControl || !canAdjustSize;
  if (!game?.sizeControl || !canAdjustSize) return;

  const sizeControl = createSizeControl(game.sizeControl);
  const select = sizeControl.querySelector("select");
  select.value = String(currentGame.columns + 1);
  const hint = document.createElement("p");
  hint.className = "game-options-hint";
  hint.textContent = "Escolha o tamanho antes da primeira jogada.";
  elements.gameOptions.append(sizeControl, hint);
}

function renderTicTacToe() {
  const winningCells = new Set(currentGame.winning_line || []);
  currentGame.board.forEach((mark, index) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = `tic-cell${mark ? ` mark-${mark.toLowerCase()}` : ""}${winningCells.has(index) ? " winning-cell" : ""}`;
    cell.textContent = mark || "";
    cell.disabled = Boolean(mark || currentGame.winner || currentGame.draw);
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

function renderHangman() {
  const { phase, word, guessed_letters: guessedLetters, mistakes, max_mistakes: maxMistakes } = currentGame;
  const content = document.createElement("div");
  content.className = "hangman-content";
  const mistakeCounter = document.createElement("p");
  mistakeCounter.className = "hangman-mistakes";
  mistakeCounter.textContent = `Erros: ${mistakes} de ${maxMistakes}`;
  content.append(mistakeCounter);

  const isFinished = phase === "finished";
  const visibleLetters = new Set(guessedLetters);
  const wordDisplay = document.createElement("div");
  wordDisplay.className = "hangman-word";
  wordDisplay.setAttribute(
    "aria-label",
    isFinished ? `Palavra: ${word}` : `Palavra secreta com ${word?.length || 0} letras`,
  );
  if (word) {
    for (const character of word) {
      const letter = document.createElement("span");
      letter.className = "hangman-word-letter";
      const canonical = character.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
      const isRevealed = isFinished || visibleLetters.has(canonical);
      letter.textContent = isRevealed ? character : "\u00a0";
      letter.classList.toggle("is-revealed", isRevealed);
      wordDisplay.append(letter);
    }
  }
  content.append(wordDisplay);

  if (phase === "setting-word") {
    content.append(createHangmanForm({
      labelText: "Palavra secreta (3 a 32 letras, sem espaços)",
      placeholder: "Digite a palavra",
      inputType: "password",
      action: "set-word",
      buttonText: "Guardar palavra",
    }));
  } else if (phase === "passing-device") {
    const passButton = document.createElement("button");
    passButton.type = "button";
    passButton.className = "button button-primary hangman-pass-button";
    passButton.textContent = `Começar (${getPlayerName(currentGame.guesser)} vai adivinhar)`;
    passButton.addEventListener("click", () => playMove({ action: "start-guessing" }));
    content.append(passButton);
  } else if (phase === "guessing") {
    const keyboard = document.createElement("div");
    keyboard.className = "hangman-alphabet";
    keyboard.setAttribute("aria-label", "Escolha uma letra");
    for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      const button = document.createElement("button");
      const wasGuessed = visibleLetters.has(letter);
      button.type = "button";
      button.className = "hangman-key";
      button.textContent = letter;
      button.disabled = wasGuessed;
      button.setAttribute("aria-pressed", String(wasGuessed));
      button.addEventListener("click", () => playMove({ action: "guess-letter", letter }));
      keyboard.append(button);
    }
    content.append(keyboard, createHangmanForm({
      labelText: "Ou tente a palavra completa",
      placeholder: "Digite seu palpite",
      inputType: "text",
      action: "guess-word",
      buttonText: "Tentar palavra",
    }));
  }

  elements.board.append(content);
  const isDead = currentGame.winner === currentGame.word_setter && mistakes >= maxMistakes;
  elements.hangmanCompanion.hidden = isDead;
  elements.hangmanCompanion.classList.toggle("is-dead", isDead);
  if (isDead) {
    elements.funeralTitle.textContent = `Descanse em paz, ${getPlayerName(currentGame.guesser)}`;
    showFuneralAnimation();
  } else {
    hideFuneralAnimation();
  }
  elements.hangmanCompanion.querySelectorAll("[data-error-step]").forEach((part) => {
    part.classList.toggle("is-visible", mistakes >= Number(part.dataset.errorStep));
  });
  elements.hangmanCompanion.querySelector(".face-happy").classList.toggle("is-visible", mistakes > 0);
  elements.hangmanCompanion.querySelector("#hangman-caption").textContent =
    `${mistakes} de ${maxMistakes} erros`;
}

function showFuneralAnimation() {
  if (elements.funeralOverlay.classList.contains("is-playing")) return;
  hideFuneralAnimation();
  elements.funeralOverlay.hidden = false;
  void elements.funeralOverlay.offsetWidth;
  elements.funeralOverlay.classList.add("is-playing");
  funeralAnimationTimer = window.setTimeout(hideFuneralAnimation, 5000);
}

function hideFuneralAnimation() {
  window.clearTimeout(funeralAnimationTimer);
  funeralAnimationTimer = undefined;
  elements.funeralOverlay.classList.remove("is-playing");
  elements.funeralOverlay.hidden = true;
}

function createHangmanForm({ labelText, placeholder, inputType, action, buttonText }) {
  const form = document.createElement("form");
  form.className = "hangman-form";
  const label = document.createElement("label");
  label.className = "hangman-input-label";
  const input = document.createElement("input");
  input.type = inputType;
  input.maxLength = 32;
  input.required = true;
  input.autocomplete = "off";
  input.autocapitalize = "characters";
  input.spellcheck = false;
  input.placeholder = placeholder;
  label.append(document.createTextNode(labelText), input);
  const button = document.createElement("button");
  button.type = "submit";
  button.className = "button button-primary";
  button.textContent = buttonText;
  form.append(label, button);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    playMove({ action, word: input.value });
  });
  return form;
}

function createEdgeButton(className, used, label, move) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `${className}${used ? " edge-used" : ""}`;
  button.disabled = Boolean(used || currentGame.winner);
  button.setAttribute("aria-label", label);
  button.addEventListener("click", () => playMove(move));
  return button;
}

function getGameMessage() {
  const { current_player: player, winner, draw, kind, owners } = currentGame;
  if (kind === "hangman") {
    if (winner) {
      return winner === currentGame.guesser
        ? `${getPlayerName(winner)} acertou! A palavra era ${currentGame.word}.`
        : `${getPlayerName(winner)} venceu! A palavra era ${currentGame.word}.`;
    }
    if (currentGame.phase === "setting-word") return `${getPlayerName(currentGame.word_setter)}, escolha uma palavra secreta.`;
    if (currentGame.phase === "passing-device") return `Palavra guardada. Passe o dispositivo para ${getPlayerName(currentGame.guesser)}.`;
    return `Vez de ${getPlayerName(currentGame.guesser)}: tente uma letra ou a palavra completa.`;
  }
  if (winner === "draw" || draw) return "Deu velha! Que tal uma revanche?";
  if (winner) return `${getPlayerName(winner)} venceu! Que tal uma revanche?`;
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

function initializeHomePage() {
  elements.playerXName.value = playerNames.X;
  elements.playerOName.value = playerNames.O;
  renderGameCards();

  for (const [mark, input] of [["X", elements.playerXName], ["O", elements.playerOName]]) {
    input.addEventListener("change", () => {
      playerNames[mark] = normalizePlayerName(input.value, defaultPlayerNames[mark]);
      input.value = playerNames[mark];
      savePlayerNames();
    });
  }
  document.querySelector("#clear-player-names-button").addEventListener("click", clearPlayerNames);
}

function initializeGamePage() {
  const kind = new URLSearchParams(location.search).get("game");
  const game = gameCatalog.find((entry) => entry.kind === kind);
  if (!game) {
    elements.invalidGame.hidden = false;
    document.title = "Jogo não encontrado | Jogos de Papel";
    setStatus("Jogo não encontrado", "error");
    return undefined;
  }

  elements.gameContent.hidden = false;
  elements.title.textContent = game.title;
  document.title = `${game.title} | Jogos de Papel`;
  elements.resetGameButton.addEventListener("click", resetGame);
  elements.newGameButton.addEventListener("click", startNewMatch);
  elements.cancelResetButton.addEventListener("click", () => elements.resetDialog.close());
  elements.confirmResetButton.addEventListener("click", confirmGameReset);
  return game;
}

const pageType = document.body.dataset.page;
if (pageType === "home") initializeHomePage();
const selectedGame = pageType === "game" ? initializeGamePage() : undefined;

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
    if (pageType === "home") {
      setStatus("Pronto para jogar");
      return;
    }
    if (pageType !== "game") {
      setStatus("Tipo de página inválido", "error");
      return;
    }
    if (!selectedGame) return;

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
    newGame(selectedGame.kind, selectedGameSize(selectedGame));
    setStatus("Pronto para jogar");
  } catch (error) {
    console.error(error);
    setStatus("Não foi possível carregar os jogos", "error");
    showToast("Conecte-se à internet uma vez para carregar o motor Python.");
  }
}

start();
