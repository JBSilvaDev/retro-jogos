/**
 * Logger central da aplicação com rastreamento detalhado em tempo de execução
 */
const Logger = {
  logs: [],
  maxLogs: 300,
  _formatTime() {
    return new Date().toISOString().slice(11, 23);
  },
  _add(level, tag, args) {
    const time = this._formatTime();
    const message = args.map((arg) => (typeof arg === "object" ? (arg instanceof Error ? `${arg.message}\n${arg.stack}` : JSON.stringify(arg)) : String(arg))).join(" ");
    this.logs.push({ time, level, tag, message });
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }
    const styleMap = {
      INFO: "color: #38bdf8; font-weight: bold;",
      WARN: "color: #facc15; font-weight: bold;",
      ERROR: "color: #f87171; font-weight: bold;",
      DEBUG: "color: #94a3b8; font-weight: bold;",
    };
    const prefix = `[${time}] [${tag}]`;
    if (level === "ERROR") {
      console.error(`%c${prefix}`, styleMap.ERROR, ...args);
    } else if (level === "WARN") {
      console.warn(`%c${prefix}`, styleMap.WARN, ...args);
    } else if (level === "DEBUG") {
      console.debug(`%c${prefix}`, styleMap.DEBUG, ...args);
    } else {
      console.log(`%c${prefix}`, styleMap.INFO, ...args);
    }
  },
  debug(tag, ...args) { this._add("DEBUG", tag, args); },
  info(tag, ...args) { this._add("INFO", tag, args); },
  warn(tag, ...args) { this._add("WARN", tag, args); },
  error(tag, ...args) { this._add("ERROR", tag, args); },
  getLogs() { return [...this.logs]; },
  clear() { this.logs = []; },
};

const PYODIDE_VERSION = "0.27.7";
const STORAGE_KEY = "joga-junto-scores";
const PLAYER_NAMES_KEY = "joga-junto-player-names";
const GAME_MODULES = ["__init__.py", "base.py", "tic_tac_toe.py", "dots_and_boxes.py", "hangman.py", "board_race.py", "chess.py", "checkers.py", "connect_four.py"];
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
  {
    kind: "board-race",
    title: "Corrida das Casas",
    category: "TABULEIRO",
    description: "Role o dado, encare os imprevistos e chegue primeiro à casa final.",
    icon: { primary: "🎲", className: "race-icon" },
    artwork: {
      className: "race-art",
      symbols: ["1", "2", "↗", "4", "5", "↙", "7", "8", "↻", "🏁"],
    },
  },
  {
    kind: "chess",
    title: "Xadrez",
    category: "ESTRATÉGIA",
    description: "Xeque-mate. Mova peões, cavalos e reis em uma clássica batalha tática com visual arcade.",
    icon: { primary: "♞", className: "chess-icon" },
    artwork: {
      className: "chess-art",
      symbols: ["♜", "♞", "♝", "♛", "♚", "♟"],
    },
  },
  {
    kind: "checkers",
    title: "Damas",
    category: "ESTRATÉGIA",
    description: "Capturas em cadeia e damas voadoras. Domine as diagonais neste clássico de tabuleiro.",
    icon: { primary: "⛀", className: "chess-icon" },
    artwork: {
      className: "chess-art",
      symbols: ["⛀", "⛁", "⛂", "⛃"],
    },
  },
  {
    kind: "connect-four",
    title: "Lig 4",
    category: "ESTRATÉGIA",
    description: "Solte as fichas, crie armadilhas e conecte quatro na horizontal, vertical ou diagonal.",
    icon: { primary: "🔴", secondary: "🟡", className: "connect-four-icon" },
    artwork: {
      className: "connect-four-art",
      symbols: ["🔴", "🟡", "🔴", "🟡"],
    },
  },
];
const gameNames = Object.fromEntries(gameCatalog.map(({ kind, title }) => [kind, title]));

const elements = {};

function refreshElements() {
  elements.homeScreen = document.querySelector("#home-screen");
  elements.gameContent = document.querySelector("#game-content");
  elements.invalidGame = document.querySelector("#invalid-game");
  elements.board = document.querySelector("#board");
  elements.boardScroll = document.querySelector(".board-scroll");
  elements.title = document.querySelector("#game-title");
  elements.gameEyebrow = document.querySelector("#game-eyebrow");
  elements.message = document.querySelector("#game-message");
  elements.hangmanCompanion = document.querySelector("#hangman-companion");
  elements.funeralOverlay = document.querySelector("#funeral-overlay");
  elements.funeralTitle = document.querySelector("#funeral-title");
  elements.raceRollOverlay = document.querySelector("#race-roll-overlay");
  elements.raceRollDie = document.querySelector("#race-roll-die");
  elements.raceRollCube = document.querySelector("#race-roll-cube");
  elements.raceRollCaption = document.querySelector("#race-roll-caption");
  elements.raceFloatingDie = document.querySelector("#race-floating-die");
  elements.raceFloatingDieFace = document.querySelector("#race-floating-die-face");
  elements.raceFloatingDieLabel = document.querySelector("#race-floating-die-label");
  elements.status = document.querySelector("#app-status");
  elements.newGameButton = document.querySelector("#new-game-button");
  elements.resetGameButton = document.querySelector("#restart-button");
  elements.gameOptions = document.querySelector("#game-options");
  elements.resetDialog = document.querySelector("#reset-dialog");
  elements.cancelResetButton = document.querySelector("#cancel-reset-button");
  elements.confirmResetButton = document.querySelector("#confirm-reset-button");
  elements.scoreX = document.querySelector("#score-x");
  elements.scoreO = document.querySelector("#score-o");
  elements.playerXName = document.querySelector("#player-x-name");
  elements.playerOName = document.querySelector("#player-o-name");
  elements.toast = document.querySelector("#toast");
  elements.install = document.querySelector("#install-button");
  elements.fixedPwa = document.querySelector("#fixed-pwa-button");
  elements.modeP2P = document.querySelector("#mode-p2p");
  elements.modeCpu = document.querySelector("#mode-cpu");
  elements.modeToggle = document.querySelector("#mode-toggle-button");
  elements.flipBoardButton = document.querySelector("#flip-board-button");
  elements.backButton = document.querySelector("#back-button");
  elements.p2pSessionBanner = document.querySelector("#p2p-session-banner");
  elements.p2pSessionTitle = document.querySelector("#p2p-session-title");
  elements.p2pSessionDesc = document.querySelector("#p2p-session-desc");
}

refreshElements();

const PLAY_MODE_KEY = "joga-junto-play-mode";
let playMode = loadPlayMode();
let isBoardFlipped = false;
if (elements.flipBoardButton) {
  elements.flipBoardButton.addEventListener("click", () => {
    isBoardFlipped = !isBoardFlipped;
    renderGame();
  });
}
let computerMoveTimer;
let currentHangmanHint = "";

function loadPlayMode() {
  try {
    return localStorage.getItem(PLAY_MODE_KEY) || "pvp";
  } catch (error) {
    return "pvp";
  }
}

function savePlayMode(mode) {
  playMode = mode;
  try {
    localStorage.setItem(PLAY_MODE_KEY, mode);
  } catch (error) {
    console.error("Não foi possível salvar o modo de jogo:", error);
  }
}

let hangmanDatabase = {};

async function loadHangmanDatabase() {
  try {
    const response = await fetch("./src/hangman-words.json");
    if (response.ok) {
      hangmanDatabase = await response.json();
    }
  } catch (error) {
    console.warn("Não foi possível carregar o dicionário externo de palavras:", error);
  }
}
loadHangmanDatabase();

const LETTER_FREQ_PT = [
  "A", "E", "O", "S", "R", "I", "N", "D", "M", "U", "T", "C", "L", "P", "V", "G", "B", "F", "H", "Q", "Z", "J", "X", "K", "W", "Y"
];

function isComputerTurn() {
  if (window.P2PManager && typeof window.P2PManager.isConnected === "function" && window.P2PManager.isConnected()) {
    return false;
  }
  if (playMode !== "cpu" || !currentGame || currentGame.winner || currentGame.draw) {
    return false;
  }
  if (currentGame.kind === "hangman") {
    if (currentGame.phase === "setting-word" && currentGame.word_setter === "O") return true;
    if (currentGame.phase === "passing-device") return true;
    if (currentGame.phase === "guessing" && currentGame.guesser === "O") return true;
    return false;
  }
  return currentGame.current_player === "O";
}

function checkTriggerComputerMove() {
  if (!isComputerTurn() || raceAnimationActive) return;
  window.clearTimeout(computerMoveTimer);
  const delay = (currentGame.kind === "hangman" && currentGame.phase === "setting-word") ? 250 : 500;
  computerMoveTimer = window.setTimeout(() => {
    executeComputerMove();
  }, delay);
}

function getComputerTicTacToeMove(board) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  function checkWinner(b) {
    for (const [a, bPos, c] of lines) {
      if (b[a] && b[a] === b[bPos] && b[a] === b[c]) {
        return b[a];
      }
    }
    if (b.every((cell) => cell !== null)) return "draw";
    return null;
  }

  // 1. Sempre priorizar vitória imediata ou bloqueio de derrota imediata
  for (const [a, bPos, c] of lines) {
    const marks = [board[a], board[bPos], board[c]];
    if (marks.filter((m) => m === "O").length === 2 && marks.includes(null)) {
      return { index: [a, bPos, c].find((idx) => board[idx] === null) };
    }
  }
  for (const [a, bPos, c] of lines) {
    const marks = [board[a], board[bPos], board[c]];
    if (marks.filter((m) => m === "X").length === 2 && marks.includes(null)) {
      return { index: [a, bPos, c].find((idx) => board[idx] === null) };
    }
  }

  function minimax(b, depth, isMaximizing) {
    const winner = checkWinner(b);
    if (winner === "O") return 10 - depth;
    if (winner === "X") return depth - 10;
    if (winner === "draw") return 0;

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (b[i] === null) {
          b[i] = "O";
          const evaluation = minimax(b, depth + 1, false);
          b[i] = null;
          maxEval = Math.max(maxEval, evaluation);
        }
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (let i = 0; i < 9; i++) {
        if (b[i] === null) {
          b[i] = "X";
          const evaluation = minimax(b, depth + 1, true);
          b[i] = null;
          minEval = Math.min(minEval, evaluation);
        }
      }
      return minEval;
    }
  }

  const scoredMoves = [];
  const bCopy = [...board];
  for (let i = 0; i < 9; i++) {
    if (bCopy[i] === null) {
      bCopy[i] = "O";
      const score = minimax(bCopy, 0, false);
      bCopy[i] = null;
      scoredMoves.push({ index: i, score });
    }
  }

  if (scoredMoves.length === 0) return null;
  scoredMoves.sort((a, b) => b.score - a.score);

  // Dificuldade Médio-Alto equilibrada: 85% melhor jogada do Minimax, 15% segunda melhor (evitando derrotas)
  const bestScore = scoredMoves[0].score;
  const bestMoves = scoredMoves.filter((m) => m.score === bestScore);

  if (Math.random() < 0.85 || scoredMoves.length === 1) {
    return { index: bestMoves[Math.floor(Math.random() * bestMoves.length)].index };
  } else {
    const subOptimal = scoredMoves.filter((m) => m.score < bestScore && m.score >= -2);
    if (subOptimal.length > 0) {
      return { index: subOptimal[0].index };
    }
    return { index: bestMoves[Math.floor(Math.random() * bestMoves.length)].index };
  }
}

function getComputerDotsAndBoxesMove(game) {
  const { rows, columns, horizontal, vertical, owners } = game;

  function countBoxEdges(h, v, r, c) {
    let count = 0;
    if (h[r][c]) count++;
    if (h[r + 1][c]) count++;
    if (v[r][c]) count++;
    if (v[r][c + 1]) count++;
    return count;
  }

  function getAdjacentBoxes(orientation, r, c) {
    const adj = [];
    if (orientation === "h") {
      if (r > 0) adj.push([r - 1, c]);
      if (r < rows) adj.push([r, c]);
    } else {
      if (c > 0) adj.push([r, c - 1]);
      if (c < columns) adj.push([r, c]);
    }
    return adj.filter(([br, bc]) => owners[br][bc] === null);
  }

  // Simula quantas caixas consecutivas o adversário capturará se essa borda perigosa for jogada
  function evaluateSacrificeLength(move) {
    const hCopy = horizontal.map((row) => [...row]);
    const vCopy = vertical.map((row) => [...row]);
    const oCopy = owners.map((row) => [...row]);

    if (move.orientation === "h") hCopy[move.row][move.column] = true;
    else vCopy[move.row][move.column] = true;

    let chainCount = 0;
    let expanded = true;
    while (expanded) {
      expanded = false;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
          if (oCopy[r][c] !== null) continue;
          const edges = countBoxEdges(hCopy, vCopy, r, c);
          if (edges === 4) {
            oCopy[r][c] = "X";
            chainCount++;
            expanded = true;
          } else if (edges === 3) {
            // Adversário fecha a caixa e ganha outro lance
            if (!hCopy[r][c]) hCopy[r][c] = true;
            else if (!hCopy[r + 1][c]) hCopy[r + 1][c] = true;
            else if (!vCopy[r][c]) vCopy[r][c] = true;
            else if (!vCopy[r][c + 1]) vCopy[r][c + 1] = true;
            oCopy[r][c] = "X";
            chainCount++;
            expanded = true;
          }
        }
      }
    }
    return chainCount;
  }

  const available = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (!horizontal[r][c]) available.push({ orientation: "h", row: r, column: c });
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= columns; c++) {
      if (!vertical[r][c]) available.push({ orientation: "v", row: r, column: c });
    }
  }
  if (!available.length) return null;

  const captures = [];
  const safeMoves = [];
  const dangerousMoves = [];

  for (const move of available) {
    const adj = getAdjacentBoxes(move.orientation, move.row, move.column);
    const box3Count = adj.filter(([br, bc]) => countBoxEdges(horizontal, vertical, br, bc) === 3).length;
    const box2Count = adj.filter(([br, bc]) => countBoxEdges(horizontal, vertical, br, bc) === 2).length;

    if (box3Count > 0) {
      captures.push(move);
    } else if (box2Count === 0) {
      safeMoves.push(move);
    } else {
      dangerousMoves.push(move);
    }
  }

  // 1. Sempre fechar caixas disponíveis
  if (captures.length) {
    return captures[Math.floor(Math.random() * captures.length)];
  }

  // 2. Jogadas seguras (priorizando bordas do perímetro exterior para evitar abrir caminhos centrais)
  if (safeMoves.length) {
    safeMoves.sort((a, b) => {
      const aPerimeter = (a.row === 0 || a.row === rows || a.column === 0 || a.column === columns) ? 1 : 0;
      const bPerimeter = (b.row === 0 || b.row === rows || b.column === 0 || b.column === columns) ? 1 : 0;
      return bPerimeter - aPerimeter;
    });
    const bestPerimeter = (safeMoves[0].row === 0 || safeMoves[0].row === rows || safeMoves[0].column === 0 || safeMoves[0].column === columns) ? 1 : 0;
    const topSafe = safeMoves.filter((m) => {
      const isP = (m.row === 0 || m.row === rows || m.column === 0 || m.column === columns) ? 1 : 0;
      return isP === bestPerimeter;
    });
    return topSafe[Math.floor(Math.random() * topSafe.length)];
  }

  // 3. Sacrifício tático inteligente: escolher a jogada que entrega o menor número de caixas consecutivas
  if (dangerousMoves.length) {
    const scoredSacrifices = dangerousMoves.map((m) => ({
      move: m,
      chainLength: evaluateSacrificeLength(m),
    }));
    scoredSacrifices.sort((a, b) => a.chainLength - b.chainLength);
    const minChain = scoredSacrifices[0].chainLength;
    const bestSacrifices = scoredSacrifices.filter((s) => s.chainLength === minChain);
    return bestSacrifices[Math.floor(Math.random() * bestSacrifices.length)].move;
  }

  return available[0];
}

function getComputerHangmanMove(game) {
  if (game.phase === "setting-word") {
    const words = Object.keys(hangmanDatabase);
    if (!words.length) return null;
    // Nível desafiador moderado: preferir palavras de 6 a 12 letras com dicas ricas
    const mediumHardWords = words.filter((w) => w.length >= 6 && w.length <= 12);
    const candidateList = mediumHardWords.length >= 5 ? mediumHardWords : words;
    const selectedWord = candidateList[Math.floor(Math.random() * candidateList.length)];
    currentHangmanHint = hangmanDatabase[selectedWord] || "";
    return { action: "set-word", word: selectedWord };
  }
  if (game.phase === "passing-device") {
    return { action: "start-guessing" };
  }
  if (game.phase === "guessing") {
    const guessed = new Set(game.guessed_letters || []);
    const targetLength = game.word ? game.word.length : 0;

    // Se houver banco de palavras e soubermos o tamanho da palavra, filtrar palavras candidatas compatíveis
    const words = Object.keys(hangmanDatabase);
    if (words.length > 0 && targetLength > 0) {
      const candidates = words.filter((w) => {
        if (w.length !== targetLength) return false;
        const norm = w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
        for (let i = 0; i < norm.length; i++) {
          const letter = norm[i];
          // Se a letra já foi chutada e não está revelada nessa posição
          if (guessed.has(letter) && (!game.word || game.word[i] !== w[i])) {
            return false;
          }
        }
        return true;
      });

      if (candidates.length > 0) {
        const freqMap = {};
        for (const word of candidates) {
          const norm = word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
          const uniqueLettersInWord = new Set(norm);
          for (const l of uniqueLettersInWord) {
            if (!guessed.has(l)) {
              freqMap[l] = (freqMap[l] || 0) + 1;
            }
          }
        }
        const sortedLetters = Object.keys(freqMap).sort((a, b) => freqMap[b] - freqMap[a]);
        if (sortedLetters.length > 0) {
          return { action: "guess-letter", letter: sortedLetters[0] };
        }
      }
    }

    // Fallback inteligente para frequência de letras na língua portuguesa
    for (const letter of LETTER_FREQ_PT) {
      if (!guessed.has(letter)) return { action: "guess-letter", letter };
    }
    for (let code = 65; code <= 90; code++) {
      const letter = String.fromCharCode(code);
      if (!guessed.has(letter)) return { action: "guess-letter", letter };
    }
  }
  return null;
}

const CHESS_PIECE_VALUES = {
  P: 1, N: 3, B: 3, R: 5, Q: 9, K: 100,
  p: 1, n: 3, b: 3, r: 5, q: 9, k: 100,
};

function getChessPieceOwner(piece) {
  if (!piece) return null;
  return piece.toUpperCase() === piece ? "X" : "O";
}

function isChessSquareAttacked(board, r, c, attackingPlayer) {
  const pawnDir = attackingPlayer === "X" ? -1 : 1;
  const pawnChar = attackingPlayer === "X" ? "P" : "p";
  for (const dc of [-1, 1]) {
    const pr = r - pawnDir;
    const pc = c + dc;
    if (pr >= 0 && pr < 8 && pc >= 0 && pc < 8 && board[pr][pc] === pawnChar) {
      return true;
    }
  }

  const knightChar = attackingPlayer === "X" ? "N" : "n";
  const knightMoves = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of knightMoves) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === knightChar) {
      return true;
    }
  }

  const kingChar = attackingPlayer === "X" ? "K" : "k";
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = r + dr;
      const kc = c + dc;
      if (kr >= 0 && kr < 8 && kc >= 0 && kc < 8 && board[kr][kc] === kingChar) {
        return true;
      }
    }
  }

  const straightDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const rookChar = attackingPlayer === "X" ? "R" : "r";
  const queenChar = attackingPlayer === "X" ? "Q" : "q";
  for (const [dr, dc] of straightDirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p) {
        if (p === rookChar || p === queenChar) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const bishopChar = attackingPlayer === "X" ? "B" : "b";
  for (const [dr, dc] of diagDirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p) {
        if (p === bishopChar || p === queenChar) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

function isChessKingAttacked(board, player) {
  const kingPiece = player === "X" ? "K" : "k";
  let kingPos = null;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === kingPiece) {
        kingPos = [r, c];
        break;
      }
    }
    if (kingPos) break;
  }
  if (!kingPos) return false;
  const opponent = player === "X" ? "O" : "X";
  return isChessSquareAttacked(board, kingPos[0], kingPos[1], opponent);
}

function getChessPseudoLegalMoves(board, r, c, castling, enPassant) {
  const piece = board[r][c];
  if (!piece) return [];
  const player = getChessPieceOwner(piece);
  const type = piece.toUpperCase();
  const moves = [];

  if (type === "P") {
    const dir = player === "X" ? -1 : 1;
    const startRow = player === "X" ? 6 : 1;
    const fr = r + dir;
    if (fr >= 0 && fr < 8 && !board[fr][c]) {
      moves.push({ from: [r, c], to: [fr, c] });
      const ffr = r + 2 * dir;
      if (r === startRow && !board[ffr][c]) {
        moves.push({ from: [r, c], to: [ffr, c] });
      }
    }
    for (const dc of [-1, 1]) {
      const tc = c + dc;
      if (fr >= 0 && fr < 8 && tc >= 0 && tc < 8) {
        const target = board[fr][tc];
        if (target && getChessPieceOwner(target) !== player) {
          moves.push({ from: [r, c], to: [fr, tc] });
        } else if (enPassant && enPassant[0] === fr && enPassant[1] === tc) {
          moves.push({ from: [r, c], to: [fr, tc], is_en_passant: true });
        }
      }
    }
  } else if (type === "N") {
    const knightMoves = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    for (const [dr, dc] of knightMoves) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const target = board[nr][nc];
        if (!target || getChessPieceOwner(target) !== player) {
          moves.push({ from: [r, c], to: [nr, nc] });
        }
      }
    }
  } else if (type === "B" || type === "R" || type === "Q") {
    const dirs = [];
    if (type === "B" || type === "Q") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    if (type === "R" || type === "Q") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({ from: [r, c], to: [nr, nc] });
        } else {
          if (getChessPieceOwner(target) !== player) {
            moves.push({ from: [r, c], to: [nr, nc] });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === "K") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const target = board[nr][nc];
          if (!target || getChessPieceOwner(target) !== player) {
            moves.push({ from: [r, c], to: [nr, nc] });
          }
        }
      }
    }
    if (castling && castling[player]) {
      const playerCastling = castling[player];
      const row = player === "X" ? 7 : 0;
      if (r === row && c === 4 && !isChessKingAttacked(board, player)) {
        const opponent = player === "X" ? "O" : "X";
        if (playerCastling.kingside && !board[row][5] && !board[row][6]) {
          if (!isChessSquareAttacked(board, row, 5, opponent) && !isChessSquareAttacked(board, row, 6, opponent)) {
            moves.push({ from: [r, c], to: [row, 6], is_castling: true });
          }
        }
        if (playerCastling.queenside && !board[row][1] && !board[row][2] && !board[row][3]) {
          if (!isChessSquareAttacked(board, row, 2, opponent) && !isChessSquareAttacked(board, row, 3, opponent)) {
            moves.push({ from: [r, c], to: [row, 2], is_castling: true });
          }
        }
      }
    }
  }

  return moves;
}

function simulateChessMove(board, move) {
  const [r1, c1] = move.from;
  const [r2, c2] = move.to;
  const piece = board[r1][c1];
  const player = getChessPieceOwner(piece);
  const nextBoard = board.map((row) => [...row]);

  nextBoard[r1][c1] = null;
  let finalPiece = piece;
  if (piece && piece.toUpperCase() === "P" && (r2 === 0 || r2 === 7)) {
    finalPiece = player === "X" ? (move.promotion || "Q") : (move.promotion || "Q").toLowerCase();
  }
  nextBoard[r2][c2] = finalPiece;

  if (move.is_en_passant) {
    nextBoard[r1][c2] = null;
  }
  if (move.is_castling) {
    if (c2 === 6) {
      nextBoard[r1][7] = null;
      nextBoard[r1][5] = player === "X" ? "R" : "r";
    } else if (c2 === 2) {
      nextBoard[r1][0] = null;
      nextBoard[r1][3] = player === "X" ? "R" : "r";
    }
  }

  return nextBoard;
}

function getChessLegalMovesForSquare(board, r, c, castling, enPassant) {
  const piece = board[r][c];
  if (!piece) return [];
  return getChessPseudoLegalMoves(board, r, c, castling, enPassant);
}

function getAllChessLegalMoves(board, player, castling, enPassant) {
  const moves = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && getChessPieceOwner(p) === player) {
        moves.push(...getChessLegalMovesForSquare(board, r, c, castling, enPassant));
      }
    }
  }
  return moves;
}

const CHESS_PST = {
  P: [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,  5, 10, 25, 25, 10,  5,  5],
    [0,  0,  0, 20, 20,  0,  0,  0],
    [5, -5,-10,  0,  0,-10, -5,  5],
    [5, 10, 10,-20,-20, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0],
  ],
  N: [
    [-30,-20,-10,-10,-10,-10,-20,-30],
    [-20, -5,  0,  5,  5,  0, -5,-20],
    [-10,  5, 15, 20, 20, 15,  5,-10],
    [-10,  5, 20, 25, 25, 20,  5,-10],
    [-10,  5, 20, 25, 25, 20,  5,-10],
    [-10,  5, 15, 20, 20, 15,  5,-10],
    [-20, -5,  0,  5,  5,  0, -5,-20],
    [-30,-20,-10,-10,-10,-10,-20,-30],
  ],
  B: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-10, 10, 10, 15, 15, 10, 10,-10],
    [-10,  0, 15, 20, 20, 15,  0,-10],
    [-10,  5, 15, 20, 20, 15,  5,-10],
    [-10,  0, 10, 15, 15, 10,  0,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20],
  ],
  R: [
    [0,  0,  0,  5,  5,  0,  0,  0],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [5, 10, 10, 10, 10, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0],
  ],
  Q: [
    [-15,-10, -5, -5, -5, -5,-10,-15],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-5,  0,  5,  5,  5,  5,  0, -5],
    [-5,  0,  5, 10, 10,  5,  0, -5],
    [0,  0,  5, 10, 10,  5,  0, -5],
    [-5,  0,  5,  5,  5,  5,  0, -5],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-15,-10, -5, -5, -5, -5,-10,-15],
  ],
  K: [
    [20, 30, 10,  0,  0, 10, 30, 20],
    [20, 20,  0,  0,  0,  0, 20, 20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
  ],
};

const CHESS_BASE_VALUES = {
  P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000,
  p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000,
};

function evaluateChessBoard(board) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const type = piece.toUpperCase();
      const val = CHESS_BASE_VALUES[type] || 0;
      const isBlack = piece === piece.toLowerCase();
      // As pretas ('O') começam na linha 0 e avançam para a linha 7. Inverte índice para tabela
      const pstRow = isBlack ? r : (7 - r);
      const pstVal = (CHESS_PST[type] && CHESS_PST[type][pstRow]) ? CHESS_PST[type][pstRow][c] : 0;
      const totalPieceScore = val + pstVal;

      if (isBlack) {
        score += totalPieceScore;
      } else {
        score -= totalPieceScore;
      }
    }
  }
  return score;
}

function getComputerChessMove(game) {
  const player = game.current_player; // "O"
  const legalMoves = getAllChessLegalMoves(game.board, player, game.castling, game.en_passant);
  if (!legalMoves.length) return null;

  // 1. Prioridade: lance que resulta em xeque-mate imediato
  for (const move of legalMoves) {
    const nextBoard = simulateChessMove(game.board, move);
    if (!isChessKingAttacked(nextBoard, player)) {
      const opponentMoves = getAllChessLegalMoves(nextBoard, "X", game.castling, null);
      if (opponentMoves.length === 0 && isChessKingAttacked(nextBoard, "X")) {
        return { from: move.from, to: move.to, promotion: "Q" };
      }
    }
  }

  // 2. Busca Minimax Alpha-Beta de 2 plies para avaliar respostas e evitar entregar peças
  const scoredCandidates = [];

  for (const move of legalMoves) {
    const nextBoard = simulateChessMove(game.board, move);
    // Lance ilegal se deixar o próprio Rei atacado
    if (isChessKingAttacked(nextBoard, player)) continue;

    const opponentMoves = getAllChessLegalMoves(nextBoard, "X", game.castling, null);

    // Se o oponente não tem lances legais
    if (opponentMoves.length === 0) {
      if (isChessKingAttacked(nextBoard, "X")) {
        return { from: move.from, to: move.to, promotion: "Q" }; // Xeque-mate
      }
      // Afogamento (empate)
      scoredCandidates.push({ move, score: 0 });
      continue;
    }

    // O oponente tentará minimizar a pontuação do computador
    let minOpponentScore = Infinity;
    let kingInThreat = false;

    for (const oppMove of opponentMoves) {
      const oppBoard = simulateChessMove(nextBoard, oppMove);
      if (isChessKingAttacked(oppBoard, "X")) continue; // Lance ilegal do oponente

      // Se o oponente conseguir aplicar xeque-mate na próxima
      const myReplyMoves = getAllChessLegalMoves(oppBoard, player, game.castling, null);
      if (myReplyMoves.length === 0 && isChessKingAttacked(oppBoard, player)) {
        minOpponentScore = -50000;
        kingInThreat = true;
        break;
      }

      const evalScore = evaluateChessBoard(oppBoard);
      if (evalScore < minOpponentScore) {
        minOpponentScore = evalScore;
      }
    }

    if (minOpponentScore === Infinity) {
      // Oponente não tinha lances válidos sem colocar o rei em xeque -> afogamento ou mate
      minOpponentScore = evaluateChessBoard(nextBoard);
    }

    // Bônus adicional se o movimento do computador colocar o rei adversário em xeque seguro
    if (!kingInThreat && isChessKingAttacked(nextBoard, "X")) {
      minOpponentScore += 35;
    }

    scoredCandidates.push({ move, score: minOpponentScore });
  }

  if (scoredCandidates.length === 0) {
    const fallback = legalMoves[Math.floor(Math.random() * legalMoves.length)];
    return { from: fallback.from, to: fallback.to, promotion: "Q" };
  }

  scoredCandidates.sort((a, b) => b.score - a.score);

  // Dificuldade Médio-Alto: escolhe entre os lances de pontuação máxima (ou dentro de 20 centipeões para variedade)
  const maxScore = scoredCandidates[0].score;
  const topMoves = scoredCandidates.filter((c) => c.score >= maxScore - 20);
  const chosen = topMoves[Math.floor(Math.random() * topMoves.length)].move;

  return { from: chosen.from, to: chosen.to, promotion: "Q" };
}

function getComputerConnectFourMove(game) {
  const { board, rows = 6, columns = 7 } = game;
  const player = "O";
  const opponent = "X";

  function getLowestRow(b, col) {
    for (let r = rows - 1; r >= 0; r--) {
      if (b[r][col] === null) return r;
    }
    return -1;
  }

  function checkWin(b, p) {
    // Horizontal
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns - 3; c++) {
        if (b[r][c] === p && b[r][c + 1] === p && b[r][c + 2] === p && b[r][c + 3] === p) return true;
      }
    }
    // Vertical
    for (let r = 0; r < rows - 3; r++) {
      for (let c = 0; c < columns; c++) {
        if (b[r][c] === p && b[r + 1][c] === p && b[r + 2][c] === p && b[r + 3][c] === p) return true;
      }
    }
    // Diagonal \
    for (let r = 0; r < rows - 3; r++) {
      for (let c = 0; c < columns - 3; c++) {
        if (b[r][c] === p && b[r + 1][c + 1] === p && b[r + 2][c + 2] === p && b[r + 3][c + 3] === p) return true;
      }
    }
    // Diagonal /
    for (let r = 3; r < rows; r++) {
      for (let c = 0; c < columns - 3; c++) {
        if (b[r][c] === p && b[r - 1][c + 1] === p && b[r - 2][c + 2] === p && b[r - 3][c + 3] === p) return true;
      }
    }
    return false;
  }

  function evaluateWindow(w) {
    let countO = 0;
    let countX = 0;
    let countEmpty = 0;
    for (const cell of w) {
      if (cell === "O") countO++;
      else if (cell === "X") countX++;
      else countEmpty++;
    }

    if (countO === 4) return 100000;
    if (countX === 4) return -100000;
    if (countO === 3 && countEmpty === 1) return 120;
    if (countO === 2 && countEmpty === 2) return 12;
    if (countX === 3 && countEmpty === 1) return -160; // Bloqueio urgente de ameaça adversária
    if (countX === 2 && countEmpty === 2) return -16;
    return 0;
  }

  function evaluateBoard(b) {
    let score = 0;
    // Bônus pela coluna central (coluna 3)
    for (let r = 0; r < rows; r++) {
      if (b[r][3] === "O") score += 6;
      else if (b[r][3] === "X") score -= 6;
      if (b[r][2] === "O" || b[r][4] === "O") score += 2;
      else if (b[r][2] === "X" || b[r][4] === "X") score -= 2;
    }

    // Horizontal
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns - 3; c++) {
        score += evaluateWindow([b[r][c], b[r][c + 1], b[r][c + 2], b[r][c + 3]]);
      }
    }
    // Vertical
    for (let r = 0; r < rows - 3; r++) {
      for (let c = 0; c < columns; c++) {
        score += evaluateWindow([b[r][c], b[r + 1][c], b[r + 2][c], b[r + 3][c]]);
      }
    }
    // Diagonal \
    for (let r = 0; r < rows - 3; r++) {
      for (let c = 0; c < columns - 3; c++) {
        score += evaluateWindow([b[r][c], b[r + 1][c + 1], b[r + 2][c + 2], b[r + 3][c + 3]]);
      }
    }
    // Diagonal /
    for (let r = 3; r < rows; r++) {
      for (let c = 0; c < columns - 3; c++) {
        score += evaluateWindow([b[r][c], b[r - 1][c + 1], b[r - 2][c + 2], b[r - 3][c + 3]]);
      }
    }
    return score;
  }

  const columnOrder = [3, 2, 4, 1, 5, 0, 6];

  function minimax(b, depth, alpha, beta, isMaximizing) {
    if (checkWin(b, player)) return 100000 + depth;
    if (checkWin(b, opponent)) return -100000 - depth;

    const validCols = columnOrder.filter((c) => b[0][c] === null);
    if (depth === 0 || validCols.length === 0) {
      return evaluateBoard(b);
    }

    if (isMaximizing) {
      let maxScore = -Infinity;
      for (const c of validCols) {
        const r = getLowestRow(b, c);
        b[r][c] = player;
        const evaluation = minimax(b, depth - 1, alpha, beta, false);
        b[r][c] = null;
        maxScore = Math.max(maxScore, evaluation);
        alpha = Math.max(alpha, evaluation);
        if (beta <= alpha) break;
      }
      return maxScore;
    } else {
      let minScore = Infinity;
      for (const c of validCols) {
        const r = getLowestRow(b, c);
        b[r][c] = opponent;
        const evaluation = minimax(b, depth - 1, alpha, beta, true);
        b[r][c] = null;
        minScore = Math.min(minScore, evaluation);
        beta = Math.min(beta, evaluation);
        if (beta <= alpha) break;
      }
      return minScore;
    }
  }

  const validColumns = columnOrder.filter((c) => board[0][c] === null);
  if (!validColumns.length) return null;

  // 1. Tentar vencer de imediato
  for (const c of validColumns) {
    const r = getLowestRow(board, c);
    board[r][c] = player;
    const wins = checkWin(board, player);
    board[r][c] = null;
    if (wins) return { column: c };
  }

  // 2. Bloquear vitória imediata do oponente
  for (const c of validColumns) {
    const r = getLowestRow(board, c);
    board[r][c] = opponent;
    const oppWins = checkWin(board, opponent);
    board[r][c] = null;
    if (oppWins) return { column: c };
  }

  // 3. Minimax com poda Alfa-Beta (profundidade 4 para visão tática antecipada de trincas)
  const scoredMoves = [];
  for (const c of validColumns) {
    const r = getLowestRow(board, c);
    board[r][c] = player;
    const score = minimax(board, 4, -Infinity, Infinity, false);
    board[r][c] = null;
    scoredMoves.push({ column: c, score });
  }

  scoredMoves.sort((a, b) => b.score - a.score);
  const maxScore = scoredMoves[0].score;
  const bestColumns = scoredMoves.filter((m) => m.score === maxScore);
  const chosen = bestColumns[Math.floor(Math.random() * bestColumns.length)].column;

  return { column: chosen };
}

function executeComputerMove() {
  if (!isComputerTurn() || raceAnimationActive) return;
  const kind = currentGame.kind;

  if (kind === "board-race") {
    startRaceRoll();
    return;
  }

  let move = null;
  if (kind === "tic-tac-toe") {
    move = getComputerTicTacToeMove(currentGame.board);
  } else if (kind === "dots-and-boxes") {
    move = getComputerDotsAndBoxesMove(currentGame);
  } else if (kind === "hangman") {
    move = getComputerHangmanMove(currentGame);
  } else if (kind === "chess") {
    move = getComputerChessMove(currentGame);
  } else if (kind === "checkers") {
    move = getComputerCheckersMove(currentGame);
  } else if (kind === "connect-four") {
    move = getComputerConnectFourMove(currentGame);
  }

  if (move) {
    playMove(move);
    if (kind === "hangman" && currentGame.phase === "passing-device" && playMode === "cpu") {
      playMove({ action: "start-guessing" });
    }
  }
}

let pyodide;
let currentGame;
let installPrompt = window.deferredInstallPrompt;
let toastTimer;
let funeralAnimationTimer;
let chessSelectedSquare = null;
let chessPromotionMove = null;
let raceVisualPositions;
let raceAnimationActive = false;
let raceAnimationPlayer;
let raceHopPlayer;
let raceBoardIsDragging = false;
let raceCameraBase = { x: 0, y: 0, zoom: 1 };
let raceCameraOffsetX = 0;
let raceCameraOffsetY = 0;
let raceCameraAnchorHouse = 1;
let raceCameraHouseSpacing = 70;
let raceManualCameraHouse;
let raceSelectedHouse;
let raceIgnoreNextClick = false;
let raceFurthestHouseReached = 1;
let raceLastVisibleHouse = 0;
let raceExploredHouseThrough = 1;
const RACE_HOUSE_LOOKAHEAD = 6;
const RACE_SCENE_WIDTH = 1000;
const RACE_SCENE_HEIGHT = 3000;
const RACE_CAMERA_PERSPECTIVE = 3000;
const RACE_CAMERA_TILT = 14 * Math.PI / 180;
const RACE_CAMERA_MAX_ZOOM = 4;
const RACE_CAMERA_MAX_NEAR_SCALE = 1;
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
      "board-race": stored["board-race"] || { X: 0, O: 0 },
      chess: stored.chess || { X: 0, O: 0 },
      checkers: stored.checkers || { X: 0, O: 0 },
      "connect-four": stored["connect-four"] || { X: 0, O: 0 },
    };
  } catch (error) {
    console.error("Não foi possível carregar o placar salvo:", error);
    showToast("O placar salvo não pôde ser carregado; a partida começará com zero pontos.");
    return {
      "tic-tac-toe": { X: 0, O: 0 },
      "dots-and-boxes": { X: 0, O: 0 },
      hangman: { X: 0, O: 0 },
      "board-race": { X: 0, O: 0 },
      chess: { X: 0, O: 0 },
      checkers: { X: 0, O: 0 },
      "connect-four": { X: 0, O: 0 },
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
  if (playMode === "cpu" && mark === "O") {
    return "Computador 🤖";
  }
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
  if (kind === "hangman") {
    currentHangmanHint = "";
    if (playMode === "cpu") {
      startingPlayer = "O";
    }
  }
  closeRaceRollOverlay();
  raceVisualPositions = undefined;
  raceAnimationActive = false;
  raceAnimationPlayer = undefined;
  raceHopPlayer = undefined;
  if (kind === "board-race") {
    raceFurthestHouseReached = 1;
    raceLastVisibleHouse = 0;
    raceExploredHouseThrough = 1;
    raceCameraOffsetX = 0;
    raceCameraOffsetY = 0;
    raceCameraBase = { x: 0, y: 0, zoom: 1 };
    raceCameraAnchorHouse = 1;
    raceCameraHouseSpacing = 70;
    raceManualCameraHouse = undefined;
    raceSelectedHouse = undefined;
  }
  chessSelectedSquare = null;
  chessPromotionMove = null;
  chessOverlayDismissed = false;
  checkersSelectedSquare = null;
  checkersOverlayDismissed = false;
  arcadeOverlayDismissed = false;
  currentGame = JSON.parse(pyodide.globals.get("create_game_json")(kind, size, startingPlayer));
  currentGame.player_names = { ...playerNames };
  window.currentGame = currentGame;
  elements.newGameButton.disabled = false;
  elements.resetGameButton.disabled = false;
  elements.title.textContent = gameNames[kind];
  document.title = `${gameNames[kind]} | Jogos de Papel`;
  const isP2P = window.P2PManager && typeof window.P2PManager.isConnected === "function" && window.P2PManager.isConnected();
  elements.gameEyebrow.textContent = isP2P ? "DUELO WI-FI · P2P" : playMode === "cpu" ? "1 JOGADOR · VS COMPUTADOR" : "DUELO LOCAL";
  elements.gameContent.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
  renderGame();
}

function getRaceScenePoint(progress) {
  const house = 1 + progress * (currentGame.finish - 1);
  const houseOffset = house - raceCameraAnchorHouse;
  const scale = Math.min(
    RACE_CAMERA_MAX_NEAR_SCALE,
    0.13 + 0.87 * Math.exp(-houseOffset / 5),
  );
  return {
    x: RACE_SCENE_WIDTH / 2 + Math.sin(progress * Math.PI * 5) * 320 * scale,
    y: RACE_SCENE_HEIGHT * 0.62 - houseOffset * raceCameraHouseSpacing,
    scale,
  };
}

function getRaceTrailPath(points, sideDepth = 0) {
  const leftEdge = points.map(({ x, y, scale }) => ({
    x: x - 90 * scale,
    y: y + sideDepth * scale,
  }));
  const rightEdge = [...points].reverse().map(({ x, y, scale }) => ({
    x: x + 90 * scale,
    y: y + sideDepth * scale,
  }));
  return [...leftEdge, ...rightEdge]
    .map(({ x, y }, index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ") + " Z";
}

function getRaceSceneryType(house) {
  if ([18, 36].includes(house)) return "dam";
  if ([10, 28, 44].includes(house)) return "cabin";
  if (house % 3 === 0) return "tree";
  return house % 2 === 0 ? "bush" : undefined;
}

function createRaceSceneryArt(type, house) {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("class", "race-scenery-art");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");

  const shape = (tag, attributes) => {
    const element = document.createElementNS(namespace, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    svg.append(element);
  };

  if (type === "tree") {
    const foliage = ["#315e43", "#3a6a49", "#426f4c"][house % 3];
    shape("ellipse", { cx: 50, cy: 94, rx: 30, ry: 5, fill: "#101a19", opacity: ".4" });
    shape("path", { d: "M43 94 48 51h14l7 43z", fill: "#69452d" });
    shape("path", { d: "m51 5-24 34h13L19 57h22L28 75h47L61 57h21L63 39h12z", fill: foliage, stroke: "#9bad72", "stroke-width": "2" });
    shape("path", { d: "m50 17-11 20h8L33 52h15L38 68h24L51 52h12L51 37h8z", fill: "#83a65d", opacity: ".4" });
  } else if (type === "cabin") {
    const wall = house % 2 ? "#b97750" : "#c5a366";
    shape("ellipse", { cx: 50, cy: 91, rx: 43, ry: 7, fill: "#101a19", opacity: ".4" });
    shape("rect", { x: 15, y: 42, width: 70, height: 48, rx: 3, fill: wall, stroke: "#e5c992", "stroke-width": "3" });
    shape("path", { d: "m8 45 42-36 42 36z", fill: "#593d36", stroke: "#b7835d", "stroke-width": "3", "stroke-linejoin": "round" });
    shape("rect", { x: 28, y: 54, width: 16, height: 15, rx: 2, fill: "#9bd5ca", stroke: "#503f35", "stroke-width": "3" });
    shape("rect", { x: 59, y: 60, width: 15, height: 30, rx: 2, fill: "#4b3730" });
    shape("rect", { x: 69, y: 16, width: 10, height: 20, fill: "#88745b" });
  } else if (type === "bush") {
    const leaf = ["#53794d", "#668753", "#466b4d"][house % 3];
    shape("ellipse", { cx: 50, cy: 91, rx: 42, ry: 7, fill: "#101a19", opacity: ".4" });
    shape("path", { d: "M12 82q-7-21 10-28 1-23 23-19 18-21 35-2 23-2 19 24 11 19-9 27z", fill: leaf, stroke: "#9bad72", "stroke-width": "3" });
    shape("circle", { cx: 34, cy: 56, r: 12, fill: "#83a65d", opacity: ".52" });
    shape("circle", { cx: 62, cy: 45, r: 14, fill: "#83a65d", opacity: ".42" });
    shape("circle", { cx: 76, cy: 66, r: 10, fill: "#83a65d", opacity: ".48" });
    shape("circle", { cx: 24, cy: 74, r: 2, fill: "#e5d47d" });
    shape("circle", { cx: 72, cy: 81, r: 2, fill: "#e5d47d" });
  } else {
    shape("path", { d: "M2 68q24-17 48 0t48 0v30H2z", fill: "#4b9b9b" });
    shape("path", { d: "M4 78q23-13 46 0t46 0", fill: "none", stroke: "#a2ded0", "stroke-width": "4", opacity: ".8" });
    shape("path", { d: "m22 34 58 7 11 38H10z", fill: "#68746c", stroke: "#c5c6a9", "stroke-width": "4", "stroke-linejoin": "round" });
    shape("path", { d: "m16 53 70 8M13 68l76 7", fill: "none", stroke: "#89958a", "stroke-width": "3", opacity: ".8" });
    shape("path", { d: "M27 37v11m20-9v12m20-10v12", stroke: "#3d4949", "stroke-width": "3" });
  }
  return svg;
}

function createRaceScenery(type, house, point, side, visibleThrough) {
  const dimensions = {
    tree: { width: 120, height: 170 },
    bush: { width: 95, height: 72 },
    cabin: { width: 170, height: 130 },
    dam: { width: 210, height: 105 },
  }[type];
  const scenery = document.createElement("div");
  scenery.className = `race-scenery race-scenery-${type}`;
  scenery.dataset.house = String(house);
  scenery.setAttribute("aria-hidden", "true");
  const scale = point.scale;
  const centerX = point.x + side * (90 + dimensions.width / 2 + 20) * scale;
  const bottomY = point.y + 29 * scale;
  scenery.style.left = `${(centerX / RACE_SCENE_WIDTH) * 100}%`;
  scenery.style.top = `${((bottomY - dimensions.height * scale) / RACE_SCENE_HEIGHT) * 100}%`;
  scenery.style.width = `${(dimensions.width * scale / RACE_SCENE_WIDTH) * 100}%`;
  scenery.style.height = `${(dimensions.height * scale / RACE_SCENE_HEIGHT) * 100}%`;
  scenery.style.zIndex = String(Math.max(1, Math.round(scale * 45)));
  scenery.classList.toggle("is-unrevealed", house > visibleThrough);
  scenery.append(createRaceSceneryArt(type, house));
  return scenery;
}

function createRaceRoadSign(effect, house, point, side, scenePixelRatio, visibleThrough, showLabel) {
  const sign = document.createElement("button");
  sign.type = "button";
  sign.className = "race-road-sign";
  sign.dataset.house = String(house);
  sign.setAttribute("aria-label", `Ver efeito da casa ${house}: ${effect.label}`);
  sign.setAttribute("aria-expanded", String(showLabel));
  sign.classList.toggle("is-detail-visible", showLabel);
  const scale = point.scale;
  const centerX = point.x + side * 180 * scale;
  const topY = point.y - 71 * scale;
  sign.style.left = `${(centerX / RACE_SCENE_WIDTH) * 100}%`;
  sign.style.top = `${(topY / RACE_SCENE_HEIGHT) * 100}%`;
  sign.style.width = `${(140 * scale / RACE_SCENE_WIDTH) * 100}%`;
  sign.style.height = `${(100 * scale / RACE_SCENE_HEIGHT) * 100}%`;
  sign.style.zIndex = String(Math.round(scale * 100) + 1);
  sign.style.setProperty("--sign-font-size", `${Math.max(7, 13 * scale * scenePixelRatio)}px`);
  sign.classList.toggle("is-unrevealed", house > visibleThrough);

  const post = document.createElement("span");
  post.className = "race-road-sign-post";
  const board = document.createElement("span");
  board.className = "race-road-sign-board";
  const icon = document.createElement("span");
  icon.className = "race-road-sign-icon";
  icon.textContent = {
    advance: "↑",
    back: "↓",
    skip: "Ⅱ",
    reroll: "↻",
    "return-to-start": "↶",
    "return-to-house": "⇣",
  }[effect.type];
  const label = document.createElement("span");
  label.className = "race-road-sign-label";
  label.textContent = effect.label;
  board.append(icon, label);
  sign.append(post, board);
  return sign;
}

function renderRaceDieFace(die, value) {
  die.replaceChildren();
  die.classList.toggle("is-unrolled", !value);
  die.setAttribute("aria-label", value ? `Dado: ${value}` : "Dado aguardando jogada");
  if (!value) return;

  const activeDots = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  }[value];
  for (let index = 0; index < 9; index += 1) {
    const dot = document.createElement("span");
    dot.className = `race-die-dot${activeDots.includes(index) ? " is-active" : ""}`;
    die.append(dot);
  }
}

function renderRaceCubeFaces() {
  elements.raceRollCube.querySelectorAll(".race-cube-face").forEach((face) => {
    renderRaceDieFace(face, Number(face.dataset.value));
  });
}

const OFFLINE_CACHED_KEY = "joga-junto-pyodide-cached";

/**
 * Salva explicitamente os recursos do motor Pyodide no Cache Storage e marca a persistência local
 */
async function markPyodideAsCached() {
  localStorage.setItem(OFFLINE_CACHED_KEY, "true");
  try {
    if ("caches" in window) {
      const cache = await caches.open("joga-junto-runtime-v1");
      const urlsToCache = [
        `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`,
        `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.asm.wasm`,
        `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.asm.js`,
        `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/python_stdlib.zip`,
      ];
      for (const url of urlsToCache) {
        const match = await cache.match(url);
        if (!match) {
          try {
            const resp = await fetch(url, { mode: "cors" });
            if (resp.ok) await cache.put(url, resp);
          } catch (e) {
            Logger.debug("CachePut", `Aviso ao persistir ${url}:`, e);
          }
        }
      }
    }
  } catch (err) {
    Logger.warn("CacheMark", "Erro ao gravar no Cache Storage:", err);
  }
}

/**
 * Verifica se os arquivos do Pyodide e módulos já estão salvos e disponíveis offline
 */
async function isPyodideCached() {
  if (localStorage.getItem(OFFLINE_CACHED_KEY) === "true") {
    return true;
  }
  if ("caches" in window) {
    try {
      const runtimeCache = await caches.open("joga-junto-runtime-v1");
      const keys = await runtimeCache.keys();
      if (keys.length > 0) {
        localStorage.setItem(OFFLINE_CACHED_KEY, "true");
        return true;
      }
    } catch (err) {
      Logger.debug("CacheCheck", "Erro ao verificar runtime cache:", err);
    }
  }
  return false;
}

/**
 * Atualiza os badges de status de cada card na tela inicial
 */
async function updateAllOfflineBadges() {
  const isCached = await isPyodideCached();
  const badges = document.querySelectorAll(".card-offline-badge");
  badges.forEach((badge) => {
    if (isCached) {
      badge.className = "card-offline-badge is-offline-ready";
      badge.innerHTML = `<span class="badge-icon">✔️</span> <span class="badge-text">Offline</span>`;
      badge.title = "Pronto para jogar offline (dados salvos no dispositivo)";
    } else {
      badge.className = "card-offline-badge is-online-only";
      badge.innerHTML = `<span class="badge-icon">🌐</span> <span class="badge-text">Online</span>`;
      badge.title = "Requer download inicial ao abrir o jogo";
    }
  });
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

  const tagsGroup = document.createElement("div");
  tagsGroup.className = "card-tags-group";

  const category = document.createElement("span");
  category.className = "card-tag";
  category.textContent = game.category;

  const offlineBadge = document.createElement("span");
  offlineBadge.className = "card-offline-badge is-checking";
  offlineBadge.dataset.offlineBadge = game.kind;
  offlineBadge.innerHTML = `<span class="badge-icon">🌐</span> <span class="badge-text">Online</span>`;
  offlineBadge.title = "Verificando disponibilidade offline...";

  tagsGroup.append(category, offlineBadge);
  topLine.append(icon, tagsGroup);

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

  playButton.addEventListener("click", (e) => {
    if (window.P2PManager && window.P2PManager.isConnected()) {
      e.preventDefault();
      if (window.P2PManager.getRole() === "guest") {
        showToast("Aguarde o Criador da Sala escolher o jogo no catálogo 📡");
        return;
      }
      const size = selectedGameSize(game);
      window.P2PManager.sendMessage({
        type: "SELECT_GAME",
        gameKind: game.kind,
        size: size,
      });
      launchGameInApp(game.kind, size);
      return;
    }

    if (elements.homeScreen && elements.gameContent) {
      e.preventDefault();
      launchGameInApp(game.kind, selectedGameSize(game));
    }
  });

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

function renderGameCards(filter = "all") {
  const grid = document.querySelector(".game-grid");
  const games = filter === "all" ? gameCatalog : gameCatalog.filter((game) => game.category === filter);
  grid.replaceChildren(...games.map(createGameCard));
  document.querySelector(".game-count").textContent = `${String(games.length).padStart(2, "0")} ${games.length === 1 ? "JOGO" : "JOGOS"}`;
  updateAllOfflineBadges();
}

function setupGameFilters() {
  document.querySelectorAll(".game-filter").forEach((button) => {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter || "all";
      document.querySelectorAll(".game-filter").forEach((item) => {
        const isActive = item === button;
        item.classList.toggle("is-active", isActive);
        item.setAttribute("aria-pressed", String(isActive));
      });
      renderGameCards(filter);
    });
  });
}

function selectedGameSize(game) {
  return game.sizeControl ? Number(game.sizeControl.options[0].gameSize) : 3;
}

function gameHasMoves(game) {
  if (game.kind === "hangman") return game.phase !== "setting-word";
  if (game.kind === "board-race") {
    return Boolean(game.last_event) || Object.values(game.positions).some((position) => position > 1);
  }
  if (game.kind === "chess" || game.kind === "checkers") {
    return Boolean(game.last_move) || game.fullmove_number > 1 || Boolean(game.captured?.X?.length) || Boolean(game.captured?.O?.length);
  }
  if (game.kind === "connect-four") {
    return Boolean(game.last_move) || game.board.some((row) => row.some(Boolean));
  }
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

function confirmGameReset({ fromRemoteP2P = false } = {}) {
  if (!currentGame) return;
  if (elements.resetDialog && elements.resetDialog.open) elements.resetDialog.close();
  const kind = currentGame.kind;
  const size = currentGame.columns || 3;
  scores[kind] = { X: 0, O: 0 };
  const scoresSaved = saveScores();
  sizeSelectionLocked.delete(kind);
  const startingPlayer = (kind === "hangman" && playMode === "cpu") ? "O" : "X";
  newGame(kind, size, startingPlayer);
  if (!fromRemoteP2P && window.P2PManager && window.P2PManager.isConnected()) {
    window.P2PManager.sendMessage({ type: "RESET_GAME" });
  }
  if (scoresSaved) showToast("Jogo e placar zerados.");
}

function startNewMatch({ fromRemoteP2P = false } = {}) {
  if (!currentGame) return;
  let startingPlayer = currentGame.starting_player === "X" ? "O" : "X";
  if (currentGame.kind === "hangman" && playMode === "cpu") {
    startingPlayer = "O";
  }
  sizeSelectionLocked.add(currentGame.kind);
  newGame(currentGame.kind, currentGame.columns || 3, startingPlayer);
  if (!fromRemoteP2P && window.P2PManager && window.P2PManager.isConnected()) {
    window.P2PManager.sendMessage({ type: "NEW_MATCH" });
  }
  const message = currentGame.kind === "hangman"
    ? (playMode === "cpu" ? "Nova palavra sorteada pelo computador! Placar mantido." : `${getPlayerName(startingPlayer)} escolhe a palavra na nova partida. Placar mantido.`)
    : `${getPlayerName(startingPlayer)} começa a nova partida. Placar mantido.`;
  showToast(message);
}

function isP2PBlocked() {
  if (window.P2PManager && window.P2PManager.isConnected()) {
    return !window.P2PManager.isMyTurn();
  }
  return false;
}

function playMove(move, { deferRaceAnimation = false, fromRemoteP2P = false } = {}) {
  try {
    if (!fromRemoteP2P && isP2PBlocked()) {
      showToast(`Aguarde a jogada de ${getPlayerName(currentGame.current_player)}...`);
      return;
    }
    const previousGame = currentGame;
    const previousWinner = currentGame.winner;
    currentGame = JSON.parse(
      pyodide.globals.get("apply_move_json")(
        JSON.stringify(currentGame),
        JSON.stringify(move),
      ),
    );
    window.currentGame = currentGame;
    if (gameHasMoves(currentGame)) sizeSelectionLocked.add(currentGame.kind);
    recordWinner(previousWinner, currentGame.winner);

    if (!fromRemoteP2P && window.P2PManager && window.P2PManager.isConnected()) {
      window.P2PManager.sendMessage({ type: "MOVE", move });
    }

    if (previousGame.kind === "board-race" && move.action === "roll" && currentGame.last_roll) {
      if (deferRaceAnimation) {
        raceVisualPositions = { ...previousGame.positions };
        renderGame();
        return { previousGame, nextGame: currentGame };
      }
      animateRaceMovement(previousGame, currentGame).catch((error) => {
        console.error("Não foi possível animar o movimento no tabuleiro:", error);
        finishRaceAnimation();
        showToast("A animação falhou; os peões foram atualizados.");
      });
    } else {
      raceVisualPositions = undefined;
      renderGame();
    }
  } catch (error) {
    raceAnimationActive = false;
    raceVisualPositions = undefined;
    raceAnimationPlayer = undefined;
    elements.newGameButton.disabled = false;
    elements.resetGameButton.disabled = false;
    if (elements.raceFloatingDie) {
      elements.raceFloatingDie.disabled = Boolean(currentGame.winner);
    }
    showToast(error.message || "Não foi possível fazer essa jogada.");
  }
}

function startRaceRoll() {
  if (currentGame?.kind !== "board-race" || raceAnimationActive || currentGame.winner) return;
  elements.raceFloatingDie.blur();
  raceManualCameraHouse = undefined;
  raceSelectedHouse = undefined;
  raceCameraOffsetX = 0;
  raceCameraOffsetY = 0;
  if (currentGame.skip_turns[currentGame.current_player]) {
    playMove({ action: "roll" });
    return;
  }
  rollRaceSequence();
}

async function rollRaceSequence() {
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  raceAnimationActive = true;
  raceAnimationPlayer = currentGame.current_player;
  elements.newGameButton.disabled = true;
  elements.resetGameButton.disabled = true;
  elements.raceFloatingDie.hidden = true;
  elements.raceRollOverlay.hidden = false;
  elements.raceRollOverlay.classList.remove("is-entering", "is-rolling", "is-landed", "is-leaving");
  renderRaceCubeFaces();
  elements.raceRollCaption.textContent = "O dado está chegando...";
  elements.raceRollDie.setAttribute("aria-label", "Dado chegando");
  void elements.raceRollOverlay.offsetWidth;
  elements.raceRollOverlay.classList.add("is-entering");

  try {
    const moveResult = playMove({ action: "roll" }, { deferRaceAnimation: true });
    if (!moveResult?.nextGame.last_roll) {
      closeRaceRollOverlay();
      raceAnimationActive = false;
      raceAnimationPlayer = undefined;
      elements.newGameButton.disabled = false;
      elements.resetGameButton.disabled = false;
      renderGame();
      return;
    }

    await new Promise((resolve) => window.setTimeout(resolve, reducedMotion ? 0 : 600));
    elements.raceRollOverlay.classList.remove("is-entering");
    elements.raceRollOverlay.classList.add("is-rolling");
    elements.raceRollCaption.textContent = "O dado está rolando...";
    elements.raceRollDie.setAttribute("aria-label", "Dado rolando");
    await animateRaceCube(moveResult.nextGame.last_roll, reducedMotion);
    elements.raceRollDie.setAttribute("aria-label", `Dado parado no ${moveResult.nextGame.last_roll}`);
    elements.raceRollCaption.textContent = `Saiu ${moveResult.nextGame.last_roll}!`;
    elements.raceRollOverlay.classList.add("is-landed");
    await new Promise((resolve) => window.setTimeout(resolve, reducedMotion ? 0 : 480));
    elements.raceRollOverlay.classList.add("is-leaving");
    await new Promise((resolve) => window.setTimeout(resolve, reducedMotion ? 0 : 240));
    closeRaceRollOverlay();
    await animateRaceMovement(moveResult.previousGame, moveResult.nextGame);
  } catch (error) {
    closeRaceRollOverlay();
    raceVisualPositions = undefined;
    raceAnimationActive = false;
    raceAnimationPlayer = undefined;
    elements.newGameButton.disabled = false;
    elements.resetGameButton.disabled = false;
    renderGame();
    console.error("Não foi possível concluir a rolagem do dado:", error);
    showToast("Não foi possível concluir a jogada.");
  }
}

async function animateRaceCube(value, reducedMotion) {
  const finalRotation = {
    1: { x: 720, y: 720 },
    2: { x: 720, y: 630 },
    3: { x: 720, y: 900 },
    4: { x: 720, y: 810 },
    5: { x: 630, y: 720 },
    6: { x: 810, y: 720 },
  }[value];
  const centerTransform = `translateZ(-${elements.raceRollCube.offsetWidth / 2}px)`;
  const targetTransform =
    `${centerTransform} rotateX(${finalRotation.x}deg) rotateY(${finalRotation.y}deg) rotateZ(720deg)`;
  elements.raceRollCube.style.transform = centerTransform;
  if (reducedMotion) {
    elements.raceRollCube.style.transform = targetTransform;
    return;
  }

  const animation = elements.raceRollCube.animate([
    { offset: 0, transform: `${centerTransform} rotateX(0deg) rotateY(0deg) rotateZ(0deg)` },
    { offset: 0.24, transform: `${centerTransform} rotateX(300deg) rotateY(390deg) rotateZ(240deg)` },
    { offset: 0.52, transform: `${centerTransform} rotateX(510deg) rotateY(570deg) rotateZ(450deg)` },
    { offset: 0.76, transform: `${centerTransform} rotateX(630deg) rotateY(630deg) rotateZ(600deg)` },
    { offset: 1, transform: targetTransform },
  ], {
    duration: 2600,
    easing: "cubic-bezier(.42, 0, .58, 1)",
    fill: "forwards",
  });
  await animation.finished;
  elements.raceRollCube.style.transform = targetTransform;
  animation.cancel();
}

function closeRaceRollOverlay() {
  elements.raceRollOverlay.hidden = true;
  elements.raceRollOverlay.classList.remove("is-entering", "is-rolling", "is-landed", "is-leaving");
  elements.raceRollCube.style.removeProperty("transform");
}

async function animateRaceMovement(previousGame, nextGame) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    raceVisualPositions = undefined;
    raceAnimationActive = true;
    finishRaceAnimation();
    return;
  }
  const player = previousGame.current_player;
  const start = previousGame.positions[player];
  const landing = Math.min(nextGame.finish, start + nextGame.last_roll);
  const destination = nextGame.positions[player];
  const rolledPath = Array.from({ length: landing - start }, (_, index) => start + index + 1);
  const effectPath = [];
  if (destination > landing) {
    for (let house = landing + 1; house <= destination; house += 1) effectPath.push(house);
  } else if (destination < landing) {
    for (let house = landing - 1; house >= destination; house -= 1) effectPath.push(house);
  }

  raceVisualPositions = { ...previousGame.positions };
  raceAnimationActive = true;
  raceAnimationPlayer = player;
  renderGame();

  for (const house of rolledPath) {
    await new Promise((resolve) => window.setTimeout(resolve, 165));
    raceVisualPositions[player] = house;
    raceHopPlayer = player;
    renderGame();
    if (house === landing && (destination !== landing || nextGame.special_spaces[String(landing)])) {
      await new Promise((resolve) => window.setTimeout(resolve, 380));
    }
  }
  for (const house of effectPath) {
    await new Promise((resolve) => window.setTimeout(resolve, 95));
    raceVisualPositions[player] = house;
    raceHopPlayer = player;
    renderGame();
  }
  await new Promise((resolve) => window.setTimeout(resolve, nextGame.winner ? 450 : 180));
  finishRaceAnimation();
}

function finishRaceAnimation() {
  raceVisualPositions = undefined;
  raceAnimationActive = false;
  raceAnimationPlayer = undefined;
  raceHopPlayer = undefined;
  elements.newGameButton.disabled = false;
  elements.resetGameButton.disabled = false;
  renderGame();
}

function getRaceCameraPoint(house, sceneWidth, sceneHeight) {
  const point = getRaceScenePoint((house - 1) / (currentGame.finish - 1));
  const pixelRatio = sceneWidth / RACE_SCENE_WIDTH;
  const distanceFromCamera = sceneHeight - point.y * pixelRatio;
  const perspectiveScale = RACE_CAMERA_PERSPECTIVE /
    (RACE_CAMERA_PERSPECTIVE + distanceFromCamera * Math.sin(RACE_CAMERA_TILT));

  return {
    x: sceneWidth / 2 + (point.x * pixelRatio - sceneWidth / 2) * perspectiveScale,
    y: sceneHeight - distanceFromCamera * Math.cos(RACE_CAMERA_TILT) * perspectiveScale,
    width: 110 * point.scale * pixelRatio * perspectiveScale,
    height: 58 * point.scale * pixelRatio * perspectiveScale,
    scale: point.scale * perspectiveScale,
  };
}

function applyRaceCameraTransform(scene = elements.board.querySelector(".race-scene")) {
  if (!scene) return;
  scene.style.transform =
    `translate3d(${raceCameraBase.x + raceCameraOffsetX}px, ${raceCameraBase.y + raceCameraOffsetY}px, 0) scale(${raceCameraBase.zoom})`;
}

function updateRaceCamera(scene, positions) {
  if (!raceBoardIsDragging) {
    const sceneWidth = scene.clientWidth;
    const sceneHeight = scene.clientHeight;
    const viewportWidth = elements.board.clientWidth;
    const viewportHeight = elements.board.clientHeight;
    const focusHouses = raceManualCameraHouse === undefined
      ? [positions.X, positions.O]
      : [raceManualCameraHouse, raceManualCameraHouse];
    const points = focusHouses.map((house) => {
      const point = getRaceCameraPoint(house, sceneWidth, sceneHeight);
      return {
        scale: point.scale,
        left: point.x - point.width / 2,
        right: point.x + point.width / 2,
        top: point.y - point.height / 2,
        bottom: point.y + point.height / 2,
      };
    });
    const bounds = {
      left: Math.min(...points.map(({ left }) => left)),
      right: Math.max(...points.map(({ right }) => right)),
      top: Math.min(...points.map(({ top }) => top)),
      bottom: Math.max(...points.map(({ bottom }) => bottom)),
    };
    const averageHouseScale = points.reduce((total, point) => total + point.scale, 0) / points.length;
    const desiredZoom = Math.min(RACE_CAMERA_MAX_ZOOM, 1.4 / averageHouseScale);
    const fitZoom = Math.min(
      (viewportWidth - 48) / (bounds.right - bounds.left),
      (viewportHeight - 108) / (bounds.bottom - bounds.top),
    );
    const zoom = Math.min(desiredZoom, fitZoom);
    const centerX = (bounds.left + bounds.right) / 2;
    const centerY = (bounds.top + bounds.bottom) / 2;
    const visibleHeight = (bounds.bottom - bounds.top) * zoom;
    const anchorY = Math.max(
      24 + visibleHeight / 2,
      Math.min(
        viewportHeight - 76 - visibleHeight / 2,
        viewportHeight * (raceManualCameraHouse === undefined ? 0.68 : 0.52),
      ),
    );
    raceCameraBase = {
      x: viewportWidth / 2 - centerX * zoom,
      y: anchorY - centerY * zoom,
      zoom,
    };
    raceCameraOffsetX = 0;
    raceCameraOffsetY = 0;
  }
  applyRaceCameraTransform(scene);
}

function revealRaceHousesInViewport() {
  if (currentGame?.kind !== "board-race") return;
  const viewport = elements.boardScroll.getBoundingClientRect();
  let furthestVisibleHouse = raceExploredHouseThrough;

  for (const object of elements.board.querySelectorAll(".is-unrevealed[data-house]")) {
    const bounds = object.getBoundingClientRect();
    const intersectsViewport =
      bounds.bottom > viewport.top &&
      bounds.top < viewport.bottom &&
      bounds.right > viewport.left &&
      bounds.left < viewport.right;
    if (intersectsViewport) {
      furthestVisibleHouse = Math.max(furthestVisibleHouse, Number(object.dataset.house));
    }
  }

  if (furthestVisibleHouse <= raceExploredHouseThrough) return;
  const previousExploredHouse = raceExploredHouseThrough;
  raceExploredHouseThrough = furthestVisibleHouse;
  const naturalHorizon = Math.min(
    currentGame.finish,
    raceFurthestHouseReached + RACE_HOUSE_LOOKAHEAD,
  );
  const visibleThrough = Math.min(
    currentGame.finish,
    Math.max(naturalHorizon, raceExploredHouseThrough),
  );
  for (const object of elements.board.querySelectorAll(".is-unrevealed[data-house]")) {
    const house = Number(object.dataset.house);
    if (house > visibleThrough) continue;
    object.classList.remove("is-unrevealed");
    if (object.matches(".race-cell")) {
      object.removeAttribute("aria-hidden");
      if (house > previousExploredHouse) object.classList.add("is-unveiling");
    }
  }
  raceLastVisibleHouse = Math.max(raceLastVisibleHouse, visibleThrough);
  const track = elements.board.querySelector(".race-track");
  track?.setAttribute(
    "aria-label",
    visibleThrough === currentGame.finish
      ? `Trilha completa com ${currentGame.finish} casas`
      : `Trilha com ${currentGame.finish} casas; visíveis até a casa ${visibleThrough}`,
  );
}

function focusRaceCameraOnHouse(house, showDetails = false) {
  raceManualCameraHouse = house;
  raceSelectedHouse = showDetails ? house : undefined;
  raceCameraAnchorHouse = house;
  raceCameraHouseSpacing = 70;
  raceCameraOffsetX = 0;
  raceCameraOffsetY = 0;
  renderGame();
}

function focusRaceCameraOnVisibleHouse() {
  const viewport = elements.board.getBoundingClientRect();
  const focusX = viewport.left + viewport.width / 2;
  const focusY = viewport.top + viewport.height * 0.52;
  let closestHouse;
  let closestDistance = Infinity;

  for (const cell of elements.board.querySelectorAll(".race-cell")) {
    const bounds = cell.getBoundingClientRect();
    const distance = Math.hypot(
      bounds.left + bounds.width / 2 - focusX,
      bounds.top + bounds.height / 2 - focusY,
    );
    if (distance < closestDistance) {
      closestDistance = distance;
      closestHouse = Number(cell.dataset.house);
    }
  }

  if (closestHouse === undefined) return;
  focusRaceCameraOnHouse(closestHouse);
}

function initializeRaceBoardNavigation() {
  const viewport = elements.boardScroll;
  let pointerStart;

  viewport.addEventListener("pointerdown", (event) => {
    if (
      currentGame?.kind !== "board-race" ||
      raceAnimationActive ||
      event.button !== 0 ||
      event.target.closest("button, a, input")
    ) return;
    raceIgnoreNextClick = false;
    pointerStart = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX: raceCameraOffsetX,
      offsetY: raceCameraOffsetY,
      didMove: false,
    };
    raceBoardIsDragging = true;
    viewport.classList.add("is-dragging");
    viewport.setPointerCapture(event.pointerId);
  });

  viewport.addEventListener("pointermove", (event) => {
    if (!pointerStart || event.pointerId !== pointerStart.pointerId) return;
    const deltaX = event.clientX - pointerStart.x;
    const deltaY = event.clientY - pointerStart.y;
    pointerStart.didMove ||= Math.hypot(deltaX, deltaY) > 4;
    raceCameraOffsetX = pointerStart.offsetX + deltaX;
    raceCameraOffsetY = pointerStart.offsetY + deltaY;
    applyRaceCameraTransform();
    revealRaceHousesInViewport();
  });

  const stopDragging = (event) => {
    if (!pointerStart || event.pointerId !== pointerStart.pointerId) return;
    const shouldRefocus = pointerStart.didMove && event.type === "pointerup";
    pointerStart = undefined;
    raceBoardIsDragging = false;
    viewport.classList.remove("is-dragging");
    if (viewport.hasPointerCapture(event.pointerId)) {
      viewport.releasePointerCapture(event.pointerId);
    }
    if (shouldRefocus) {
      raceIgnoreNextClick = true;
      window.setTimeout(() => {
        raceIgnoreNextClick = false;
      }, 0);
      focusRaceCameraOnVisibleHouse();
    }
  };
  viewport.addEventListener("pointerup", stopDragging);
  viewport.addEventListener("pointercancel", stopDragging);
  viewport.addEventListener("lostpointercapture", stopDragging);
  viewport.addEventListener("keydown", (event) => {
    if (currentGame?.kind !== "board-race" || raceAnimationActive) return;
    const distance = event.shiftKey ? 180 : 60;
    if (event.key === "ArrowUp") raceCameraOffsetY += distance;
    else if (event.key === "ArrowDown") raceCameraOffsetY -= distance;
    else if (event.key === "ArrowLeft") raceCameraOffsetX += distance;
    else if (event.key === "ArrowRight") raceCameraOffsetX -= distance;
    else return;
    event.preventDefault();
    applyRaceCameraTransform();
    revealRaceHousesInViewport();
    focusRaceCameraOnVisibleHouse();
  });
  viewport.addEventListener("click", (event) => {
    if (raceIgnoreNextClick || raceAnimationActive) return;
    const target = event.target.closest(".race-road-sign, .race-cell");
    if (!target || target.classList.contains("is-unrevealed")) return;
    focusRaceCameraOnHouse(Number(target.dataset.house), true);
  });
}

function recordWinner(previousWinner, winner) {
  if (!previousWinner && winner && winner !== "draw") {
    scores[currentGame.kind][winner] += 1;
    saveScores();
  }
}

function renderGame() {
  if (!currentGame) return;
  const isTicTacToe = currentGame.kind === "tic-tac-toe";
  const isDotsAndBoxes = currentGame.kind === "dots-and-boxes";
  const isHangman = currentGame.kind === "hangman";
  const isBoardRace = currentGame.kind === "board-race";
  const isChess = currentGame.kind === "chess";
  const isCheckers = currentGame.kind === "checkers";
  const isConnectFour = currentGame.kind === "connect-four";
  const isBoard8x8 = isChess || isCheckers;
  renderGameOptions();
  elements.board.replaceChildren();
  elements.board.className = `board ${isTicTacToe ? "board-tic" : isDotsAndBoxes ? "board-dots" : isHangman ? "board-hangman" : isBoard8x8 ? "board-chess" : isConnectFour ? "board-connect-four" : "board-race"}`;
  elements.board.setAttribute("aria-label", gameNames[currentGame.kind]);
  elements.boardScroll.classList.toggle("board-scroll-hangman", currentGame.kind === "hangman");
  elements.boardScroll.classList.toggle("board-scroll-race", isBoardRace);
  elements.boardScroll.classList.toggle("board-scroll-chess", isBoard8x8);
  elements.boardScroll.classList.toggle("board-scroll-connect-four", isConnectFour);
  if (isBoardRace) {
    elements.boardScroll.setAttribute("role", "region");
    elements.boardScroll.setAttribute("aria-label", "Trilha arrastável; use as setas para navegar");
    elements.boardScroll.tabIndex = 0;
  } else {
    raceBoardIsDragging = false;
    elements.boardScroll.classList.remove("is-dragging");
    elements.boardScroll.removeAttribute("role");
    elements.boardScroll.removeAttribute("aria-label");
    elements.boardScroll.removeAttribute("tabindex");
  }
  elements.hangmanCompanion.hidden = !isHangman;
  if (!isBoardRace) elements.raceFloatingDie.hidden = true;

  if (isTicTacToe) renderTicTacToe();
  else if (isDotsAndBoxes) renderDotsAndBoxes();
  else if (isHangman) renderHangman();
  else if (isChess) renderChess();
  else if (isCheckers) renderCheckersBoard();
  else if (isConnectFour) renderConnectFour();
  else renderBoardRace();

  if (!scores[currentGame.kind]) {
    scores[currentGame.kind] = { X: 0, O: 0 };
  }
  elements.scoreX.textContent = scores[currentGame.kind].X;
  elements.scoreO.textContent = scores[currentGame.kind].O;
  document.querySelector(".player-x .player-label").textContent = getPlayerName("X");
  document.querySelector(".player-o .player-label").textContent = getPlayerName("O");
  const activePlayer = isBoardRace && raceAnimationActive
    ? raceAnimationPlayer
    : currentGame.current_player;
  for (const mark of ["X", "O"]) {
    const playerRow = document.querySelector(`.player-${mark.toLowerCase()}`);
    const isTurn = activePlayer === mark && !currentGame.winner && !currentGame.draw;
    const activity = currentGame.kind === "hangman"
      ? mark === currentGame.word_setter ? "DEFINE A PALAVRA" : "ADIVINHA"
      : "";
    playerRow.classList.toggle("is-turn", isTurn);
    playerRow.dataset.activity = activity;
    playerRow.setAttribute("aria-label", `${getPlayerName(mark)}${isTurn ? ", jogada pendente" : ""}`);
  }
  elements.message.textContent = getGameMessage();
  const isP2P = window.P2PManager && typeof window.P2PManager.isConnected === "function" && window.P2PManager.isConnected();
  const isCpu = !isP2P && playMode === "cpu";
  const defaultTurnHint = isP2P
    ? (window.P2PManager.isMyTurn() ? "É a sua vez de jogar! 📡" : "Aguardando a jogada do oponente via Wi-Fi... 📡")
    : isCpu
      ? "Você está jogando contra o computador."
      : "Passe o dispositivo para o próximo jogador.";
  document.querySelector(".turn-hint").textContent = currentGame.kind === "hangman"
    ? isCpu ? "Adivinhe a palavra secreta sorteada pelo computador." : "Passe o dispositivo na troca de papéis; a palavra fica escondida durante os palpites."
    : isBoardRace
      ? "Se passar da casa 50, você vence ao chegar nela. Os efeitos só ativam na casa em que o dado parar."
    : currentGame.kind === "dots-and-boxes" && currentGame.columns >= 7
      ? `${defaultTurnHint} Deslize o tabuleiro para ver tudo.`
      : defaultTurnHint;

  if (elements.modeToggle) {
    if (isP2P) {
      elements.modeToggle.textContent = "📡 Wi-Fi (P2P)";
      elements.modeToggle.classList.remove("is-cpu-active");
      elements.modeToggle.classList.add("is-p2p-active");
      elements.modeToggle.disabled = true;
      elements.modeToggle.setAttribute("title", "Duelo Wi-Fi (P2P) Ativo");
    } else {
      elements.modeToggle.disabled = false;
      elements.modeToggle.textContent = isCpu ? "🤖 vs Computador" : "👥 2 Jogadores";
      elements.modeToggle.classList.toggle("is-cpu-active", isCpu);
      elements.modeToggle.classList.remove("is-p2p-active");
      elements.modeToggle.setAttribute("title", `Alternar modo (atual: ${isCpu ? "Computador" : "2 Jogadores"})`);
    }
  }

  if (elements.flipBoardButton) {
    const canFlip = isP2P && (currentGame.kind === "chess" || currentGame.kind === "checkers");
    elements.flipBoardButton.hidden = !canFlip;
    elements.flipBoardButton.setAttribute("aria-pressed", String(isBoardFlipped));
  }

  checkTriggerComputerMove();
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
  const isBlocked = isComputerTurn() || isP2PBlocked();
  currentGame.board.forEach((mark, index) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = `tic-cell${mark ? ` mark-${mark.toLowerCase()}` : ""}${winningCells.has(index) ? " winning-cell" : ""}`;
    cell.textContent = mark || "";
    cell.disabled = Boolean(mark || currentGame.winner || currentGame.draw || isBlocked);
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

  if (currentGame.winner || currentGame.draw) {
    if (!arcadeOverlayDismissed) {
      elements.board.append(createArcadeGameOverOverlay("tic-tac-toe"));
    } else {
      elements.board.append(createArcadeReopenButton());
    }
  }
}

function renderConnectFour() {
  const isBlocked = isComputerTurn() || isP2PBlocked();
  const winningSet = new Set(
    (currentGame.winning_line || []).map(([r, c]) => `${r},${c}`),
  );
  const lastMove = currentGame.last_move;

  const container = document.createElement("div");
  container.className = "connect-four-container";

  // Barra de botões de soltura superiores
  const dropRow = document.createElement("div");
  dropRow.className = "connect-four-drop-row";
  dropRow.setAttribute("role", "toolbar");
  dropRow.setAttribute("aria-label", "Soltar ficha nas colunas");

  for (let c = 0; c < 7; c++) {
    const isColFull = currentGame.board[0][c] !== null;
    const dropBtn = document.createElement("button");
    dropBtn.type = "button";
    dropBtn.className = `connect-four-drop-btn${isColFull ? " is-col-full" : ""}`;
    dropBtn.dataset.col = c;
    dropBtn.disabled = Boolean(isColFull || currentGame.winner || currentGame.draw || isBlocked);
    dropBtn.setAttribute("aria-label", isColFull ? `Coluna ${c + 1} cheia` : `Soltar ficha na coluna ${c + 1}`);
    dropBtn.title = isColFull ? "Coluna cheia" : `Soltar na coluna ${c + 1}`;

    const arrowIcon = document.createElement("span");
    arrowIcon.className = "connect-four-drop-arrow";
    arrowIcon.textContent = "↓";
    dropBtn.append(arrowIcon);

    dropBtn.addEventListener("click", () => {
      playMove({ column: c });
    });

    dropRow.append(dropBtn);
  }

  // Grade de 6 linhas x 7 colunas
  const grid = document.createElement("div");
  grid.className = "connect-four-grid";
  grid.setAttribute("role", "grid");
  grid.setAttribute("aria-label", "Grade do Lig 4 (6 linhas por 7 colunas)");

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 7; c++) {
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = "connect-four-slot";
      slot.dataset.row = r;
      slot.dataset.col = c;

      const cellVal = currentGame.board[r][c];
      const isColFull = currentGame.board[0][c] !== null;
      slot.disabled = Boolean(isColFull || currentGame.winner || currentGame.draw || isBlocked);

      const isWinning = winningSet.has(`${r},${c}`);
      const isLast = lastMove && lastMove.row === r && lastMove.column === c;

      const hole = document.createElement("div");
      hole.className = "connect-four-chip-hole";

      if (cellVal) {
        const piece = document.createElement("span");
        piece.className = `connect-four-chip chip-${cellVal.toLowerCase()}${isWinning ? " is-winning-chip" : ""}${isLast ? " is-last-chip" : ""}`;
        piece.textContent = cellVal;
        hole.append(piece);
        slot.setAttribute("aria-label", `Linha ${r + 1}, Coluna ${c + 1}: Ficha ${cellVal}`);
      } else {
        slot.setAttribute("aria-label", `Linha ${r + 1}, Coluna ${c + 1}: Vazia`);
      }

      slot.append(hole);

      slot.addEventListener("click", () => {
        if (!isColFull && !currentGame.winner && !currentGame.draw && !isBlocked) {
          playMove({ column: c });
        }
      });

      slot.addEventListener("mouseenter", () => {
        const dropBtn = dropRow.children[c];
        if (dropBtn && !dropBtn.disabled) dropBtn.classList.add("is-hovered");
      });
      slot.addEventListener("mouseleave", () => {
        const dropBtn = dropRow.children[c];
        if (dropBtn) dropBtn.classList.remove("is-hovered");
      });

      grid.append(slot);
    }
  }

  container.append(dropRow, grid);
  if (currentGame.winner || currentGame.draw) {
    if (!arcadeOverlayDismissed) {
      container.append(createArcadeGameOverOverlay("connect-four"));
    } else {
      container.append(createArcadeReopenButton());
    }
  }
  elements.board.append(container);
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

  if (currentGame.winner || currentGame.draw) {
    if (!arcadeOverlayDismissed) {
      elements.board.append(createArcadeGameOverOverlay("dots-and-boxes"));
    } else {
      elements.board.append(createArcadeReopenButton());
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

  if (currentHangmanHint && (playMode === "cpu" || phase === "guessing" || isFinished)) {
    const hintCard = document.createElement("div");
    hintCard.className = "hangman-hint-card";

    const hintBadge = document.createElement("span");
    hintBadge.className = "hangman-hint-badge";
    hintBadge.textContent = "💡 Dica";

    const hintText = document.createElement("p");
    hintText.className = "hangman-hint-text";
    hintText.textContent = currentHangmanHint;

    hintCard.append(hintBadge, hintText);
    content.append(hintCard);
  }

  if (phase === "setting-word") {
    if (playMode === "cpu" && currentGame.word_setter === "O") {
      const waitMsg = document.createElement("p");
      waitMsg.className = "game-options-hint";
      waitMsg.textContent = "Computador escolhendo a palavra secreta...";
      content.append(waitMsg);
    } else {
      content.append(createHangmanForm({
        labelText: "Palavra secreta (3 a 32 letras, sem espaços)",
        placeholder: "Digite a palavra",
        inputType: "password",
        action: "set-word",
        buttonText: "Guardar palavra",
      }));
    }
  } else if (phase === "passing-device") {
    const passButton = document.createElement("button");
    passButton.type = "button";
    passButton.className = "button button-primary hangman-pass-button";
    passButton.textContent = playMode === "cpu"
      ? "Começar adivinhação"
      : `Começar (${getPlayerName(currentGame.guesser)} vai adivinhar)`;
    passButton.addEventListener("click", () => playMove({ action: "start-guessing" }));
    content.append(passButton);
  } else if (phase === "guessing") {
    const isCpuGuesser = playMode === "cpu" && currentGame.guesser === "O";
    const keyboard = document.createElement("div");
    keyboard.className = "hangman-alphabet";
    keyboard.setAttribute("aria-label", "Escolha uma letra");
    for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      const button = document.createElement("button");
      const wasGuessed = visibleLetters.has(letter);
      button.type = "button";
      button.className = "hangman-key";
      button.textContent = letter;
      button.disabled = wasGuessed || isCpuGuesser;
      button.setAttribute("aria-pressed", String(wasGuessed));
      button.addEventListener("click", () => playMove({ action: "guess-letter", letter }));
      keyboard.append(button);
    }
    if (!isCpuGuesser) {
      content.append(keyboard, createHangmanForm({
        labelText: "Ou tente a palavra completa",
        placeholder: "Digite seu palpite",
        inputType: "text",
        action: "guess-word",
        buttonText: "Tentar palavra",
      }));
    } else {
      content.append(keyboard);
    }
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

function createChessPieceSvg(pieceChar, isMini = false) {
  const isWhite = pieceChar === pieceChar.toUpperCase();
  const type = pieceChar.toUpperCase();
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("class", `chess-piece-svg ${isWhite ? "piece-white" : "piece-black"}${isMini ? " is-mini" : ""}`);
  svg.setAttribute("aria-hidden", "true");

  const defs = document.createElementNS(ns, "defs");
  defs.innerHTML = `
    <linearGradient id="chessGradWhite_${isMini ? "m" : "f"}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="60%" stop-color="#f1ede1"/>
      <stop offset="100%" stop-color="#d6cfbc"/>
    </linearGradient>
    <linearGradient id="chessGradBlack_${isMini ? "m" : "f"}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#475569"/>
      <stop offset="50%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <filter id="chessShadow_${isMini ? "m" : "f"}" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="1.5" flood-color="rgba(0,0,0,0.45)"/>
    </filter>
  `;
  svg.append(defs);

  const fillUrl = isWhite ? `url(#chessGradWhite_${isMini ? "m" : "f"})` : `url(#chessGradBlack_${isMini ? "m" : "f"})`;
  const strokeColor = isWhite ? "#5c4d3c" : "#020617";
  const strokeWidth = "2.2";
  const highlightColor = isWhite ? "rgba(255,255,255,0.85)" : "rgba(148,163,184,0.45)";
  const accentColor = isWhite ? "#f59e0b" : "#38bdf8";

  const group = document.createElementNS(ns, "g");
  group.setAttribute("filter", `url(#chessShadow_${isMini ? "m" : "f"})`);
  group.setAttribute("stroke-linejoin", "round");
  group.setAttribute("stroke-linecap", "round");

  let paths = "";
  if (type === "P") {
    paths = `
      <ellipse cx="32" cy="54" rx="14" ry="4.5" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <path d="M22 52 C22 46, 26 40, 27 34 C25 34, 24 32, 25 30 C26 28, 30 28, 32 28 C34 28, 38 28, 39 30 C40 32, 39 34, 37 34 C38 40, 42 46, 42 52 Z" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <circle cx="32" cy="20" r="9" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <circle cx="29" cy="18" r="2.2" fill="${highlightColor}" />
      <path d="M27 31 Q32 33 37 31" fill="none" stroke="${accentColor}" stroke-width="1.8" />
    `;
  } else if (type === "R") {
    paths = `
      <ellipse cx="32" cy="54" rx="16" ry="4.5" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <path d="M20 52 L23 28 L41 28 L44 52 Z" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <path d="M19 28 L19 16 L24 16 L24 21 L29 21 L29 16 L35 16 L35 21 L40 21 L40 16 L45 16 L45 28 Z" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <path d="M22 28 L42 28" stroke="${accentColor}" stroke-width="2.2" />
      <path d="M24 42 L40 42" stroke="${accentColor}" stroke-width="1.8" />
      <line x1="25" y1="20" x2="25" y2="48" stroke="${highlightColor}" stroke-width="1.5" />
    `;
  } else if (type === "N") {
    paths = `
      <ellipse cx="32" cy="54" rx="15" ry="4.5" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <path d="M20 52 C20 44, 22 38, 18 32 C15 27, 14 22, 17 17 C20 12, 26 11, 31 11 C34 11, 37 9, 39 8 C40 12, 42 14, 46 16 C48 18, 48 22, 44 26 C41 29, 37 28, 35 25 C33 28, 31 31, 34 36 C37 42, 43 46, 44 52 Z" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <circle cx="25" cy="20" r="2.2" fill="${accentColor}" stroke="${strokeColor}" stroke-width="1" />
      <path d="M18 24 Q24 25 28 22" fill="none" stroke="${strokeColor}" stroke-width="1.6" />
      <path d="M22 44 Q32 46 42 44" fill="none" stroke="${accentColor}" stroke-width="1.8" />
      <path d="M34 14 Q38 18 42 21" fill="none" stroke="${highlightColor}" stroke-width="1.5" />
    `;
  } else if (type === "B") {
    paths = `
      <ellipse cx="32" cy="54" rx="15" ry="4.5" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <path d="M22 52 C22 45, 25 38, 26 32 C23 32, 21 28, 23 24 C24 16, 29 11, 32 8 C35 11, 40 16, 41 24 C43 28, 41 32, 38 32 C39 38, 42 45, 42 52 Z" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <circle cx="32" cy="7" r="2.8" fill="${accentColor}" stroke="${strokeColor}" stroke-width="1" />
      <path d="M28 20 L36 28 M30 18 L38 26" stroke="${strokeColor}" stroke-width="1.6" />
      <path d="M25 33 Q32 35 39 33" fill="none" stroke="${accentColor}" stroke-width="1.8" />
      <path d="M26 44 Q32 46 38 44" fill="none" stroke="${highlightColor}" stroke-width="1.5" />
    `;
  } else if (type === "Q") {
    paths = `
      <ellipse cx="32" cy="54" rx="16" ry="4.5" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <path d="M21 52 C21 44, 25 36, 26 28 L17 21 L25 25 L32 15 L39 25 L47 21 L38 28 C39 36, 43 44, 43 52 Z" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <circle cx="17" cy="19" r="2.4" fill="${accentColor}" stroke="${strokeColor}" stroke-width="1" />
      <circle cx="25" cy="23" r="2.2" fill="${accentColor}" stroke="${strokeColor}" stroke-width="1" />
      <circle cx="32" cy="13" r="2.8" fill="${accentColor}" stroke="${strokeColor}" stroke-width="1" />
      <circle cx="39" cy="23" r="2.2" fill="${accentColor}" stroke="${strokeColor}" stroke-width="1" />
      <circle cx="47" cy="19" r="2.4" fill="${accentColor}" stroke="${strokeColor}" stroke-width="1" />
      <path d="M24 33 Q32 36 40 33" fill="none" stroke="${accentColor}" stroke-width="2" />
      <path d="M24 44 Q32 47 40 44" fill="none" stroke="${highlightColor}" stroke-width="1.6" />
    `;
  } else if (type === "K") {
    paths = `
      <ellipse cx="32" cy="54" rx="16" ry="4.5" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <path d="M21 52 C21 44, 25 34, 25 26 C21 24, 20 18, 23 15 C26 12, 38 12, 41 15 C44 18, 43 24, 39 26 C39 34, 43 44, 43 52 Z" fill="${fillUrl}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
      <path d="M32 6 L32 13 M28.5 9.5 L35.5 9.5" stroke="${accentColor}" stroke-width="2.4" stroke-linecap="square" />
      <circle cx="32" cy="18" r="3.2" fill="${accentColor}" stroke="${strokeColor}" stroke-width="1" />
      <path d="M24 30 Q32 33 40 30" fill="none" stroke="${accentColor}" stroke-width="2" />
      <path d="M24 43 Q32 46 40 43" fill="none" stroke="${highlightColor}" stroke-width="1.6" />
    `;
  }

  group.innerHTML = paths;
  svg.append(group);
  return svg;
}

function renderChess() {
  const container = document.createElement("div");
  container.className = "chess-container";

  const initialCounts = {
    P: 8, R: 2, N: 2, B: 2, Q: 1,
    p: 8, r: 2, n: 2, b: 2, q: 1,
  };
  const currentCounts = {
    P: 0, R: 0, N: 0, B: 0, Q: 0,
    p: 0, r: 0, n: 0, b: 0, q: 0,
  };
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = currentGame.board[r][c];
      if (p && currentCounts[p] !== undefined) {
        currentCounts[p]++;
      }
    }
  }

  const capturedByWhite = [];
  const capturedByBlack = [];
  const order = ["Q", "R", "B", "N", "P"];
  let whiteMaterial = 0;
  let blackMaterial = 0;
  const pieceValues = { Q: 9, R: 5, B: 3, N: 3, P: 1 };

  for (const type of order) {
    const missingBlack = (initialCounts[type.toLowerCase()] || 0) - (currentCounts[type.toLowerCase()] || 0);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(type.toLowerCase());
    const missingWhite = (initialCounts[type] || 0) - (currentCounts[type] || 0);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(type);

    whiteMaterial += (currentCounts[type] || 0) * pieceValues[type];
    blackMaterial += (currentCounts[type.toLowerCase()] || 0) * pieceValues[type];
  }

  const diff = whiteMaterial - blackMaterial;

  const topBar = document.createElement("div");
  topBar.className = "chess-captured-bar bar-black";
  const blackName = document.createElement("span");
  blackName.className = "chess-player-badge badge-black";
  blackName.textContent = `⚫ ${getPlayerName("O")}`;
  const blackCapturedList = document.createElement("div");
  blackCapturedList.className = "chess-captured-pieces";
  capturedByBlack.forEach((p) => blackCapturedList.append(createChessPieceSvg(p, true)));
  topBar.append(blackName, blackCapturedList);

  const bottomBar = document.createElement("div");
  bottomBar.className = "chess-captured-bar bar-white";
  const whiteName = document.createElement("span");
  whiteName.className = "chess-player-badge badge-white";
  whiteName.textContent = `⚪ ${getPlayerName("X")}`;
  const whiteCapturedList = document.createElement("div");
  whiteCapturedList.className = "chess-captured-pieces";
  capturedByWhite.forEach((p) => whiteCapturedList.append(createChessPieceSvg(p, true)));
  bottomBar.append(whiteName, whiteCapturedList);

  const boardWrapper = document.createElement("div");
  boardWrapper.className = "chess-board-wrapper";

  const grid = document.createElement("div");
  grid.className = "chess-grid";
  grid.setAttribute("role", "grid");
  grid.setAttribute("aria-label", "Tabuleiro de Xadrez 8 por 8");

  const whiteKingInCheck = !currentGame.winner && isChessKingAttacked(currentGame.board, "X");
  const blackKingInCheck = !currentGame.winner && isChessKingAttacked(currentGame.board, "O");

  const validTargets = new Map();
  if (chessSelectedSquare) {
    const [selR, selC] = chessSelectedSquare;
    const moves = getChessLegalMovesForSquare(
      currentGame.board,
      selR,
      selC,
      currentGame.castling,
      currentGame.en_passant,
    );
    for (const m of moves) {
      validTargets.set(`${m.to[0]},${m.to[1]}`, m);
    }
  }

  const lastMoveFrom = currentGame.last_move?.from;
  const lastMoveTo = currentGame.last_move?.to;
  const isBlocked = isComputerTurn() || isP2PBlocked();

  const rowOrder = isBoardFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colOrder = isBoardFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  for (const r of rowOrder) {
    for (const c of colOrder) {
      const square = document.createElement("button");
      square.type = "button";
      const isLight = (r + c) % 2 === 0;
      const piece = currentGame.board[r][c];
      const isSelected = chessSelectedSquare && chessSelectedSquare[0] === r && chessSelectedSquare[1] === c;
      const isValidTarget = validTargets.has(`${r},${c}`);
      const isLastMove = (lastMoveFrom && lastMoveFrom[0] === r && lastMoveFrom[1] === c) ||
                         (lastMoveTo && lastMoveTo[0] === r && lastMoveTo[1] === c);
      const isKingInCheck =
        (piece === "K" && whiteKingInCheck) || (piece === "k" && blackKingInCheck);

      const isCapture = isValidTarget && (piece !== null || (
        currentGame.en_passant &&
        r === currentGame.en_passant[0] &&
        c === currentGame.en_passant[1] &&
        (currentGame.board[chessSelectedSquare[0]][chessSelectedSquare[1]] || "").toUpperCase() === "P"
      ));

      let squareClasses = `chess-square ${isLight ? "square-light" : "square-dark"}`;
      if (isSelected) squareClasses += " is-selected";
      if (isValidTarget) squareClasses += isCapture ? " is-valid-capture" : " is-valid-target";
      if (isLastMove) squareClasses += " is-last-move";
      if (isKingInCheck) squareClasses += " is-in-check";

      square.className = squareClasses;
      square.dataset.row = r;
      square.dataset.col = c;

      const fileLetter = String.fromCharCode(97 + c);
      const rankNumber = 8 - r;
      const pieceLabel = piece ? (getChessPieceOwner(piece) === "X" ? `Brancas ${piece}` : `Pretas ${piece}`) : "Vazia";
      square.setAttribute("aria-label", `Casa ${fileLetter}${rankNumber}, ${pieceLabel}`);

      if (c === (isBoardFlipped ? 7 : 0)) {
        const rankLabel = document.createElement("span");
        rankLabel.className = "chess-coord coord-rank";
        rankLabel.textContent = rankNumber;
        square.append(rankLabel);
      }
      if (r === (isBoardFlipped ? 0 : 7)) {
        const fileLabel = document.createElement("span");
        fileLabel.className = "chess-coord coord-file";
        fileLabel.textContent = fileLetter;
        square.append(fileLabel);
      }

      if (piece) {
        square.append(createChessPieceSvg(piece));
      }

      if (isValidTarget) {
        if (isCapture) {
          const captureRing = document.createElement("span");
          captureRing.className = "chess-capture-ring";
          square.append(captureRing);
        } else {
          const dot = document.createElement("span");
          dot.className = "chess-target-dot";
          square.append(dot);
        }
      }

      square.disabled = Boolean(currentGame.winner || currentGame.draw || isBlocked);
      square.addEventListener("click", () => handleChessSquareClick(r, c));

      grid.append(square);
    }
  }

  boardWrapper.append(grid);

  if (currentGame.winner || currentGame.draw) {
    if (!chessOverlayDismissed) {
      boardWrapper.append(createChessGameOverOverlay());
    } else {
      boardWrapper.append(createChessReopenButton());
    }
  }
  if (isBoardFlipped) {
    container.append(bottomBar, boardWrapper, topBar);
  } else {
    container.append(topBar, boardWrapper, bottomBar);
  }
  elements.board.append(container);
}

function handleChessSquareClick(r, c) {
  if (currentGame.winner || currentGame.draw || isComputerTurn() || isP2PBlocked()) return;

  if (chessSelectedSquare) {
    const [fromR, fromC] = chessSelectedSquare;
    const moves = getChessLegalMovesForSquare(
      currentGame.board,
      fromR,
      fromC,
      currentGame.castling,
      currentGame.en_passant,
    );
    const chosenMove = moves.find((m) => m.to[0] === r && m.to[1] === c);

    if (chosenMove) {
      const piece = currentGame.board[fromR][fromC];
      const targetPiece = currentGame.board[r][c];
      const isCapturingKing = targetPiece === "K" || targetPiece === "k";
      const isPromotion = !isCapturingKing && ((piece === "P" && r === 0) || (piece === "p" && r === 7));
      if (isPromotion) {
        chessPromotionMove = chosenMove;
        showChessPromotionModal();
        return;
      }
      chessSelectedSquare = null;
      playMove({ from: [fromR, fromC], to: [r, c] });
      return;
    }

    const clickedPiece = currentGame.board[r][c];
    if (clickedPiece && getChessPieceOwner(clickedPiece) === currentGame.current_player) {
      chessSelectedSquare = [r, c];
    } else {
      chessSelectedSquare = null;
    }
    renderGame();
    return;
  }

  const clickedPiece = currentGame.board[r][c];
  if (clickedPiece && getChessPieceOwner(clickedPiece) === currentGame.current_player) {
    chessSelectedSquare = [r, c];
    renderGame();
  }
}

function showChessPromotionModal() {
  const existing = document.querySelector(".chess-promo-overlay");
  if (existing) existing.remove();

  const overlay = document.createElement("div");
  overlay.className = "chess-promo-overlay";

  const dialog = document.createElement("div");
  dialog.className = "chess-promo-dialog";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-label", "Escolha a peça para promoção do Peão");

  const title = document.createElement("h3");
  title.className = "chess-promo-title";
  title.textContent = "Promoção do Peão 👑";

  const desc = document.createElement("p");
  desc.className = "chess-promo-desc";
  desc.textContent = "Selecione a peça que deseja promover:";

  const choicesContainer = document.createElement("div");
  choicesContainer.className = "chess-promo-choices";

  const player = currentGame.current_player;
  const options = [
    { type: "Q", name: "Rainha", char: player === "X" ? "Q" : "q" },
    { type: "R", name: "Torre", char: player === "X" ? "R" : "r" },
    { type: "B", name: "Bispo", char: player === "X" ? "B" : "b" },
    { type: "N", name: "Cavalo", char: player === "X" ? "N" : "n" },
  ];

  options.forEach((opt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "button chess-promo-btn";
    btn.append(createChessPieceSvg(opt.char, true));
    const label = document.createElement("span");
    label.textContent = opt.name;
    btn.append(label);
    btn.addEventListener("click", () => {
      overlay.remove();
      if (chessPromotionMove) {
        const move = {
          from: chessPromotionMove.from,
          to: chessPromotionMove.to,
          promotion: opt.type,
        };
        chessPromotionMove = null;
        chessSelectedSquare = null;
        playMove(move);
      }
    });
    choicesContainer.append(btn);
  });

  dialog.append(title, desc, choicesContainer);
  overlay.append(dialog);
  const modalHost = document.fullscreenElement || document.body;
  modalHost.append(overlay);
}

let checkersSelectedSquare = null;
let checkersOverlayDismissed = false;
let arcadeOverlayDismissed = false;
let chessOverlayDismissed = false;

function createChessReopenButton() {
  const reopenBtn = document.createElement("button");
  reopenBtn.type = "button";
  reopenBtn.className = "button checkers-reopen-overlay-btn arcade-reopen-overlay-btn chess-reopen-overlay-btn";
  reopenBtn.innerHTML = `<span aria-hidden="true">👑</span> Ver Resultado`;
  reopenBtn.setAttribute("title", "Reabrir o resultado da partida de xadrez");
  reopenBtn.addEventListener("click", () => {
    chessOverlayDismissed = false;
    renderGame();
  });
  return reopenBtn;
}

function createChessGameOverOverlay() {
  const isDraw = Boolean(currentGame.draw || currentGame.winner === "draw");
  const winner = isDraw ? null : currentGame.winner;
  const loser = winner ? (winner === "X" ? "O" : "X") : null;
  const winnerName = winner ? getPlayerName(winner) : null;
  const loserName = loser ? getPlayerName(loser) : null;
  const nameX = getPlayerName("X");
  const nameO = getPlayerName("O");
  const scoreX = (scores.chess && scores.chess.X) || 0;
  const scoreO = (scores.chess && scores.chess.O) || 0;

  const overlay = document.createElement("div");
  overlay.className = "checkers-gameover-overlay chess-gameover-overlay";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  overlay.setAttribute(
    "aria-label",
    isDraw
      ? `Partida de xadrez empatada entre ${nameX} e ${nameO}`
      : `Vitória de ${winnerName} por xeque-mate e derrota de ${loserName}`
  );

  // Partículas de celebração arcade
  const particles = document.createElement("div");
  particles.className = "checkers-particles chess-particles";
  particles.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 14; i++) {
    const p = document.createElement("span");
    p.className = `checkers-particle particle-${(i % 5) + 1}`;
    particles.append(p);
  }
  overlay.append(particles);

  const card = document.createElement("div");
  card.className = "checkers-gameover-card chess-gameover-card";

  // Header
  const header = document.createElement("div");
  header.className = "checkers-gameover-header chess-gameover-header";

  const eyebrow = document.createElement("span");
  eyebrow.className = "checkers-eyebrow chess-eyebrow";
  eyebrow.textContent = "FIM DE PARTIDA · XADREZ";

  const title = document.createElement("h2");
  title.className = "checkers-gameover-title chess-gameover-title";
  title.textContent = isDraw ? "Empate no Tabuleiro! 🤝" : "Xeque-mate! 👑";

  const subtitle = document.createElement("span");
  subtitle.className = "chess-gameover-subheadline";
  if (isDraw) {
    subtitle.textContent = currentGame.draw_reason || "Partida terminada em igualdade de forças.";
  } else {
    const loserKingChar = loser === "X" ? "K" : "k";
    const loserKingCaptured = !currentGame.board.some((row) => row.includes(loserKingChar));
    subtitle.textContent = loserKingCaptured
      ? `${winnerName} capturou o rei adversário!`
      : `${winnerName} venceu com um xeque-mate decisivo!`;
  }

  header.append(eyebrow, title, subtitle);

  // Duelo de Reis
  const matchup = document.createElement("div");
  matchup.className = "checkers-result-matchup chess-result-matchup";

  if (!isDraw) {
    // --- Lado Vencedor ---
    const winnerCard = document.createElement("div");
    winnerCard.className = "checkers-podium chess-podium is-winner";

    const winBadge = document.createElement("span");
    winBadge.className = "checkers-podium-badge win-badge";
    winBadge.innerHTML = `<span class="badge-icon" aria-hidden="true">👑</span> VITÓRIA`;

    const winnerStage = document.createElement("div");
    winnerStage.className = "checkers-stage chess-stage stage-winner";

    const winnerGlow = document.createElement("div");
    winnerGlow.className = "winner-glow-ring";
    winnerGlow.setAttribute("aria-hidden", "true");

    const winnerPieceWrap = document.createElement("div");
    winnerPieceWrap.className = "checkers-piece-wrapper chess-piece-wrapper winner-piece chess-winner-king";
    const winnerKingChar = winner === "X" ? "K" : "k";
    winnerPieceWrap.append(createChessPieceSvg(winnerKingChar, false));

    const winnerTrophy = document.createElement("span");
    winnerTrophy.className = "winner-trophy-badge";
    winnerTrophy.setAttribute("aria-hidden", "true");
    winnerTrophy.textContent = "🏆";

    winnerStage.append(winnerGlow, winnerPieceWrap, winnerTrophy);

    const winnerTitle = document.createElement("strong");
    winnerTitle.className = "checkers-player-title chess-player-title";
    winnerTitle.textContent = winnerName;

    const winnerSideTag = document.createElement("span");
    winnerSideTag.className = "checkers-side-tag chess-side-tag";
    winnerSideTag.textContent = winner === "X" ? "Rei Branco ⚪" : "Rei Preto ⚫";

    const winnerSubtext = document.createElement("span");
    winnerSubtext.className = "checkers-status-subtext win-text";
    winnerSubtext.textContent = "Rei soberano no trono!";

    winnerCard.append(winBadge, winnerStage, winnerTitle, winnerSideTag, winnerSubtext);

    // Divisor VS
    const divider = document.createElement("div");
    divider.className = "checkers-vs-divider chess-vs-divider";
    divider.setAttribute("aria-hidden", "true");
    divider.innerHTML = `<span>VS</span>`;

    // --- Lado Derrotado ---
    const loserCard = document.createElement("div");
    loserCard.className = "checkers-podium chess-podium is-loser";

    const loseBadge = document.createElement("span");
    loseBadge.className = "checkers-podium-badge lose-badge";
    loseBadge.innerHTML = `<span class="badge-icon" aria-hidden="true">💀</span> DERROTA`;

    const loserStage = document.createElement("div");
    loserStage.className = "checkers-stage chess-stage stage-loser";

    const loserPieceWrap = document.createElement("div");
    loserPieceWrap.className = "checkers-piece-wrapper chess-piece-wrapper loser-piece chess-loser-king";
    const loserKingChar = loser === "X" ? "K" : "k";
    loserPieceWrap.append(createChessPieceSvg(loserKingChar, false));

    loserStage.append(loserPieceWrap);

    const loserTitle = document.createElement("strong");
    loserTitle.className = "checkers-player-title chess-player-title";
    loserTitle.textContent = loserName;

    const loserSideTag = document.createElement("span");
    loserSideTag.className = "checkers-side-tag chess-side-tag";
    loserSideTag.textContent = loser === "X" ? "Rei Branco ⚪" : "Rei Preto ⚫";

    const loserSubtext = document.createElement("span");
    loserSubtext.className = "checkers-status-subtext lose-text";
    loserSubtext.textContent = "Rei derrotado em combate";

    loserCard.append(loseBadge, loserStage, loserTitle, loserSideTag, loserSubtext);

    matchup.append(winnerCard, divider, loserCard);
  } else {
    // --- Caso de Empate: Ambos os Reis lado a lado ---
    const drawWhiteCard = document.createElement("div");
    drawWhiteCard.className = "checkers-podium chess-podium is-draw";

    const drawWhiteBadge = document.createElement("span");
    drawWhiteBadge.className = "arcade-podium-badge draw-badge";
    drawWhiteBadge.innerHTML = `<span class="badge-icon" aria-hidden="true">⚖️</span> EMPATE`;

    const whiteStage = document.createElement("div");
    whiteStage.className = "checkers-stage chess-stage stage-draw";
    const whitePieceWrap = document.createElement("div");
    whitePieceWrap.className = "checkers-piece-wrapper chess-piece-wrapper";
    whitePieceWrap.append(createChessPieceSvg("K", false));
    whiteStage.append(whitePieceWrap);

    const whiteTitle = document.createElement("strong");
    whiteTitle.className = "checkers-player-title chess-player-title";
    whiteTitle.textContent = nameX;

    const whiteSideTag = document.createElement("span");
    whiteSideTag.className = "checkers-side-tag chess-side-tag";
    whiteSideTag.textContent = "Rei Branco ⚪";

    const whiteSubtext = document.createElement("span");
    whiteSubtext.className = "checkers-status-subtext";
    whiteSubtext.textContent = "Forças em equilíbrio";

    drawWhiteCard.append(drawWhiteBadge, whiteStage, whiteTitle, whiteSideTag, whiteSubtext);

    const drawDivider = document.createElement("div");
    drawDivider.className = "checkers-vs-divider chess-vs-divider";
    drawDivider.setAttribute("aria-hidden", "true");
    drawDivider.innerHTML = `<span>🤝</span>`;

    const drawBlackCard = document.createElement("div");
    drawBlackCard.className = "checkers-podium chess-podium is-draw";

    const drawBlackBadge = document.createElement("span");
    drawBlackBadge.className = "arcade-podium-badge draw-badge";
    drawBlackBadge.innerHTML = `<span class="badge-icon" aria-hidden="true">⚖️</span> EMPATE`;

    const blackStage = document.createElement("div");
    blackStage.className = "checkers-stage chess-stage stage-draw";
    const blackPieceWrap = document.createElement("div");
    blackPieceWrap.className = "checkers-piece-wrapper chess-piece-wrapper";
    blackPieceWrap.append(createChessPieceSvg("k", false));
    blackStage.append(blackPieceWrap);

    const blackTitle = document.createElement("strong");
    blackTitle.className = "checkers-player-title chess-player-title";
    blackTitle.textContent = nameO;

    const blackSideTag = document.createElement("span");
    blackSideTag.className = "checkers-side-tag chess-side-tag";
    blackSideTag.textContent = "Rei Preto ⚫";

    const blackSubtext = document.createElement("span");
    blackSubtext.className = "checkers-status-subtext";
    blackSubtext.textContent = "Trégua no tabuleiro";

    drawBlackCard.append(drawBlackBadge, blackStage, blackTitle, blackSideTag, blackSubtext);

    matchup.append(drawWhiteCard, drawDivider, drawBlackCard);
  }

  // --- Barra do Placar ---
  const scoreBar = document.createElement("div");
  scoreBar.className = "chess-score-bar";

  const scoreLabel = document.createElement("span");
  scoreLabel.className = "chess-score-label";
  scoreLabel.textContent = "PLACAR DO CONFRONTO";

  const scorePill = document.createElement("div");
  scorePill.className = "chess-score-pill";

  const whiteScoreItem = document.createElement("span");
  whiteScoreItem.className = "chess-score-side is-white";
  whiteScoreItem.innerHTML = `
    <span class="chess-score-icon" aria-hidden="true">⚪</span>
    <span class="chess-score-player">${nameX}</span>
    <strong class="chess-score-val">${scoreX}</strong>
  `;

  const sep = document.createElement("span");
  sep.className = "chess-score-sep";
  sep.setAttribute("aria-hidden", "true");
  sep.textContent = "×";

  const blackScoreItem = document.createElement("span");
  blackScoreItem.className = "chess-score-side is-black";
  blackScoreItem.innerHTML = `
    <strong class="chess-score-val">${scoreO}</strong>
    <span class="chess-score-player">${nameO}</span>
    <span class="chess-score-icon" aria-hidden="true">⚫</span>
  `;

  scorePill.append(whiteScoreItem, sep, blackScoreItem);
  scoreBar.append(scoreLabel, scorePill);

  // --- Ações ---
  const actions = document.createElement("div");
  actions.className = "checkers-gameover-actions chess-gameover-actions";

  const rematchBtn = document.createElement("button");
  rematchBtn.type = "button";
  rematchBtn.className = "button button-primary checkers-rematch-btn chess-rematch-btn";
  rematchBtn.innerHTML = `<span aria-hidden="true">⚔️</span> Revanche`;
  rematchBtn.addEventListener("click", () => {
    startNewMatch();
  });

  const inspectBtn = document.createElement("button");
  inspectBtn.type = "button";
  inspectBtn.className = "button button-quiet checkers-inspect-btn chess-inspect-btn";
  inspectBtn.innerHTML = `<span aria-hidden="true">👁️</span> Ver Tabuleiro`;
  inspectBtn.addEventListener("click", () => {
    chessOverlayDismissed = true;
    renderGame();
  });

  actions.append(rematchBtn, inspectBtn);

  card.append(header, matchup, scoreBar, actions);
  overlay.append(card);

  return overlay;
}



function createArcadePieceElement(kind, player) {
  if (kind === "connect-four") {
    const chip = document.createElement("div");
    chip.className = `arcade-c4-piece ${player === "X" ? "chip-x" : "chip-o"}`;
    return chip;
  }
  if (kind === "tic-tac-toe") {
    const mark = document.createElement("div");
    mark.className = `arcade-tic-piece ${player === "X" ? "mark-x" : "mark-o"}`;
    mark.textContent = player;
    return mark;
  }
  if (kind === "dots-and-boxes") {
    const box = document.createElement("div");
    box.className = `arcade-dots-box ${player === "X" ? "owner-x" : "owner-o"}`;
    box.textContent = player;
    return box;
  }
  const fallback = document.createElement("span");
  fallback.textContent = player;
  return fallback;
}

function createArcadeReopenButton() {
  const reopenBtn = document.createElement("button");
  reopenBtn.type = "button";
  reopenBtn.className = "button checkers-reopen-overlay-btn arcade-reopen-overlay-btn";
  reopenBtn.innerHTML = `<span aria-hidden="true">👑</span> Ver Resultado`;
  reopenBtn.setAttribute("title", "Reabrir o resultado da partida");
  reopenBtn.addEventListener("click", () => {
    arcadeOverlayDismissed = false;
    renderGame();
  });
  return reopenBtn;
}

function createArcadeGameOverOverlay(kind) {
  const isDraw = Boolean(currentGame.draw || currentGame.winner === "draw");
  const winner = isDraw ? null : currentGame.winner;
  const loser = winner ? (winner === "X" ? "O" : "X") : null;
  const winnerName = winner ? getPlayerName(winner) : null;
  const loserName = loser ? getPlayerName(loser) : null;
  const nameX = getPlayerName("X");
  const nameO = getPlayerName("O");

  const overlay = document.createElement("div");
  overlay.className = `checkers-gameover-overlay arcade-gameover-overlay kind-${kind}`;
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  overlay.setAttribute(
    "aria-label",
    isDraw
      ? `Partida empatada entre ${nameX} e ${nameO}`
      : `Vitória de ${winnerName} e derrota de ${loserName}`
  );

  const particles = document.createElement("div");
  particles.className = "checkers-particles arcade-particles";
  particles.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 14; i++) {
    const p = document.createElement("span");
    p.className = `checkers-particle arcade-particle particle-${(i % 5) + 1}`;
    particles.append(p);
  }
  overlay.append(particles);

  const card = document.createElement("div");
  card.className = "checkers-gameover-card arcade-gameover-card";

  const header = document.createElement("div");
  header.className = "checkers-gameover-header arcade-gameover-header";

  const eyebrow = document.createElement("span");
  eyebrow.className = "checkers-eyebrow arcade-eyebrow";
  const kindLabel = kind === "connect-four" ? "LIG 4" : kind === "tic-tac-toe" ? "JOGO DA VELHA" : "PONTINHOS";
  eyebrow.textContent = `FIM DE PARTIDA · ${kindLabel}`;

  const title = document.createElement("h2");
  title.className = "checkers-gameover-title arcade-gameover-title";
  if (isDraw) {
    title.textContent = kind === "tic-tac-toe" ? "Deu Velha! 👵" : "Fim de Jogo! Empate! 🤝";
  } else {
    title.textContent = `Vitória de ${winnerName}! 👑`;
  }

  header.append(eyebrow, title);

  const matchup = document.createElement("div");
  matchup.className = "checkers-result-matchup arcade-result-matchup";

  let countX = 0;
  let countO = 0;
  if (kind === "dots-and-boxes" && currentGame.owners) {
    for (const row of currentGame.owners) {
      for (const owner of row) {
        if (owner === "X") countX++;
        else if (owner === "O") countO++;
      }
    }
  }

  const getPlayerTag = (player) => {
    if (kind === "connect-four") {
      return player === "X" ? "Fichas Vermelhas 🔴" : "Fichas Amarelas 🟡";
    }
    if (kind === "tic-tac-toe") {
      return player === "X" ? "Símbolo ✕" : "Símbolo ◯";
    }
    if (kind === "dots-and-boxes") {
      const count = player === "X" ? countX : countO;
      return `${count} ${count === 1 ? "quadrado" : "quadrados"}`;
    }
    return `Símbolo ${player}`;
  };

  if (!isDraw) {
    const winnerCard = document.createElement("div");
    winnerCard.className = "checkers-podium arcade-podium is-winner";

    const winBadge = document.createElement("span");
    winBadge.className = "checkers-podium-badge arcade-podium-badge win-badge";
    winBadge.innerHTML = `<span class="badge-icon" aria-hidden="true">👑</span> VITÓRIA`;

    const winnerStage = document.createElement("div");
    winnerStage.className = "checkers-stage arcade-stage stage-winner";

    const winnerGlow = document.createElement("div");
    winnerGlow.className = "winner-glow-ring";
    winnerGlow.setAttribute("aria-hidden", "true");

    const winnerPieceWrap = document.createElement("div");
    winnerPieceWrap.className = "checkers-piece-wrapper arcade-piece-wrapper winner-piece";
    winnerPieceWrap.append(createArcadePieceElement(kind, winner));

    const winnerTrophy = document.createElement("span");
    winnerTrophy.className = "winner-trophy-badge";
    winnerTrophy.setAttribute("aria-hidden", "true");
    winnerTrophy.textContent = "🏆";

    winnerStage.append(winnerGlow, winnerPieceWrap, winnerTrophy);

    const winnerTitle = document.createElement("strong");
    winnerTitle.className = "checkers-player-title arcade-player-title";
    winnerTitle.textContent = winnerName;

    const winnerSideTag = document.createElement("span");
    winnerSideTag.className = "checkers-side-tag arcade-side-tag";
    winnerSideTag.textContent = getPlayerTag(winner);

    const winnerSubtext = document.createElement("span");
    winnerSubtext.className = "checkers-status-subtext arcade-status-subtext win-text";
    winnerSubtext.textContent =
      kind === "connect-four"
        ? "Conectou 4 fichas!"
        : kind === "tic-tac-toe"
          ? "Completou a trinca!"
          : "Maior território fechado!";

    winnerCard.append(winBadge, winnerStage, winnerTitle, winnerSideTag, winnerSubtext);

    const divider = document.createElement("div");
    divider.className = "checkers-vs-divider arcade-vs-divider";
    divider.setAttribute("aria-hidden", "true");
    divider.innerHTML = `<span>VS</span>`;

    const loserCard = document.createElement("div");
    loserCard.className = "checkers-podium arcade-podium is-loser";

    const loseBadge = document.createElement("span");
    loseBadge.className = "checkers-podium-badge arcade-podium-badge lose-badge";
    loseBadge.innerHTML = `<span class="badge-icon" aria-hidden="true">💀</span> DERROTA`;

    const loserStage = document.createElement("div");
    loserStage.className = "checkers-stage arcade-stage stage-loser";

    const loserPieceWrap = document.createElement("div");
    loserPieceWrap.className = `checkers-piece-wrapper arcade-piece-wrapper loser-piece ${kind === "connect-four" ? "c4-loser-piece" : ""}`;
    loserPieceWrap.append(createArcadePieceElement(kind, loser));

    if (kind !== "connect-four") {
      const loserFallenMark = document.createElement("span");
      const stampClass = winner === "X" ? "stamp-by-x" : "stamp-by-o";
      loserFallenMark.className = `loser-fallen-mark ${stampClass}`;
      loserFallenMark.setAttribute("aria-hidden", "true");
      loserFallenMark.textContent = winner === "X" ? "✕" : "◯";
      loserStage.append(loserPieceWrap, loserFallenMark);
    } else {
      loserStage.append(loserPieceWrap);
    }

    const loserTitle = document.createElement("strong");
    loserTitle.className = "checkers-player-title arcade-player-title";
    loserTitle.textContent = loserName;

    const loserSideTag = document.createElement("span");
    loserSideTag.className = "checkers-side-tag arcade-side-tag";
    loserSideTag.textContent = getPlayerTag(loser);

    const loserSubtext = document.createElement("span");
    loserSubtext.className = "checkers-status-subtext arcade-status-subtext lose-text";
    loserSubtext.textContent =
      kind === "connect-four"
        ? "Não bloqueou a linha"
        : kind === "tic-tac-toe"
          ? "Sem linha vencedora"
          : "Menos quadrados conquistados";

    loserCard.append(loseBadge, loserStage, loserTitle, loserSideTag, loserSubtext);

    matchup.append(winnerCard, divider, loserCard);
  } else {
    for (const mark of ["X", "O"]) {
      const drawCard = document.createElement("div");
      drawCard.className = "checkers-podium arcade-podium is-draw";

      const badge = document.createElement("span");
      badge.className = "checkers-podium-badge arcade-podium-badge draw-badge";
      badge.innerHTML = `<span class="badge-icon" aria-hidden="true">⚖️</span> EMPATE`;

      const stage = document.createElement("div");
      stage.className = "checkers-stage arcade-stage stage-draw";

      const glow = document.createElement("div");
      glow.className = "winner-glow-ring";
      glow.setAttribute("aria-hidden", "true");

      const pieceWrap = document.createElement("div");
      pieceWrap.className = "checkers-piece-wrapper arcade-piece-wrapper winner-piece";
      pieceWrap.append(createArcadePieceElement(kind, mark));

      const handBadge = document.createElement("span");
      handBadge.className = "winner-trophy-badge";
      handBadge.setAttribute("aria-hidden", "true");
      handBadge.textContent = "🤝";

      stage.append(glow, pieceWrap, handBadge);

      const titleEl = document.createElement("strong");
      titleEl.className = "checkers-player-title arcade-player-title";
      titleEl.textContent = getPlayerName(mark);

      const sideTag = document.createElement("span");
      sideTag.className = "checkers-side-tag arcade-side-tag";
      sideTag.textContent = getPlayerTag(mark);

      const subtext = document.createElement("span");
      subtext.className = "checkers-status-subtext arcade-status-subtext";
      subtext.style.color = "var(--blue, #38bdf8)";
      subtext.textContent =
        kind === "tic-tac-toe"
          ? "Deu velha clássica!"
          : kind === "connect-four"
            ? "Grade cheia!"
            : "Placar equilibrado!";

      drawCard.append(badge, stage, titleEl, sideTag, subtext);

      if (mark === "X") {
        matchup.append(drawCard);
        const divider = document.createElement("div");
        divider.className = "checkers-vs-divider arcade-vs-divider";
        divider.setAttribute("aria-hidden", "true");
        divider.innerHTML = `<span>=</span>`;
        matchup.append(divider);
      } else {
        matchup.append(drawCard);
      }
    }
  }

  const actions = document.createElement("div");
  actions.className = "checkers-gameover-actions arcade-gameover-actions";

  const rematchBtn = document.createElement("button");
  rematchBtn.type = "button";
  rematchBtn.className = "button button-primary checkers-rematch-btn arcade-rematch-btn";
  rematchBtn.innerHTML = `<span aria-hidden="true">⚔️</span> Revanche`;
  rematchBtn.addEventListener("click", () => {
    startNewMatch();
  });

  const inspectBtn = document.createElement("button");
  inspectBtn.type = "button";
  inspectBtn.className = "button button-quiet checkers-inspect-btn arcade-inspect-btn";
  inspectBtn.innerHTML = `<span aria-hidden="true">👁️</span> Ver Tabuleiro`;
  inspectBtn.addEventListener("click", () => {
    arcadeOverlayDismissed = true;
    renderGame();
  });

  actions.append(rematchBtn, inspectBtn);
  card.append(header, matchup, actions);
  overlay.append(card);

  return overlay;
}

function getCheckersPieceOwner(piece) {
  if (!piece) return null;
  return piece.toLowerCase() === "w" ? "X" : "O";
}

function getCheckersCapturesForSquare(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const player = getCheckersPieceOwner(piece);
  const isKing = piece === "W" || piece === "B";
  const captures = [];
  const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  for (const [dr, dc] of dirs) {
    if (!isKing) {
      const mr = r + dr;
      const mc = c + dc;
      const jr = r + 2 * dr;
      const jc = c + 2 * dc;
      if (
        jr >= 0 && jr < 8 && jc >= 0 && jc < 8 &&
        board[mr][mc] !== null &&
        getCheckersPieceOwner(board[mr][mc]) !== player &&
        board[jr][jc] === null
      ) {
        captures.push({ from: [r, c], to: [jr, jc], captured: [mr, mc] });
      }
    } else {
      let nr = r + dr;
      let nc = c + dc;
      let enemyPos = null;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const cell = board[nr][nc];
        if (cell === null) {
          if (enemyPos !== null) {
            captures.push({ from: [r, c], to: [nr, nc], captured: enemyPos });
          }
        } else {
          if (getCheckersPieceOwner(cell) === player || enemyPos !== null) break;
          enemyPos = [nr, nc];
        }
        nr += dr;
        nc += dc;
      }
    }
  }
  return captures;
}

function getCheckersSimpleMovesForSquare(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const player = getCheckersPieceOwner(piece);
  const isKing = piece === "W" || piece === "B";
  const moves = [];

  if (!isKing) {
    const dr = player === "X" ? -1 : 1;
    for (const dc of [-1, 1]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === null) {
        moves.push({ from: [r, c], to: [nr, nc] });
      }
    }
  } else {
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === null) {
        moves.push({ from: [r, c], to: [nr, nc] });
        nr += dr;
        nc += dc;
      }
    }
  }
  return moves;
}

function getCheckersAllCaptures(board, player) {
  const captures = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && getCheckersPieceOwner(p) === player) {
        captures.push(...getCheckersCapturesForSquare(board, r, c));
      }
    }
  }
  return captures;
}

function getCheckersLegalMovesForSquare(game, r, c) {
  const piece = game.board[r][c];
  if (!piece || getCheckersPieceOwner(piece) !== game.current_player) return [];
  if (game.must_continue_from) {
    if (game.must_continue_from[0] !== r || game.must_continue_from[1] !== c) return [];
    return getCheckersCapturesForSquare(game.board, r, c);
  }
  return [
    ...getCheckersCapturesForSquare(game.board, r, c),
    ...getCheckersSimpleMovesForSquare(game.board, r, c),
  ];
}

function simulateCheckersMove(board, move) {
  const nextBoard = board.map((row) => [...row]);
  const [fr, fc] = move.from;
  const [tr, tc] = move.to;
  const piece = nextBoard[fr][fc];
  nextBoard[fr][fc] = null;
  if (move.captured) {
    const [cr, cc] = move.captured;
    nextBoard[cr][cc] = null;
  }
  let finalPiece = piece;
  if (piece === "b" && tr === 7) {
    finalPiece = "B";
  }
  nextBoard[tr][tc] = finalPiece;
  return nextBoard;
}

function evaluateCheckersBoard(board) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p === "b") {
        score += 100 + (r * 8); // Valor material + incentivo a avançar rumo à linha 7
        if (r === 0) score += 25; // Proteção da linha de fundo para barrar coroação adversária
        if (c === 0 || c === 7) score += 15; // Borda segura contra flanqueamento
        if (r >= 3 && r <= 4 && c >= 2 && c <= 5) score += 12; // Controle de centro
      } else if (p === "B") {
        score += 320; // Dama voadora é altamente valiosa e móvel
        if (r >= 2 && r <= 5 && c >= 2 && c <= 5) score += 15;
      } else if (p === "w") {
        score -= (100 + ((7 - r) * 8));
        if (r === 7) score -= 25;
        if (c === 0 || c === 7) score -= 15;
        if (r >= 3 && r <= 4 && c >= 2 && c <= 5) score -= 12;
      } else if (p === "W") {
        score -= 320;
        if (r >= 2 && r <= 5 && c >= 2 && c <= 5) score -= 15;
      }
    }
  }
  return score;
}

function getComputerCheckersMove(game) {
  const player = game.current_player; // "O"
  let candidateMoves = [];

  if (game.must_continue_from) {
    const [r, c] = game.must_continue_from;
    candidateMoves = getCheckersCapturesForSquare(game.board, r, c);
  } else {
    const captures = getCheckersAllCaptures(game.board, player);
    if (captures.length > 0) {
      candidateMoves = captures;
    } else {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = game.board[r][c];
          if (p && getCheckersPieceOwner(p) === player) {
            candidateMoves.push(...getCheckersSimpleMovesForSquare(game.board, r, c));
          }
        }
      }
    }
  }

  if (candidateMoves.length === 0) return null;

  const isCapturing = Boolean(candidateMoves[0].captured);
  const scoredMoves = [];

  for (const move of candidateMoves) {
    const nextBoard = simulateCheckersMove(game.board, move);
    let moveScore = evaluateCheckersBoard(nextBoard);

    if (isCapturing) {
      // 1. Bônus por capturas em cadeia subsequentes da mesma peça
      const nextCaptures = getCheckersCapturesForSquare(nextBoard, move.to[0], move.to[1]);
      if (nextCaptures.length > 0) {
        moveScore += 120 * nextCaptures.length;
      }
      // 2. Bônus por coroação na captura
      if (game.board[move.from[0]][move.from[1]] === "b" && move.to[0] === 7) {
        moveScore += 200;
      }
      // 3. Avaliar se o adversário pode contra-capturar de graça
      const oppCaptures = getCheckersAllCaptures(nextBoard, "X");
      if (oppCaptures.length > 0) {
        moveScore -= 40;
      }
    } else {
      // Movimento simples:
      // A. Severa penalidade se mover para uma casa onde o adversário tem captura imediata garantida
      const oppCaptures = getCheckersAllCaptures(nextBoard, "X");
      if (oppCaptures.length > 0) {
        const isTargetCaptured = oppCaptures.some(
          (oc) => oc.captured[0] === move.to[0] && oc.captured[1] === move.to[1]
        );
        if (isTargetCaptured) {
          moveScore -= 260; // Não entregar a peça de graça!
        } else {
          moveScore -= 80;
        }
      }
      // B. Bônus por coroação
      if (game.board[move.from[0]][move.from[1]] === "b" && move.to[0] === 7) {
        moveScore += 220;
      }
    }

    scoredMoves.push({ move, score: moveScore });
  }

  scoredMoves.sort((a, b) => b.score - a.score);

  // Dificuldade Médio-Alto: escolhe entre os melhores lances (margem de 15 pontos)
  const maxScore = scoredMoves[0].score;
  const topTier = scoredMoves.filter((sm) => sm.score >= maxScore - 15);
  const chosen = topTier[Math.floor(Math.random() * topTier.length)].move;

  return { from: chosen.from, to: chosen.to };
}

function createCheckersPieceSvg(piece, isMini = false) {
  const isWhite = piece.toLowerCase() === "w";
  const isKing = piece === "W" || piece === "B";
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("chess-piece-svg", isWhite ? "piece-white" : "piece-black");
  if (isMini) svg.classList.add("is-mini");

  const outer = document.createElementNS(ns, "circle");
  outer.setAttribute("cx", "32");
  outer.setAttribute("cy", "32");
  outer.setAttribute("r", "24");
  outer.setAttribute("fill", isWhite ? "#f8fafc" : "#1e293b");
  outer.setAttribute("stroke", isWhite ? "#cbd5e1" : "#38bdf8");
  outer.setAttribute("stroke-width", "3.5");
  svg.append(outer);

  const inner = document.createElementNS(ns, "circle");
  inner.setAttribute("cx", "32");
  inner.setAttribute("cy", "32");
  inner.setAttribute("r", "16");
  inner.setAttribute("fill", "none");
  inner.setAttribute("stroke", isWhite ? "#94a3b8" : "#0ea5e9");
  inner.setAttribute("stroke-width", "2");
  inner.setAttribute("stroke-dasharray", isKing ? "none" : "4 2");
  svg.append(inner);

  if (isKing) {
    const crown = document.createElementNS(ns, "path");
    crown.setAttribute("d", "M21 38 L23 25 L29 31 L32 22 L35 31 L41 25 L43 38 Z");
    crown.setAttribute("fill", isWhite ? "#eab308" : "#fbbf24");
    crown.setAttribute("stroke", isWhite ? "#b45309" : "#f59e0b");
    crown.setAttribute("stroke-width", "1.5");
    crown.setAttribute("stroke-linejoin", "round");
    svg.append(crown);
  }

  return svg;
}

function renderCheckersBoard() {
  if (currentGame.must_continue_from) {
    checkersSelectedSquare = currentGame.must_continue_from;
  }

  const topBar = document.createElement("div");
  topBar.className = "chess-captured-bar bar-black";
  const blackName = document.createElement("span");
  blackName.className = "chess-player-badge badge-black";
  blackName.textContent = `⚫ ${getPlayerName("O")}`;
  const blackCapturedList = document.createElement("div");
  blackCapturedList.className = "chess-captured-pieces";
  for (let i = 0; i < (currentGame.captured?.O || 0); i++) {
    blackCapturedList.append(createCheckersPieceSvg("w", true));
  }
  topBar.append(blackName, blackCapturedList);

  const bottomBar = document.createElement("div");
  bottomBar.className = "chess-captured-bar bar-white";
  const whiteName = document.createElement("span");
  whiteName.className = "chess-player-badge badge-white";
  whiteName.textContent = `⚪ ${getPlayerName("X")}`;
  const whiteCapturedList = document.createElement("div");
  whiteCapturedList.className = "chess-captured-pieces";
  for (let i = 0; i < (currentGame.captured?.X || 0); i++) {
    whiteCapturedList.append(createCheckersPieceSvg("b", true));
  }
  bottomBar.append(whiteName, whiteCapturedList);

  const boardWrapper = document.createElement("div");
  boardWrapper.className = "chess-board-wrapper";

  const grid = document.createElement("div");
  grid.className = "chess-grid";
  grid.setAttribute("role", "grid");
  grid.setAttribute("aria-label", "Tabuleiro de Damas 8 por 8");

  const validTargets = new Map();
  if (checkersSelectedSquare) {
    const [selR, selC] = checkersSelectedSquare;
    const moves = getCheckersLegalMovesForSquare(currentGame, selR, selC);
    moves.forEach((m) => validTargets.set(`${m.to[0]},${m.to[1]}`, m));
  }

  const lastMoveFrom = currentGame.last_move?.from;
  const lastMoveTo = currentGame.last_move?.to;

  const rowOrder = isBoardFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colOrder = isBoardFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  for (const r of rowOrder) {
    for (const c of colOrder) {
      const square = document.createElement("button");
      square.type = "button";
      const isLight = (r + c) % 2 === 0;
      const piece = currentGame.board[r][c];
      const isSelected = checkersSelectedSquare && checkersSelectedSquare[0] === r && checkersSelectedSquare[1] === c;
      const isValidTarget = validTargets.has(`${r},${c}`);
      const isCapture = isValidTarget && validTargets.get(`${r},${c}`).captured !== undefined;
      const isLastMove =
        (lastMoveFrom && lastMoveFrom[0] === r && lastMoveFrom[1] === c) ||
        (lastMoveTo && lastMoveTo[0] === r && lastMoveTo[1] === c);

      let squareClasses = `chess-square ${isLight ? "square-light" : "square-dark"}`;
      if (isSelected) squareClasses += " is-selected";
      if (isValidTarget) squareClasses += isCapture ? " is-valid-capture" : " is-valid-target";
      if (isLastMove) squareClasses += " is-last-move";

      square.className = squareClasses;
      square.dataset.row = r;
      square.dataset.col = c;

      const fileLetter = String.fromCharCode(97 + c);
      const rankNumber = 8 - r;
      square.setAttribute("aria-label", `Casa ${fileLetter}${rankNumber}`);

      if (c === (isBoardFlipped ? 7 : 0)) {
        const rankLabel = document.createElement("span");
        rankLabel.className = "chess-coord coord-rank";
        rankLabel.textContent = rankNumber;
        square.append(rankLabel);
      }
      if (r === (isBoardFlipped ? 0 : 7)) {
        const fileLabel = document.createElement("span");
        fileLabel.className = "chess-coord coord-file";
        fileLabel.textContent = fileLetter;
        square.append(fileLabel);
      }

      if (piece) {
        square.append(createCheckersPieceSvg(piece, false));
      }

      square.addEventListener("click", () => handleCheckersSquareClick(r, c));
      grid.append(square);
    }
  }

  boardWrapper.append(grid);

  if (currentGame.winner) {
    const loser = currentGame.winner === "X" ? "O" : "X";
    if (!checkersOverlayDismissed) {
      const victoryOverlay = createCheckersVictoryOverlay(currentGame.winner, loser);
      boardWrapper.append(victoryOverlay);
    } else {
      const reopenBtn = document.createElement("button");
      reopenBtn.type = "button";
      reopenBtn.className = "button checkers-reopen-overlay-btn";
      reopenBtn.innerHTML = `<span aria-hidden="true">👑</span> Ver Resultado`;
      reopenBtn.setAttribute("title", "Reabrir o resultado da partida");
      reopenBtn.addEventListener("click", () => {
        checkersOverlayDismissed = false;
        renderGame();
      });
      boardWrapper.append(reopenBtn);
    }
  }

  if (isBoardFlipped) {
    elements.board.append(bottomBar, boardWrapper, topBar);
  } else {
    elements.board.append(topBar, boardWrapper, bottomBar);
  }
}

function createCheckersVictoryOverlay(winner, loser) {
  const winnerName = getPlayerName(winner);
  const loserName = getPlayerName(loser);
  const winnerIsWhite = winner === "X";
  const loserIsWhite = loser === "X";

  const overlay = document.createElement("div");
  overlay.className = "checkers-gameover-overlay";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  overlay.setAttribute("aria-label", `Vitória de ${winnerName} e derrota de ${loserName}`);

  // Partículas de celebração estilo arcade
  const particles = document.createElement("div");
  particles.className = "checkers-particles";
  particles.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 14; i++) {
    const p = document.createElement("span");
    p.className = `checkers-particle particle-${(i % 5) + 1}`;
    particles.append(p);
  }
  overlay.append(particles);

  const card = document.createElement("div");
  card.className = "checkers-gameover-card";

  const header = document.createElement("div");
  header.className = "checkers-gameover-header";

  const eyebrow = document.createElement("span");
  eyebrow.className = "checkers-eyebrow";
  eyebrow.textContent = "FIM DE PARTIDA · DAMAS";

  const title = document.createElement("h2");
  title.className = "checkers-gameover-title";
  title.textContent = `Vitória de ${winnerName}! 👑`;

  header.append(eyebrow, title);

  const matchup = document.createElement("div");
  matchup.className = "checkers-result-matchup";

  const loserHasPieces = currentGame.board.some((row) =>
    row.some((p) => p && getCheckersPieceOwner(p) === loser)
  );
  const isBlocked = currentGame.loss_reason === "blocked" || loserHasPieces;

  // --- Lado do Vencedor ---
  const winnerCard = document.createElement("div");
  winnerCard.className = "checkers-podium is-winner";

  const winBadge = document.createElement("span");
  winBadge.className = "checkers-podium-badge win-badge";
  winBadge.innerHTML = `<span class="badge-icon" aria-hidden="true">👑</span> VITÓRIA`;

  const winnerStage = document.createElement("div");
  winnerStage.className = "checkers-stage stage-winner";

  const winnerGlow = document.createElement("div");
  winnerGlow.className = "winner-glow-ring";
  winnerGlow.setAttribute("aria-hidden", "true");

  const winnerPieceWrap = document.createElement("div");
  winnerPieceWrap.className = "checkers-piece-wrapper winner-piece";
  winnerPieceWrap.append(createCheckersPieceSvg(winnerIsWhite ? "W" : "B", false));

  const winnerTrophy = document.createElement("span");
  winnerTrophy.className = "winner-trophy-badge";
  winnerTrophy.setAttribute("aria-hidden", "true");
  winnerTrophy.textContent = "🏆";

  winnerStage.append(winnerGlow, winnerPieceWrap, winnerTrophy);

  const winnerPlayerName = document.createElement("strong");
  winnerPlayerName.className = "checkers-player-title";
  winnerPlayerName.textContent = winnerName;

  const winnerSideTag = document.createElement("span");
  winnerSideTag.className = "checkers-side-tag";
  winnerSideTag.textContent = winnerIsWhite ? "Peças Brancas ⚪" : "Peças Pretas ⚫";

  const winnerSubtext = document.createElement("span");
  winnerSubtext.className = "checkers-status-subtext win-text";
  winnerSubtext.textContent = isBlocked ? "Encurralou o adversário!" : "Dominou o tabuleiro!";

  winnerCard.append(winBadge, winnerStage, winnerPlayerName, winnerSideTag, winnerSubtext);

  // --- Divisor VS ---
  const divider = document.createElement("div");
  divider.className = "checkers-vs-divider";
  divider.setAttribute("aria-hidden", "true");
  divider.innerHTML = `<span>VS</span>`;

  // --- Lado do Derrotado ---
  const loserCard = document.createElement("div");
  loserCard.className = "checkers-podium is-loser";

  const loseBadge = document.createElement("span");
  loseBadge.className = `checkers-podium-badge lose-badge ${isBlocked ? "badge-blocked" : ""}`;
  loseBadge.innerHTML = isBlocked
    ? `<span class="badge-icon" aria-hidden="true">🚫</span> ENCURRALADO`
    : `<span class="badge-icon" aria-hidden="true">💀</span> DERROTA`;

  const loserStage = document.createElement("div");
  loserStage.className = "checkers-stage stage-loser";

  const loserPieceWrap = document.createElement("div");
  loserPieceWrap.className = "checkers-piece-wrapper loser-piece checkers-loser-piece";
  loserPieceWrap.append(createCheckersPieceSvg(loserIsWhite ? "w" : "b", false));

  loserStage.append(loserPieceWrap);

  const loserPlayerName = document.createElement("strong");
  loserPlayerName.className = "checkers-player-title";
  loserPlayerName.textContent = loserName;

  const loserSideTag = document.createElement("span");
  loserSideTag.className = "checkers-side-tag";
  loserSideTag.textContent = loserIsWhite ? "Peças Brancas ⚪" : "Peças Pretas ⚫";

  const loserSubtext = document.createElement("span");
  loserSubtext.className = "checkers-status-subtext lose-text";
  loserSubtext.textContent = isBlocked ? "Sem saída! Bloqueio total" : "Todas as peças capturadas";

  loserCard.append(loseBadge, loserStage, loserPlayerName, loserSideTag, loserSubtext);

  matchup.append(winnerCard, divider, loserCard);

  // --- Ações ---
  const actions = document.createElement("div");
  actions.className = "checkers-gameover-actions";

  const rematchBtn = document.createElement("button");
  rematchBtn.type = "button";
  rematchBtn.className = "button button-primary checkers-rematch-btn";
  rematchBtn.innerHTML = `<span aria-hidden="true">⚔️</span> Revanche`;
  rematchBtn.addEventListener("click", () => {
    startNewMatch();
  });

  const inspectBtn = document.createElement("button");
  inspectBtn.type = "button";
  inspectBtn.className = "button button-quiet checkers-inspect-btn";
  inspectBtn.innerHTML = `<span aria-hidden="true">👁️</span> Ver Tabuleiro`;
  inspectBtn.addEventListener("click", () => {
    checkersOverlayDismissed = true;
    renderGame();
  });

  actions.append(rematchBtn, inspectBtn);
  card.append(header, matchup, actions);
  overlay.append(card);

  return overlay;
}

function handleCheckersSquareClick(r, c) {
  if (currentGame.winner || currentGame.draw) return;
  if (playMode === "cpu" && currentGame.current_player === "O") return;
  if (playMode === "online" && !isMyOnlineTurn()) return;

  if (checkersSelectedSquare) {
    const [fromR, fromC] = checkersSelectedSquare;
    if (fromR === r && fromC === c) {
      if (currentGame.must_continue_from) {
        checkersSelectedSquare = null;
        playMove({ action: "end-turn" });
        return;
      }
      checkersSelectedSquare = null;
      renderGame();
      return;
    }

    const moves = getCheckersLegalMovesForSquare(currentGame, fromR, fromC);
    const chosenMove = moves.find((m) => m.to[0] === r && m.to[1] === c);
    if (chosenMove) {
      checkersSelectedSquare = null;
      playMove({ from: [fromR, fromC], to: [r, c] });
      return;
    }

    if (!currentGame.must_continue_from) {
      const clickedPiece = currentGame.board[r][c];
      if (clickedPiece && getCheckersPieceOwner(clickedPiece) === currentGame.current_player) {
        checkersSelectedSquare = [r, c];
      } else {
        checkersSelectedSquare = null;
      }
      renderGame();
    }
    return;
  }

  const clickedPiece = currentGame.board[r][c];
  if (clickedPiece && getCheckersPieceOwner(clickedPiece) === currentGame.current_player) {
    checkersSelectedSquare = [r, c];
    renderGame();
  }
}

function renderBoardRace() {
  const playerMustSkip = currentGame.skip_turns[currentGame.current_player] > 0;
  elements.raceFloatingDie.hidden = Boolean(currentGame.winner) || raceAnimationActive;
  elements.raceFloatingDie.disabled = Boolean(currentGame.winner) || raceAnimationActive;
  elements.raceFloatingDieLabel.textContent = playerMustSkip ? "Passar vez" : "Rolar dado";
  elements.raceFloatingDie.setAttribute(
    "aria-label",
    playerMustSkip ? "Passar vez sem rolar o dado" : "Rolar dado",
  );
  renderRaceDieFace(elements.raceFloatingDieFace, currentGame.last_roll);

  const positions = raceVisualPositions || currentGame.positions;
  raceCameraAnchorHouse = raceManualCameraHouse ?? (positions.X + positions.O) / 2;
  raceCameraHouseSpacing = raceManualCameraHouse === undefined
    ? Math.min(
      70,
      (RACE_SCENE_HEIGHT * 0.72) / Math.max(1, Math.abs(positions.X - positions.O)),
    )
    : 70;
  raceFurthestHouseReached = Math.max(
    raceFurthestHouseReached,
    positions.X,
    positions.O,
  );
  const naturalHorizon = Math.min(
    currentGame.finish,
    raceFurthestHouseReached + RACE_HOUSE_LOOKAHEAD,
  );
  const previousVisibleHouse = raceLastVisibleHouse;
  const animateNewHouses = Boolean(raceVisualPositions) && previousVisibleHouse > 0;
  const visibleThrough = Math.min(
    currentGame.finish,
    Math.max(naturalHorizon, raceExploredHouseThrough),
  );
  const scenePixelRatio = Math.min(elements.board.clientWidth || 520, 520) / RACE_SCENE_WIDTH;

  const track = document.createElement("div");
  track.className = "race-track";
  track.setAttribute("role", "list");
  const sceneNamespace = "http://www.w3.org/2000/svg";
  const trailSamples = Array.from({ length: 301 }, (_, index) =>
    getRaceScenePoint(index / 300));
  const trailSvg = document.createElementNS(sceneNamespace, "svg");
  trailSvg.classList.add("race-trail");
  trailSvg.setAttribute("viewBox", `0 0 ${RACE_SCENE_WIDTH} ${RACE_SCENE_HEIGHT}`);
  trailSvg.setAttribute("preserveAspectRatio", "none");
  trailSvg.setAttribute("aria-hidden", "true");

  const definitions = document.createElementNS(sceneNamespace, "defs");
  const surfaceGradient = document.createElementNS(sceneNamespace, "linearGradient");
  surfaceGradient.id = "race-trail-surface";
  surfaceGradient.setAttribute("x1", "0");
  surfaceGradient.setAttribute("y1", "0");
  surfaceGradient.setAttribute("x2", "0");
  surfaceGradient.setAttribute("y2", String(RACE_SCENE_HEIGHT));
  surfaceGradient.setAttribute("gradientUnits", "userSpaceOnUse");
  for (const [offset, color] of [
    ["0%", "#687b68"],
    ["45%", "#536c58"],
    ["100%", "#344b4d"],
  ]) {
    const stop = document.createElementNS(sceneNamespace, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    surfaceGradient.append(stop);
  }
  definitions.append(surfaceGradient);

  const trailSide = document.createElementNS(sceneNamespace, "path");
  trailSide.setAttribute("d", getRaceTrailPath(trailSamples, 42));
  trailSide.setAttribute("fill", "#17232c");

  const trailSurface = document.createElementNS(sceneNamespace, "path");
  trailSurface.setAttribute("d", getRaceTrailPath(trailSamples));
  trailSurface.setAttribute("fill", "url(#race-trail-surface)");
  trailSurface.setAttribute("stroke", "#879579");
  trailSurface.setAttribute("stroke-width", "9");
  trailSurface.setAttribute("stroke-linejoin", "round");

  const trailCenter = document.createElementNS(sceneNamespace, "polyline");
  trailCenter.setAttribute(
    "points",
    trailSamples.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "),
  );
  trailCenter.setAttribute("fill", "none");
  trailCenter.setAttribute("stroke", "#d4d89a");
  trailCenter.setAttribute("stroke-width", "8");
  trailCenter.setAttribute("stroke-dasharray", "3 34");
  trailCenter.setAttribute("stroke-linecap", "round");
  trailCenter.setAttribute("opacity", ".36");
  trailSvg.append(definitions, trailSide, trailSurface, trailCenter);
  track.append(trailSvg);

  const effectSymbols = {
    advance: "↗",
    back: "↙",
    skip: "Ⅱ",
    reroll: "↻",
    "return-to-start": "↶",
    "return-to-house": "⇣",
  };
  for (let house = 1; house <= currentGame.finish; house += 1) {
    const point = getRaceScenePoint((house - 1) / (currentGame.finish - 1));
    const effect = currentGame.special_spaces[String(house)];
    const sceneryType = getRaceSceneryType(house);
    const scenerySide = house % 2 === 0 ? -1 : 1;
    if (sceneryType) {
      track.append(createRaceScenery(sceneryType, house, point, scenerySide, visibleThrough));
    }
    if (effect) {
      const signSide = sceneryType ? -scenerySide : point.x >= RACE_SCENE_WIDTH / 2 ? -1 : 1;
      const hasOccupant = positions.X === house || positions.O === house;
      const showLabel = hasOccupant || raceSelectedHouse === house;
      track.append(createRaceRoadSign(
        effect,
        house,
        point,
        signSide,
        scenePixelRatio,
        visibleThrough,
        showLabel,
      ));
    }
    const cell = document.createElement("div");
    const alternatingSurface = house % 4 === 2 || house % 4 === 3;
    cell.className = `race-cell${effect ? " has-effect" : ""}${alternatingSurface ? " is-alt" : ""}${house === 1 ? " is-start" : ""}${house === currentGame.finish ? " is-finish" : ""}`;
    cell.dataset.house = String(house);
    cell.style.left = `${(point.x / RACE_SCENE_WIDTH) * 100}%`;
    cell.style.top = `${(point.y / RACE_SCENE_HEIGHT) * 100}%`;
    cell.style.zIndex = String(Math.round(point.scale * 100));
    cell.style.width = `${(110 * point.scale / RACE_SCENE_WIDTH) * 100}%`;
    cell.style.height = `${(58 * point.scale / RACE_SCENE_HEIGHT) * 100}%`;
    const typeScale = point.scale * scenePixelRatio;
    cell.style.setProperty("--cell-shadow-y", `${Math.max(1.5, 16 * typeScale)}px`);
    cell.style.setProperty("--cell-shadow-fall", `${Math.max(3, 22 * typeScale)}px`);
    cell.style.setProperty("--cell-shadow-blur", `${Math.max(2, 12 * typeScale)}px`);
    cell.style.setProperty("--cell-label-size", `${Math.max(4, 17 * typeScale)}px`);
    cell.style.setProperty("--cell-icon-size", `${Math.max(7, 24 * typeScale)}px`);
    cell.style.setProperty("--cell-icon-font-size", `${Math.max(6, 16 * typeScale)}px`);
    const isUnrevealed = house > visibleThrough;
    cell.classList.toggle("is-unrevealed", isUnrevealed);
    cell.toggleAttribute("aria-hidden", isUnrevealed);
    if (animateNewHouses && house > previousVisibleHouse && house <= visibleThrough) {
      cell.classList.add("is-unveiling");
    }
    cell.setAttribute("role", "listitem");
    const occupants = ["X", "O"].filter((mark) => positions[mark] === house);
    if (currentGame.winner && positions[currentGame.winner] === house) cell.classList.add("has-winner");
    const labelParts = [`Casa ${house}`];
    if (house === 1) labelParts.push("início");
    if (house === currentGame.finish) labelParts.push("chegada");
    if (effect) labelParts.push(effect.label);
    if (occupants.length) labelParts.push(occupants.map(getPlayerName).join(" e "));
    cell.setAttribute("aria-label", labelParts.join(", "));

    const number = document.createElement("span");
    number.className = "race-cell-number";
    number.textContent = house;
    cell.append(number);
    if (effect) {
      const effectIcon = document.createElement("span");
      effectIcon.className = "race-effect-icon";
      effectIcon.textContent = effectSymbols[effect.type];
      effectIcon.setAttribute("aria-hidden", "true");
      cell.append(effectIcon);
    }
    for (const mark of occupants) {
      const token = document.createElement("span");
      token.className = `race-token token-${mark.toLowerCase()}${raceHopPlayer === mark ? " is-hopping" : ""}`;
      token.setAttribute("aria-hidden", "true");
      token.append(createRaceMascot(mark));
      cell.append(token);
    }
    track.append(cell);
  }

  const legend = document.createElement("div");
  legend.className = "race-legend";
  legend.setAttribute("aria-label", "Legenda dos efeitos");
  for (const [symbol, description] of [
    ["↗", "avance"],
    ["↙", "volte"],
    ["Ⅱ", "perca a vez"],
    ["↻", "jogue de novo"],
    ["↶", "volte ao início"],
    ["⇣", "vá à casa indicada"],
  ]) {
    const item = document.createElement("span");
    item.textContent = `${symbol} ${description}`;
    legend.append(item);
  }

  raceLastVisibleHouse = visibleThrough;
  track.setAttribute(
    "aria-label",
    visibleThrough === currentGame.finish
      ? `Trilha completa com ${currentGame.finish} casas`
      : `Trilha com ${currentGame.finish} casas; visíveis até a casa ${visibleThrough}`,
  );
  const scene = document.createElement("div");
  scene.className = "race-scene";
  scene.append(track);
  elements.board.append(scene, legend);
  updateRaceCamera(scene, positions);
}

function createRaceMascot(mark) {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("class", "race-mascot");
  svg.setAttribute("viewBox", "0 0 48 52");
  svg.setAttribute("aria-hidden", "true");
  const shapes = mark === "X"
    ? [
      ["path", { d: "M12 37C2 42 3 28 10 24c6-4 12 1 10 7-5-2-8 1-5 5Z", fill: "#d9793f", stroke: "#713d36", "stroke-width": "2" }],
      ["path", { d: "m9 20-3-15q9 1 16 11 6-8 20-10l-3 17q5 9 0 17-5 10-17 10T5 39q-4-9 4-19Z", fill: "#ffb66d", stroke: "#713d36", "stroke-width": "2.5", "stroke-linejoin": "round" }],
      ["path", { d: "m10 9 7 8-7-2Zm26-1-8 9 9-3Z", fill: "#f37b9d" }],
      ["ellipse", { cx: "17", cy: "28", rx: "2.8", ry: "3.5", fill: "#fff8df" }],
      ["ellipse", { cx: "31", cy: "28", rx: "2.8", ry: "3.5", fill: "#fff8df" }],
      ["circle", { cx: "18", cy: "29", r: "1.5", fill: "#33283a" }],
      ["circle", { cx: "30", cy: "29", r: "1.5", fill: "#33283a" }],
      ["ellipse", { cx: "24", cy: "35", rx: "7", ry: "4.5", fill: "#ffe8c8" }],
      ["path", { d: "m22 34 2 1 2-1m-2 1v2m-3 1q3 3 6 0", fill: "none", stroke: "#713d36", "stroke-width": "1.4", "stroke-linecap": "round" }],
      ["circle", { cx: "12", cy: "34", r: "2", fill: "#f37b9d", opacity: ".8" }],
      ["circle", { cx: "36", cy: "34", r: "2", fill: "#f37b9d", opacity: ".8" }],
    ]
    : [
      ["path", { d: "M10 38C2 40 3 29 9 26c5-3 9 0 10 4l-3 8Z", fill: "#4c8ba4", stroke: "#24495f", "stroke-width": "2" }],
      ["path", { d: "M7 22Q4 16 11 13l3-9 9 8q6-2 11 1l7-7 2 13q5 8 0 16-5 10-18 10T6 36q-3-7 1-14Z", fill: "#83d7d0", stroke: "#24495f", "stroke-width": "2.5", "stroke-linejoin": "round" }],
      ["path", { d: "m14 8 6 7-8-3Zm23 3-8 4 7-1Z", fill: "#a4f0d7" }],
      ["ellipse", { cx: "17", cy: "27", rx: "2.8", ry: "3.5", fill: "#f5ffec" }],
      ["ellipse", { cx: "31", cy: "27", rx: "2.8", ry: "3.5", fill: "#f5ffec" }],
      ["circle", { cx: "18", cy: "28", r: "1.5", fill: "#263c52" }],
      ["circle", { cx: "30", cy: "28", r: "1.5", fill: "#263c52" }],
      ["ellipse", { cx: "24", cy: "35", rx: "7", ry: "4.5", fill: "#d8fff0" }],
      ["path", { d: "m22 34 2 1 2-1m-2 1v2m-3 1q3 3 6 0", fill: "none", stroke: "#24495f", "stroke-width": "1.4", "stroke-linecap": "round" }],
      ["circle", { cx: "12", cy: "33", r: "2", fill: "#70a7ff", opacity: ".8" }],
      ["circle", { cx: "36", cy: "33", r: "2", fill: "#70a7ff", opacity: ".8" }],
    ];
  for (const [tagName, attributes] of shapes) {
    const shape = document.createElementNS(namespace, tagName);
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
    svg.append(shape);
  }
  return svg;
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

  const labelTextNode = document.createElement("span");
  labelTextNode.className = "hangman-input-label-text";
  labelTextNode.textContent = labelText;
  label.append(labelTextNode);

  const inputWrapper = document.createElement("div");
  inputWrapper.className = "hangman-input-wrapper";

  const input = document.createElement("input");
  input.type = inputType;
  input.maxLength = 32;
  input.required = true;
  input.autocomplete = "off";
  input.autocapitalize = "characters";
  input.spellcheck = false;
  input.placeholder = placeholder;
  inputWrapper.append(input);

  if (inputType === "password") {
    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "hangman-toggle-visibility";
    toggleButton.setAttribute("aria-label", "Visualizar palavra digitada");
    toggleButton.setAttribute("title", "Visualizar palavra");
    toggleButton.innerHTML = "👁️";

    let isRevealed = false;
    toggleButton.addEventListener("click", () => {
      isRevealed = !isRevealed;
      input.type = isRevealed ? "text" : "password";
      toggleButton.innerHTML = isRevealed ? "🙈" : "👁️";
      toggleButton.setAttribute(
        "aria-label",
        isRevealed ? "Ocultar palavra digitada" : "Visualizar palavra digitada",
      );
      toggleButton.setAttribute(
        "title",
        isRevealed ? "Ocultar palavra" : "Visualizar palavra",
      );
      input.focus();
    });
    inputWrapper.append(toggleButton);
  }

  label.append(inputWrapper);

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
  button.disabled = Boolean(used || currentGame.winner || isComputerTurn() || isP2PBlocked());
  button.setAttribute("aria-label", label);
  button.addEventListener("click", () => playMove(move));
  return button;
}

function getGameMessage() {
  const { current_player: player, winner, draw, kind, owners } = currentGame;
  const isCpu = playMode === "cpu";
  const isP2P = window.P2PManager && window.P2PManager.isConnected();

  if (isP2P && !winner && !draw) {
    if (!window.P2PManager.isMyTurn()) {
      return `Aguardando a jogada de ${getPlayerName(player)}... 📡`;
    }
  }
  if (kind === "connect-four") {
    if (winner) return `Vitória! ${getPlayerName(winner)} conectou 4! 🔴🟡`;
    if (draw) return "Empate! O tabuleiro está cheio. Que tal uma revanche?";
    if (isCpu && player === "O") return "Computador pensando na coluna...";
    return `Vez de ${getPlayerName(player)} (${player === "X" ? "Vermelho 🔴" : "Amarelo 🟡"}) · Escolha uma coluna`;
  }
  if (kind === "checkers") {
    if (winner) return `Vitória! ${getPlayerName(winner)} venceu a partida! 👑`;
    if (draw) return currentGame.draw_reason || "Empate!";
    if (currentGame.must_continue_from) return `Captura em cadeia! Continue ou clique na peça para encerrar a vez.`;
    return `Vez de ${getPlayerName(player)} mover.`;
  }

  if (kind === "chess") {
    if (winner === "draw" || draw) {
      if (currentGame.draw_reason === "stalemate") return "Empate por Afogamento (Rei afogado)!";
      if (currentGame.draw_reason === "insufficient_material") return "Empate por Material Insuficiente!";
      if (currentGame.draw_reason === "fifty_moves") return "Empate pela Regra dos 50 lances!";
      return "Empate! Que tal uma revanche?";
    }
    if (winner) return `Xeque-mate! ${getPlayerName(winner)} venceu a partida! 👑`;
    if (isCpu && player === "O") return "Computador pensando na jogada de xadrez...";
    if (currentGame.is_check) {
      return `⚠️ Xeque! Vez de ${getPlayerName(player)} defender o Rei!`;
    }
    return `Vez de ${getPlayerName(player)} (${player === "X" ? "Brancas" : "Pretas"}) · Toque numa peça para ver os lances`;
  }
  if (kind === "hangman") {
    if (winner) {
      return winner === currentGame.guesser
        ? `${getPlayerName(winner)} acertou! A palavra era ${currentGame.word}.`
        : `${getPlayerName(winner)} venceu! A palavra era ${currentGame.word}.`;
    }
    if (currentGame.phase === "setting-word") {
      return isCpu && currentGame.word_setter === "O"
        ? "Computador escolhendo a palavra..."
        : `${getPlayerName(currentGame.word_setter)}, escolha uma palavra secreta.`;
    }
    if (currentGame.phase === "passing-device") return `Palavra guardada. Vez de ${getPlayerName(currentGame.guesser)} adivinhar.`;
    if (isCpu && currentGame.guesser === "O") return "Computador pensando no palpite...";
    return isCpu
      ? "Sua vez de adivinhar! Use a dica e tente uma letra ou a palavra completa."
      : `Vez de ${getPlayerName(currentGame.guesser)}: tente uma letra ou a palavra completa.`;
  }
  if (kind === "board-race") {
    if (winner) return `${getPlayerName(winner)} venceu! Chegou à casa final.`;
    if (currentGame.skip_turns[player]) {
      return `${getPlayerName(player)} perdeu a vez.${isCpu && player === "O" ? "" : " Toque em “Passar vez” para continuar."}`;
    }
    if (isCpu && player === "O" && !raceAnimationActive) {
      return "Vez do Computador: rolando o dado...";
    }
    return currentGame.last_event
      ? currentGame.last_event.replace(/\b[XO]\b/g, (mark) => getPlayerName(mark))
      : `Vez de ${getPlayerName(player)}: role o dado e avance pelo tabuleiro.`;
  }
  if (winner === "draw" || draw) return "Deu velha! Que tal uma revanche?";
  if (winner) return `${getPlayerName(winner)} venceu! Que tal uma revanche?`;
  if (isCpu && player === "O") return "Computador pensando na jogada...";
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

function updateHomeModeUI() {
  const isCpu = playMode === "cpu";
  if (elements.modeP2P) {
    elements.modeP2P.classList.toggle("is-active", !isCpu);
    elements.modeP2P.setAttribute("aria-checked", String(!isCpu));
  }
  if (elements.modeCpu) {
    elements.modeCpu.classList.toggle("is-active", isCpu);
    elements.modeCpu.setAttribute("aria-checked", String(isCpu));
  }
  if (elements.playerOName) {
    if (isCpu) {
      elements.playerOName.value = "Computador 🤖";
      elements.playerOName.disabled = true;
    } else {
      elements.playerOName.value = playerNames.O;
      elements.playerOName.disabled = false;
    }
  }
}

function updateHomeP2PState() {
  refreshElements();
  const banner = elements.p2pSessionBanner;
  if (!banner) return;

  const isConnected = window.P2PManager && window.P2PManager.isConnected();
  if (!isConnected) {
    banner.hidden = true;
    banner.classList.remove("is-host", "is-guest");
    return;
  }

  const role = window.P2PManager.getRole();
  banner.hidden = false;
  banner.classList.remove("is-host", "is-guest");

  if (role === "host") {
    banner.classList.add("is-host");
    if (elements.p2pSessionTitle) elements.p2pSessionTitle.textContent = "Multiplayer Wi-Fi Ativo · Jogador X (Criador)";
    if (elements.p2pSessionDesc) elements.p2pSessionDesc.textContent = "Você é o Criador da Sala. Escolha qualquer jogo no catálogo abaixo para iniciar a partida!";
  } else {
    banner.classList.add("is-guest");
    if (elements.p2pSessionTitle) elements.p2pSessionTitle.textContent = "Multiplayer Wi-Fi Ativo · Jogador O (Convidado)";
    if (elements.p2pSessionDesc) elements.p2pSessionDesc.textContent = "Conectado com o Criador da Sala (Jogador X)! Aguarde o anfitrião escolher o jogo no catálogo... ⏳";
  }
}

let gameListenersInitialized = false;
function initializeGameListeners() {
  if (gameListenersInitialized) return;
  refreshElements();
  if (elements.resetGameButton) elements.resetGameButton.addEventListener("click", resetGame);
  if (elements.newGameButton) elements.newGameButton.addEventListener("click", startNewMatch);
  if (elements.cancelResetButton && elements.resetDialog) {
    elements.cancelResetButton.addEventListener("click", () => elements.resetDialog.close());
  }
  if (elements.confirmResetButton) elements.confirmResetButton.addEventListener("click", confirmGameReset);

  if (elements.modeToggle) {
    elements.modeToggle.addEventListener("click", () => {
      if (window.P2PManager && window.P2PManager.isConnected()) {
        showToast("No modo Wi-Fi/P2P, a partida é entre 2 jogadores reais.");
        return;
      }
      const nextMode = playMode === "cpu" ? "pvp" : "cpu";
      savePlayMode(nextMode);
      window.clearTimeout(computerMoveTimer);
      showToast(nextMode === "cpu" ? "Modo: Contra o Computador 🤖" : "Modo: 2 Jogadores 👥");
      const startingPlayer = (currentGame && currentGame.kind === "hangman" && nextMode === "cpu") ? "O" : "X";
      if (currentGame) {
        newGame(currentGame.kind, currentGame.columns || 3, startingPlayer);
      }
    });
  }

  if (elements.backButton) {
    elements.backButton.addEventListener("click", (e) => {
      if (elements.homeScreen) {
        e.preventDefault();
        if (window.P2PManager && window.P2PManager.isConnected()) {
          if (window.P2PManager.getRole() === "host") {
            window.P2PManager.sendMessage({ type: "RETURN_TO_CATALOG" });
          }
        }
        returnToCatalogInApp();
      }
    });
  }

  const invalidBackBtn = document.querySelector("#invalid-back-button");
  if (invalidBackBtn && elements.homeScreen) {
    invalidBackBtn.addEventListener("click", (e) => {
      e.preventDefault();
      returnToCatalogInApp();
    });
  }

  gameListenersInitialized = true;
}

async function launchGameInApp(kind, size = 3, startingPlayer = "X") {
  refreshElements();
  const game = gameCatalog.find((entry) => entry.kind === kind);
  if (!game) {
    if (elements.homeScreen) elements.homeScreen.hidden = true;
    if (elements.gameContent) elements.gameContent.hidden = true;
    if (elements.invalidGame) elements.invalidGame.hidden = false;
    document.title = "Jogo não encontrado | Jogos de Papel";
    setStatus("Jogo não encontrado", "error");
    return;
  }

  if (elements.homeScreen) elements.homeScreen.hidden = true;
  if (elements.invalidGame) elements.invalidGame.hidden = true;
  if (elements.gameContent) elements.gameContent.hidden = false;

  if (elements.title) elements.title.textContent = game.title;
  document.title = `${game.title} | Jogos de Papel`;

  initializeGameListeners();

  if (game.kind === "board-race") {
    if (elements.raceFloatingDie) elements.raceFloatingDie.addEventListener("click", startRaceRoll);
    initializeRaceBoardNavigation();
  }

  try {
    setStatus("Carregando o jogo...");
    if (!pyodide) {
      await loadPyodideEngine();
    }
    if (game.kind === "hangman") {
      await loadHangmanDatabase();
    }

    if (window.P2PManager && window.P2PManager.isConnected()) {
      savePlayMode("pvp");
    }

    let actualStartingPlayer = startingPlayer;
    if (game.kind === "hangman" && playMode === "cpu") {
      actualStartingPlayer = "O";
    }

    newGame(game.kind, size || selectedGameSize(game), actualStartingPlayer);
    setStatus("Pronto");
    Logger.info("App", `Partida de [${game.kind}] carregada dinamicamente.`);
  } catch (error) {
    Logger.error("App", "Erro ao carregar motor Python para o jogo:", error);
    setGameLoadingError("Falha ao inicializar partida", "Conecte-se à internet uma vez para carregar o motor Python.");
    showToast("Conecte-se à internet uma vez para carregar o motor Python.");
  }
}

function returnToCatalogInApp() {
  refreshElements();
  window.clearTimeout(computerMoveTimer);
  currentGame = null;
  window.currentGame = null;

  if (elements.gameContent) elements.gameContent.hidden = true;
  if (elements.invalidGame) elements.invalidGame.hidden = true;
  if (elements.homeScreen) elements.homeScreen.hidden = false;

  document.title = "Jogos de Papel";
  setStatus("Pronto");

  updateHomeP2PState();
}

function initializeHomePage() {
  elements.playerXName.value = playerNames.X;
  elements.playerOName.value = playerNames.O;
  updateHomeModeUI();
  renderGameCards();
  setupGameFilters();
  updateHomeP2PState();
  if (window.P2PManager && typeof window.P2PManager.initUI === "function") {
    window.P2PManager.initUI();
  }

  if (elements.modeP2P) {
    elements.modeP2P.addEventListener("click", () => {
      savePlayMode("pvp");
      updateHomeModeUI();
      showToast("Modo: 2 Jogadores (Local) 👥");
    });
  }
  if (elements.modeCpu) {
    elements.modeCpu.addEventListener("click", () => {
      savePlayMode("cpu");
      updateHomeModeUI();
      showToast("Modo: 1 Jogador (vs Computador) 🤖");
    });
  }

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
  const params = new URLSearchParams(location.search);
  const urlMode = params.get("mode");
  if (urlMode === "cpu" || urlMode === "pvp") {
    savePlayMode(urlMode);
  }
  const kind = params.get("game");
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
  initializeGameListeners();

  if (game.kind === "board-race") {
    elements.raceFloatingDie.addEventListener("click", startRaceRoll);
    initializeRaceBoardNavigation();
  }
  if (window.P2PManager && typeof window.P2PManager.initUI === "function") {
    window.P2PManager.initUI();
  }
  return game;
}

const pageType = document.body.dataset.page;
if (pageType === "home") initializeHomePage();
const selectedGame = pageType === "game" ? initializeGamePage() : undefined;

async function triggerPwaInstall() {
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (isStandalone) {
    showToast("O aplicativo já está instalado no seu dispositivo! 🎉");
    return;
  }

  const promptToUse = window.deferredInstallPrompt || installPrompt;
  if (promptToUse) {
    try {
      await promptToUse.prompt();
      const choice = await promptToUse.userChoice;
      if (choice && choice.outcome === "accepted") {
        installPrompt = undefined;
        window.deferredInstallPrompt = undefined;
        if (elements.install) elements.install.hidden = true;
      }
      return;
    } catch (e) {
      console.warn("Erro ao abrir prompt de instalação:", e);
    }
  }

  const isIOS = /iphone|ipad|ipod/.test(navigator.userAgent.toLowerCase());
  if (isIOS) {
    showToast("No iOS: toque no botão Compartilhar (ícone com seta) e selecione 'Adicionar à Tela de Início' 📲");
  } else {
    showToast("Abra o menu do Chrome (⋮) e toque em 'Instalar aplicativo' ou 'Adicionar à tela inicial'.");
  }
}

if (elements.install) {
  if (window.deferredInstallPrompt) elements.install.hidden = false;
  elements.install.addEventListener("click", triggerPwaInstall);
}
if (elements.fixedPwa) {
  elements.fixedPwa.addEventListener("click", triggerPwaInstall);
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  window.deferredInstallPrompt = event;
  installPrompt = event;
  if (elements.install) elements.install.hidden = false;
});

window.addEventListener("appinstalled", () => {
  installPrompt = undefined;
  window.deferredInstallPrompt = undefined;
  if (elements.install) elements.install.hidden = true;
});

let lastBackPressTime = 0;

function setupNativeBackButton() {
  const capacitor = window.Capacitor;
  const AppPlugin = capacitor?.Plugins?.App;
  if (!AppPlugin || typeof AppPlugin.addListener !== "function") return;

  AppPlugin.addListener("backButton", () => {
    // 1. Se houver algum diálogo modal aberto (<dialog open>), fecha-o primeiro
    const openDialog = document.querySelector("dialog[open]");
    if (openDialog) {
      openDialog.close();
      return;
    }

    // 2. Se estiver na tela de jogo, volta para a tela inicial
    const page = document.body.dataset.page;
    if (page === "game") {
      window.location.href = "./index.html";
      return;
    }

    // 3. Se estiver na tela inicial:
    // Pressionar voltar duas vezes em até 2 segundos fecha o app nativo
    const now = Date.now();
    if (now - lastBackPressTime < 2000) {
      AppPlugin.exitApp();
    } else {
      lastBackPressTime = now;
      showToast("Pressione voltar novamente para sair");
    }
  });
}

function getGameContainer() {
  return document.querySelector("#game-panel") || document.querySelector(".game-panel") || document.querySelector("#game-content") || document.documentElement;
}

function isGameFullscreenActive() {
  const current =
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement;
  return Boolean(current);
}

async function toggleGameFullscreen() {
  const target = getGameContainer();
  try {
    if (isGameFullscreenActive()) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        await document.webkitExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        await document.mozCancelFullScreen();
      } else if (document.msExitFullscreen) {
        await document.msExitFullscreen();
      }
    } else {
      if (target.requestFullscreen) {
        await target.requestFullscreen();
      } else if (target.webkitRequestFullscreen) {
        await target.webkitRequestFullscreen();
      } else if (target.mozRequestFullScreen) {
        await target.mozRequestFullScreen();
      } else if (target.msRequestFullscreen) {
        await target.msRequestFullscreen();
      }
    }
  } catch (err) {
    console.warn("Não foi possível alternar tela cheia da área do jogo:", err);
    showToast("Tela cheia indisponível neste navegador");
  }
}

function updateFullscreenButtonsState() {
  const active = isGameFullscreenActive();
  const gamePanel = document.querySelector("#game-panel");
  if (gamePanel) {
    gamePanel.classList.toggle("is-fullscreen-arena", active);
  }
  const gameContent = document.querySelector("#game-content");
  if (gameContent) {
    gameContent.classList.toggle("is-fullscreen-parent", active);
  }

  const buttons = document.querySelectorAll(".button-fullscreen, #fullscreen-game-btn");
  buttons.forEach((btn) => {
    btn.setAttribute("aria-pressed", active ? "true" : "false");
    btn.setAttribute("title", active ? "Sair da tela cheia" : "Tela cheia do jogo");
    btn.setAttribute("aria-label", active ? "Sair da tela cheia do jogo" : "Ativar tela cheia do jogo");

    const expandIcon = btn.querySelector(".icon-expand");
    const compressIcon = btn.querySelector(".icon-compress");
    const textSpan = btn.querySelector(".fullscreen-text");

    if (expandIcon) expandIcon.hidden = active;
    if (compressIcon) compressIcon.hidden = !active;
    if (textSpan) textSpan.textContent = active ? "Sair da tela cheia" : "Tela cheia";
  });
}

function setupFullscreen() {
  const isSupported = Boolean(
    document.fullscreenEnabled ||
    document.webkitFullscreenEnabled ||
    document.mozFullScreenEnabled ||
    document.msFullscreenEnabled ||
    document.documentElement.requestFullscreen ||
    document.documentElement.webkitRequestFullscreen
  );

  const buttons = document.querySelectorAll(".button-fullscreen, #fullscreen-game-btn");
  if (!isSupported) {
    buttons.forEach((btn) => (btn.hidden = true));
    return;
  }

  buttons.forEach((btn) => {
    btn.hidden = false;
    btn.addEventListener("click", () => {
      toggleGameFullscreen();
    });
  });

  const events = ["fullscreenchange", "webkitfullscreenchange", "mozfullscreenchange", "MSFullscreenChange"];
  events.forEach((evt) => {
    document.addEventListener(evt, updateFullscreenButtonsState);
  });

  updateFullscreenButtonsState();
}

/**
 * Limpa absolutamente todos os dados locais (localStorage, sessionStorage, caches, SW e IndexedDB) e recarrega da internet
 */
async function clearAllLocalDataAndReload() {
  try {
    showToast("Limpando cache e dados locais...");

    // 1. Limpar Web Storage
    localStorage.clear();
    sessionStorage.clear();

    // 2. Limpar Cache Storage (PWA / Service Worker Caches)
    if ("caches" in window) {
      try {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      } catch (err) {
        console.warn("Erro ao limpar caches:", err);
      }
    }

    // 3. Desregistrar Service Workers
    if ("serviceWorker" in navigator) {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((reg) => reg.unregister()));
      } catch (err) {
        console.warn("Erro ao desregistrar service workers:", err);
      }
    }

    // 4. Limpar bancos de dados IndexedDB
    if (window.indexedDB && typeof indexedDB.databases === "function") {
      try {
        const dbs = await indexedDB.databases();
        for (const db of dbs) {
          if (db.name) indexedDB.deleteDatabase(db.name);
        }
      } catch (err) {
        console.warn("Erro ao limpar indexedDB:", err);
      }
    }

    // 5. Forçar recarga limpa da rede ignorando cache
    const url = new URL(window.location.href);
    url.searchParams.set("reload_clean", Date.now());
    window.location.replace(url.toString());
  } catch (error) {
    console.error("Erro durante a limpeza total:", error);
    window.location.reload();
  }
}

/**
 * Configura o botão de reload e limpeza total visível apenas quando online
 */
function setupOnlineReloadButton() {
  const reloadBtn = document.querySelector("#online-reload-btn");
  const dialog = document.querySelector("#clean-reload-dialog");
  const cancelBtn = document.querySelector("#clean-reload-cancel-btn");
  const confirmBtn = document.querySelector("#clean-reload-confirm-btn");

  if (!reloadBtn) return;

  function updateOnlineState() {
    const isOnline = navigator.onLine !== false;
    reloadBtn.hidden = !isOnline;
  }

  window.addEventListener("online", updateOnlineState);
  window.addEventListener("offline", updateOnlineState);
  updateOnlineState();

  reloadBtn.addEventListener("click", () => {
    if (!navigator.onLine) {
      showToast("Conecte-se à internet para atualizar os dados");
      return;
    }
    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      clearAllLocalDataAndReload();
    }
  });

  if (cancelBtn && dialog) {
    cancelBtn.addEventListener("click", () => dialog.close());
  }

  if (confirmBtn && dialog) {
    confirmBtn.addEventListener("click", () => {
      dialog.close();
      clearAllLocalDataAndReload();
    });
  }
}

/**
 * Registra o Service Worker de forma não-bloqueante com rastreamento completo em log
 */
async function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") {
    Logger.info("SW", "Service Worker desabilitado (não suportado ou protocolo file://).");
    return;
  }
  try {
    Logger.info("SW", "Iniciando registro do Service Worker (./service-worker.js)...");
    const reg = await navigator.serviceWorker.register("./service-worker.js");
    Logger.info("SW", `Service Worker registrado com sucesso. Escopo: ${reg.scope}`);

    reg.addEventListener("updatefound", () => {
      const installingWorker = reg.installing;
      if (installingWorker) {
        Logger.info("SW", "Novo Service Worker encontrado em instalação...");
        installingWorker.addEventListener("statechange", () => {
          Logger.info("SW", `Estado da atualização do Service Worker: ${installingWorker.state}`);
        });
      }
    });

    if (navigator.serviceWorker.controller) {
      Logger.info("SW", "Página controlada ativamente pelo Service Worker.");
    } else {
      Logger.info("SW", "Service Worker instalado; aguardando primeiro controle.");
    }
  } catch (error) {
    Logger.warn("SW", "Falha não-bloqueante ao registrar o Service Worker:", error);
  }
}

/**
 * Atualiza ou cria a barra de progresso visual de 0 a 100% durante o carregamento dos jogos
 */
function setGameLoadingProgress(percent, statusText, hintText = "") {
  let loader = document.querySelector("#game-loader");
  if (!loader && (elements.gameContent || document.querySelector(".game-panel"))) {
    loader = document.createElement("div");
    loader.id = "game-loader";
    loader.className = "game-loader";
    loader.innerHTML = `
      <div class="game-loader-header">
        <span class="game-loader-status-text">Iniciando motor dos jogos...</span>
        <span class="game-loader-percentage">0%</span>
      </div>
      <div class="game-loader-track" role="progressbar" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100">
        <div class="game-loader-fill" style="width: 0%"></div>
      </div>
      <p class="game-loader-hint">Baixando arquivos necessários para jogar offline.</p>
    `;
    const messageEl = document.querySelector("#game-message");
    if (messageEl && messageEl.parentNode) {
      messageEl.parentNode.insertBefore(loader, messageEl.nextSibling);
    } else {
      const panel = document.querySelector("#game-panel") || elements.gameContent;
      if (panel) panel.prepend(loader);
    }
  }

  if (loader) {
    loader.hidden = false;
    loader.classList.remove("is-hidden", "is-error");
    const statusEl = loader.querySelector(".game-loader-status-text");
    const percentEl = loader.querySelector(".game-loader-percentage");
    const fillEl = loader.querySelector(".game-loader-fill");
    const trackEl = loader.querySelector(".game-loader-track");
    const hintEl = loader.querySelector(".game-loader-hint");

    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (statusEl && statusText) statusEl.textContent = statusText;
    if (percentEl) percentEl.textContent = `${clamped}%`;
    if (fillEl) fillEl.style.width = `${clamped}%`;
    if (trackEl) trackEl.setAttribute("aria-valuenow", String(clamped));
    if (hintEl && hintText) hintEl.textContent = hintText;

    if (clamped >= 100) {
      loader.classList.add("is-complete");
    }
  }

  if (statusText) {
    setStatus(statusText);
  }
}

/**
 * Marca erro visual no componente de carregamento
 */
function setGameLoadingError(errorMessage, hintMessage = "Verifique sua conexão com a internet.") {
  const loader = document.querySelector("#game-loader");
  if (loader) {
    loader.classList.add("is-error");
    const statusEl = loader.querySelector(".game-loader-status-text");
    const hintEl = loader.querySelector(".game-loader-hint");
    if (statusEl) statusEl.textContent = errorMessage;
    if (hintEl) hintEl.textContent = hintMessage;
  }
  setStatus(errorMessage, "error");
}

/**
 * Esconde suavemente a barra de progresso após a conclusão
 */
function hideGameLoadingProgress() {
  const loader = document.querySelector("#game-loader");
  if (loader) {
    loader.classList.add("is-hidden");
    window.setTimeout(() => {
      loader.hidden = true;
    }, 400);
  }
}

/**
 * Carrega a CDN do Pyodide, inicializa o runtime WASM e injeta os módulos Python dos jogos
 */
async function loadPyodideEngine() {
  Logger.info("Pyodide", `Iniciando carregamento do motor Python (Pyodide v${PYODIDE_VERSION})...`);
  setGameLoadingProgress(10, "Iniciando motor dos jogos...", "Verificando arquivos em cache local...");

  // 1. Injeta e aguarda o script pyodide.js da CDN
  if (typeof loadPyodide !== "function") {
    setGameLoadingProgress(25, "Baixando script Pyodide...", "Baixando pyodide.js da CDN via WebAssembly...");
    let script = document.querySelector(`script[src*="pyodide"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`;
      document.head.append(script);
      Logger.info("Pyodide", `Tag de script pyodide.js inserida no cabeçalho: ${script.src}`);
    }
    await new Promise((resolve, reject) => {
      if (typeof loadPyodide === "function") {
        resolve();
        return;
      }
      script.addEventListener("load", () => {
        Logger.info("Pyodide", "Script pyodide.js baixado e executado com sucesso.");
        resolve();
      }, { once: true });
      script.addEventListener("error", (err) => {
        const errorMsg = `Falha ao baixar pyodide.js da CDN (${script.src}). Verifique sua conexão.`;
        Logger.error("Pyodide", errorMsg, err);
        setGameLoadingError("Falha ao baixar motor dos jogos", "Conecte-se à internet para o download inicial.");
        reject(new Error(errorMsg));
      }, { once: true });
    });
  }

  // 2. Inicializa o ambiente WebAssembly do Pyodide
  setGameLoadingProgress(50, "Carregando...", "Inicializando ambiente de execução Pyodide...");
  Logger.info("Pyodide", "Chamando loadPyodide() para compilar e iniciar o runtime WASM...");
  pyodide = await loadPyodide({
    indexURL: `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
  });
  Logger.info("Pyodide", "Runtime WebAssembly do Pyodide inicializado com sucesso.");

  // 3. Baixa o código-fonte dos módulos Python locais
  setGameLoadingProgress(70, "Carregando módulos dos jogos...", `Baixando ${GAME_MODULES.length} arquivos Python de regras...`);
  Logger.info("Games", `Buscando ${GAME_MODULES.length} módulos Python dos jogos no servidor...`);
  const gameSources = await Promise.all(GAME_MODULES.map(async (moduleName) => {
    const url = `./src/games/${moduleName}`;
    Logger.debug("Games", `Requisitando módulo: ${url}`);
    const response = await fetch(url);
    if (!response.ok) {
      const errorMsg = `Não foi possível carregar o módulo ${moduleName} (Status: ${response.status} ${response.statusText}).`;
      Logger.error("Games", errorMsg);
      throw new Error(errorMsg);
    }
    const source = await response.text();
    Logger.debug("Games", `Módulo ${moduleName} recebido com sucesso (${source.length} caracteres).`);
    return [moduleName, source];
  }));

  // 4. Cria a pasta virtual e grava os arquivos Python no FS do Pyodide
  setGameLoadingProgress(88, "Instalando regras no motor...", "Criando sistema de arquivos virtual (/games)...");
  Logger.info("Pyodide", "Gravando módulos Python no sistema de arquivos virtual (/games)...");
  pyodide.FS.mkdirTree("/games");
  for (const [moduleName, source] of gameSources) {
    pyodide.FS.writeFile(`/games/${moduleName}`, source, { encoding: "utf8" });
  }

  // 5. Configura o sys.path e importa as funções da fábrica de jogos
  setGameLoadingProgress(95, "Conectando ponte Python e JS...", "Importando biblioteca de lógica de jogos...");
  Logger.info("Pyodide", "Importando create_game_json e apply_move_json em Python...");
  await pyodide.runPythonAsync(
    "import sys\nsys.path.insert(0, '/')\nfrom games import apply_move_json, create_game_json",
  );
  Logger.info("Pyodide", "Ponte Python/JS pronta para execução de partidas.");

  // 6. Concluído com 100%
  setGameLoadingProgress(100, "Motor pronto!", "Partida pronta para jogar.");
  await markPyodideAsCached();
  setTimeout(hideGameLoadingProgress, 350);
}

/**
 * Configura o menu flutuante expansível de instalação (PWA e APK)
 */
function setupInstallFabMenu() {
  const container = document.querySelector("#install-fab-container");
  const trigger = document.querySelector("#install-fab-trigger");
  const menu = document.querySelector("#install-fab-menu");
  if (!container || !trigger || !menu) return;

  function setExpanded(expand) {
    container.classList.toggle("is-expanded", expand);
    trigger.setAttribute("aria-expanded", String(expand));
    menu.hidden = !expand;
  }

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const isExpanded = container.classList.contains("is-expanded");
    setExpanded(!isExpanded);
  });

  document.addEventListener("click", (e) => {
    if (!container.contains(e.target) && container.classList.contains("is-expanded")) {
      setExpanded(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && container.classList.contains("is-expanded")) {
      setExpanded(false);
      trigger.focus();
    }
  });

  menu.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      setExpanded(false);
    });
  });
}

async function start() {
  Logger.info("App", `Iniciando aplicação Jogos de Papel na página [${pageType}]...`);
  setupOnlineReloadButton();
  setupFullscreen();
  setupNativeBackButton();
  setupInstallFabMenu();

  // Registra Service Worker de forma não-bloqueante
  registerServiceWorker();

  // Inicializa o módulo P2P / Wi-Fi
  if (window.P2PManager && typeof window.P2PManager.initUI === "function") {
    window.P2PManager.initUI();
  }

  // Listener para atualizar badges offline caso a conexão caia ou volte
  window.addEventListener("online", () => {
    updateAllOfflineBadges();
  });
  window.addEventListener("offline", () => {
    updateAllOfflineBadges();
  });

  try {
    if (pageType === "home") {
      Logger.info("App", "Catálogo inicial pronto para interação.");
      setStatus("Pronto");
      updateAllOfflineBadges();
      return;
    }
    if (pageType !== "game") {
      Logger.warn("App", `Tipo de página não reconhecido: ${pageType}`);
      setStatus("Tipo de página inválido", "error");
      return;
    }
    if (!selectedGame) {
      Logger.warn("App", "Nenhum jogo válido informado na URL.");
      return;
    }

    Logger.info("App", `Preparando arena para o jogo: ${selectedGame.kind}`);
    await loadPyodideEngine();

    if (selectedGame.kind === "hangman") {
      Logger.info("App", "Carregando dicionário de palavras para o Jogo da Forca...");
      await loadHangmanDatabase();
    }

    newGame(selectedGame.kind, selectedGameSize(selectedGame));
    setStatus("Pronto");
    Logger.info("App", `Partida de [${selectedGame.kind}] iniciada com sucesso.`);
  } catch (error) {
    Logger.error("App", "Erro crítico durante a inicialização dos jogos:", error);
    setGameLoadingError("Falha ao inicializar partida", "Conecte-se à internet uma vez para carregar o motor Python.");
    showToast("Conecte-se à internet uma vez para carregar o motor Python.");
  }
}

// Exposição global para interoperabilidade de módulos (ex: P2PManager)
try {
  Object.defineProperty(window, "playerNames", {
    get: () => playerNames,
    set: (val) => { playerNames = val; },
    configurable: true,
  });
  Object.defineProperty(window, "currentGame", {
    get: () => currentGame,
    set: (val) => { currentGame = val; },
    configurable: true,
  });
  window.playMove = playMove;
  window.newGame = newGame;
  window.startNewMatch = startNewMatch;
  window.confirmGameReset = confirmGameReset;
  window.renderGame = renderGame;
  window.savePlayerNames = savePlayerNames;
  window.normalizePlayerName = normalizePlayerName;
  window.savePlayMode = savePlayMode;
  window.launchGameInApp = launchGameInApp;
  window.returnToCatalogInApp = returnToCatalogInApp;
  window.updateHomeP2PState = updateHomeP2PState;
  window.getGameName = (k) => gameNames[k] || k;
  window.setPlayMode = function (mode) {
    savePlayMode(mode);
    if (pageType === "home") {
      updateHomeModeUI();
    }
    if (currentGame) {
      renderGame();
    }
  };
  window.showToast = showToast;
} catch (e) {
  Logger.warn("App", "Aviso ao registrar propriedades em window:", e);
}

const mobileMediaQuery = window.matchMedia("(max-width: 768px)");

function syncResponsiveLayout() {
  const isMobile = mobileMediaQuery.matches;
  const modeContainer = document.querySelector(".mode-selector-container");
  const fabMenu = document.querySelector("#install-fab-menu");
  const p2pSessionBanner = document.querySelector("#p2p-session-banner");
  const p2pBtn = modeContainer?.querySelector("#mode-p2p");
  const wifiBtn = modeContainer?.querySelector("#mode-wifi-btn");
  const cpuBtn = modeContainer?.querySelector("#mode-cpu");

  document.querySelectorAll(".game-actions-drawer").forEach((el) => {
    if (isMobile) {
      el.removeAttribute("open");
    } else {
      el.setAttribute("open", "");
    }
  });

  if (isMobile) {
    if (modeContainer && fabMenu && modeContainer.parentElement !== fabMenu) {
      fabMenu.prepend(modeContainer);
    }
    if (p2pBtn) p2pBtn.textContent = "👥 VS 1 tela";
    if (wifiBtn) wifiBtn.textContent = "📡 VS 2 telas (wi-fi)";
    if (cpuBtn) cpuBtn.textContent = "🤖 VS Computador";
  } else {
    if (modeContainer && p2pSessionBanner && modeContainer.parentElement === fabMenu) {
      p2pSessionBanner.before(modeContainer);
    }
    if (p2pBtn) p2pBtn.textContent = "👥 2 Jogadores (Local)";
    if (wifiBtn) wifiBtn.textContent = "📡 2 Jogadores (Wi-Fi / P2P)";
    if (cpuBtn) cpuBtn.textContent = "🤖 1 Jogador (vs Computador)";
  }
}

mobileMediaQuery.addEventListener("change", syncResponsiveLayout);
syncResponsiveLayout();

document.querySelectorAll(".game-actions-drawer .game-actions .button").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (mobileMediaQuery.matches) {
      btn.closest(".game-actions-drawer")?.removeAttribute("open");
    }
  });
});

const THEME_STORAGE_KEY = "retro-jogos-theme";

function applyTheme(theme) {
  const isLight = theme === "light";
  if (isLight) {
    document.documentElement.dataset.theme = "light";
  } else {
    delete document.documentElement.dataset.theme;
  }
  const themeBtn = document.querySelector("#theme-toggle-btn");
  if (themeBtn) {
    const icon = themeBtn.querySelector(".install-fab-option-icon");
    const label = themeBtn.querySelector("span:last-child");
    if (icon) icon.textContent = isLight ? "🌙" : "☀️";
    if (label) label.textContent = isLight ? "Escuro" : "Claro";
  }
}

const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "dark";
applyTheme(savedTheme);

document.querySelector("#theme-toggle-btn")?.addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  applyTheme(nextTheme);
});

start();
