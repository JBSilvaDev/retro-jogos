const PYODIDE_VERSION = "0.27.7";
const STORAGE_KEY = "joga-junto-scores";
const PLAYER_NAMES_KEY = "joga-junto-player-names";
const GAME_MODULES = ["__init__.py", "base.py", "tic_tac_toe.py", "dots_and_boxes.py", "hangman.py", "board_race.py"];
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
  raceRollOverlay: document.querySelector("#race-roll-overlay"),
  raceRollDie: document.querySelector("#race-roll-die"),
  raceRollCube: document.querySelector("#race-roll-cube"),
  raceRollCaption: document.querySelector("#race-roll-caption"),
  raceFloatingDie: document.querySelector("#race-floating-die"),
  raceFloatingDieFace: document.querySelector("#race-floating-die-face"),
  raceFloatingDieLabel: document.querySelector("#race-floating-die-label"),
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
  fixedPwa: document.querySelector("#fixed-pwa-button"),
  modeP2P: document.querySelector("#mode-p2p"),
  modeCpu: document.querySelector("#mode-cpu"),
  modeToggle: document.querySelector("#mode-toggle-button"),
};

const PLAY_MODE_KEY = "joga-junto-play-mode";
let playMode = loadPlayMode();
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

const HANGMAN_WORDS_WITH_HINTS = [
  { word: "ABACAXI", hint: "Fruta tropical com casca áspera e coroa de folhas." },
  { word: "ABELHA", hint: "Inseto voador produtor de mel e pólen." },
  { word: "AEROPORTO", hint: "Local estruturado para pouso e decolagem de aviões." },
  { word: "ALMOFADA", hint: "Objeto macio usado para apoio e conforto." },
  { word: "ANCORA", hint: "Objeto pesado de metal usado para fixar embarcações." },
  { word: "ANEL", hint: "Pequeno aro ornamental usado no dedo." },
  { word: "ARANHA", hint: "Animal invertebrado de oito patas que tece teias." },
  { word: "ARCOIRIS", hint: "Fenômeno óptico que exibe um arco colorido no céu." },
  { word: "ARVORE", hint: "Planta perene com tronco de madeira e folhas." },
  { word: "ASTRONAUTA", hint: "Profissional treinado para viajar e trabalhar no espaço." },
  { word: "AUTOMOVEL", hint: "Veículo motorizado de quatro rodas para transporte." },
  { word: "BALAO", hint: "Objeto inflável leve que flutua no ar." },
  { word: "BANANA", hint: "Fruta amarela e curva rica em potássio." },
  { word: "BARCO", hint: "Embarcação utilizada para navegar sobre as águas." },
  { word: "BATERIA", hint: "Dispositivo que armazena energia elétrica ou instrumento musical." },
  { word: "BICICLETA", hint: "Veículo de duas rodas movido pela força dos pedais." },
  { word: "BINOCULO", hint: "Instrumento óptico para aproximar a visão de objetos distantes." },
  { word: "BORBOLETA", hint: "Inseto de asas coloridas que passa por metamorfose." },
  { word: "BUSSOLA", hint: "Instrumento de navegação com agulha magnética que aponta para o norte." },
  { word: "CABELO", hint: "Fios que crescem no couro cabeludo humano." },
  { word: "CACHORRO", hint: "Animal domesticado conhecido como o melhor amigo do homem." },
  { word: "CADEIRA", hint: "Móvel com assento e encosto feito para sentar." },
  { word: "CAFE", hint: "Bebida quente e escura preparada a partir de grãos moídos." },
  { word: "CALCULADORA", hint: "Aparelho utilizado para efetuar cálculos matemáticos." },
  { word: "CAMELO", hint: "Animal com corcovas adaptado ao clima do deserto." },
  { word: "CAMISA", hint: "Peça de vestuário usada para cobrir o tronco do corpo." },
  { word: "CANETA", hint: "Instrumento utilizado para escrever ou desenhar com tinta." },
  { word: "CANGURU", hint: "Marsupial australiano que se locomove aos saltos." },
  { word: "CARACOL", hint: "Molusco com concha espiral nas costas que se move devagar." },
  { word: "CASTELO", hint: "Grande fortificação medieval com muralhas e torres." },
  { word: "CEBOLA", hint: "Vegetal em camadas usado como tempero que pode arder os olhos." },
  { word: "CELULAR", hint: "Dispositivo eletrônico portátil para comunicação e internet." },
  { word: "CEREJA", hint: "Pequena fruta avermelhada, redonda e com caroço." },
  { word: "CHOCOLATE", hint: "Alimento doce preparado à base de cacau." },
  { word: "CHUVA", hint: "Precipitação de gotas de água vindas das nuvens." },
  { word: "COELHO", hint: "Pequeno mamífero orelhudo que se alimenta de vegetais." },
  { word: "COMPUTADOR", hint: "Máquina eletrônica que processa dados e executa programas." },
  { word: "CORACAO", hint: "Órgão muscular responsável por bombear o sangue pelo corpo." },
  { word: "CORUJA", hint: "Ave de hábitos noturnos com grandes olhos e excelente visão." },
  { word: "DADO", hint: "Pequeno cubo com faces numeradas de 1 a 6." },
  { word: "DIAMANTE", hint: "Mineral brilhante, extremamente duro e de alto valor." },
  { word: "DINOSSAURO", hint: "Réptil pré-histórico que viveu há milhões de anos." },
  { word: "DRAGAO", hint: "Criatura mitológica alada frequentemente associada ao fogo." },
  { word: "ELEFANTE", hint: "Maior mamífero terrestre, caracterizado por sua longa tromba." },
  { word: "ESCADA", hint: "Estrutura com degraus usada para subir ou descer níveis." },
  { word: "ESCOVA", hint: "Objeto com cerdas usado para limpar dentes ou pentear cabelos." },
  { word: "ESPADA", hint: "Arma branca com lâmina comprida e pontiaguda." },
  { word: "ESPELHO", hint: "Superfície lisa e polida que reflete imagens." },
  { word: "ESQUELETO", hint: "Conjunto de ossos que dá sustentação e protege o corpo." },
  { word: "ESTRELA", hint: "Corpo celeste brilhante que emite luz própria no universo." },
  { word: "FACA", hint: "Utensílio cortante com lâmina afiada usado na cozinha." },
  { word: "FAROL", hint: "Torre iluminada na costa marítima para guiar embarcações." },
  { word: "FERRADURA", hint: "Peça de metal curva fixada nos cascos dos cavalos." },
  { word: "FLORESTA", hint: "Grande extensão de terra densamente coberta por árvores." },
  { word: "FOGUEIRA", hint: "Fogo controlado feito ao ar livre com pilhas de madeira." },
  { word: "FOGUETE", hint: "Veículo potente projetado para viajar fora da atmosfera terrestre." },
  { word: "FORMIGA", hint: "Pequeno inseto que vive em colônias subterrâneas organizadas." },
  { word: "FUTEBOL", hint: "Esporte coletivo jogado com uma bola entre duas equipes." },
  { word: "GAIVOTA", hint: "Ave costeira com asas compridas comum perto do mar." },
  { word: "GALAXIA", hint: "Vasto sistema composto por bilhões de estrelas, poeira e gás." },
  { word: "GATO", hint: "Pequeno animal felino domesticado conhecido por sua agilidade." },
  { word: "GAVETA", hint: "Compartimento deslizante em móveis para guardar pertences." },
  { word: "GELO", hint: "Água em estado sólido sob temperaturas baixas." },
  { word: "GIRAFA", hint: "Animal herbívoro conhecido pelo seu pescoço muito comprido." },
  { word: "GIRASSOL", hint: "Flor amarela que gira acompanhando a posição do sol." },
  { word: "GOLFINHO", hint: "Mamífero marinho inteligente conhecido por seus saltos na água." },
  { word: "GUITARRA", hint: "Instrumento musical de cordas tocado com palheta ou dedos." },
  { word: "HELICOPTERO", hint: "Aeronave com rotor de pás horizontais capaz de pairar no ar." },
  { word: "HIPOPOTAMO", hint: "Grande mamífero semi-aquático africano com boca ampla." },
  { word: "HOSPITAL", hint: "Local destinado ao atendimento e tratamento de pacientes e doentes." },
  { word: "ILHA", hint: "Porção de terra cercada de água por todos os lados." },
  { word: "JACARE", hint: "Réptil carnívoro de couro rígido que habita rios e lagos." },
  { word: "JANELA", hint: "Abertura na parede de uma construção para entrada de luz e ar." },
  { word: "JARDIM", hint: "Área externa cultivada com flores, grama e plantas ornamentais." },
  { word: "JORNAL", hint: "Publicação impressa ou digital com notícias e reportagens diárias." },
  { word: "LAMPADA", hint: "Dispositivo elétrico fabricado para produzir iluminação artificial." },
  { word: "LARANJA", hint: "Fruta cítrica de cor alaranjada muito consumida em sucos." },
  { word: "LEAO", hint: "Grande felino carnívoro conhecido como o rei da selva." },
  { word: "LIVRO", hint: "Volume de páginas encadernadas com conteúdo escrito ou ilustrado." },
  { word: "LOBO", hint: "Canídeo selvagem que vive e caça em alcateias." },
  { word: "MACACO", hint: "Primata ágil habitante de copas de árvores e matas." },
  { word: "MACARRAO", hint: "Massa alimentícia cozida em água, típica da culinária italiana." },
  { word: "MARTELO", hint: "Ferramenta manual usada para bater ou fixar pregos." },
  { word: "MELANCIA", hint: "Fruta grande e pesada com casca verde e interior vermelho e doce." },
  { word: "MOCHILA", hint: "Bolsa resistente com alças usada para carregar itens nas costas." },
  { word: "MOEDA", hint: "Pedaço circular de metal usado como meio de pagamento." },
  { word: "MONTANHA", hint: "Grande elevação natural do relevo que atinge grandes altitudes." },
  { word: "MORANGO", hint: "Pequena fruta vermelha com sabor levemente ácido e sementes externas." },
  { word: "NAVIO", hint: "Grande embarcação concebida para transporte aquático de longa distância." },
  { word: "OCEANO", hint: "Imensa massa de água salgada que cobre a maior parte da Terra." },
  { word: "OCULOS", hint: "Acessório com lentes apoiado no rosto para auxílio da visão." },
  { word: "ONIBUS", hint: "Veículo de grande porte destinado ao transporte de vários passageiros." },
  { word: "PAPAGAIO", hint: "Ave de plumagem colorida com capacidade de reproduzir sons e palavras." },
  { word: "PIANO", hint: "Instrumento musical de cordas percutidas acionadas por teclado." },
  { word: "PINGUIM", hint: "Ave marinha adaptada ao frio que nada com rapidez mas não voa." },
  { word: "PIRATA", hint: "Navegador fora-da-lei que saqueava outras embarcações no mar." },
  { word: "PLANETA", hint: "Corpo celeste de formato arredondado que orbita uma estrela." },
  { word: "PONTE", hint: "Estrutura elevada construída para transpor rios ou vales." },
  { word: "QUEIJO", hint: "Alimento derivado do leite prensado e fermentado." },
  { word: "RELOGIO", hint: "Aparelho mecânico ou digital utilizado para marcar as horas." },
  { word: "RIO", hint: "Corrente contínua de água doce que desemboca em outro corpo aquático." },
  { word: "ROBO", hint: "Dispositivo automático projetado para realizar tarefas mecânicas." },
  { word: "SABONETE", hint: "Produto de higiene pessoal usado para lavar as mãos e o corpo." },
  { word: "SAPATO", hint: "Calçado fechado usado para proteção e conforto dos pés." },
  { word: "SAPO", hint: "Anfíbio sem rabo com pernas traseiras fortes para saltar." },
  { word: "TAMBOR", hint: "Instrumento de percussão oco coberto por uma membrana tensa." },
  { word: "TELEFONE", hint: "Aparelho eletrônico usado para conversar por voz a longa distância." },
  { word: "TESOURA", hint: "Instrumento com duas lâminas articuladas usado para cortar." },
  { word: "TIGRE", hint: "Maior felino do mundo, reconhecido por suas listras pretas." },
  { word: "TINTA", hint: "Líquido pigmentado aplicado sobre superfícies para colorir ou proteger." },
  { word: "TOALHA", hint: "Pano absorvente utilizado para secar o corpo ou louças." },
  { word: "TREM", hint: "Comboio de veículos sobre trilhos puxado por uma locomotiva." },
  { word: "TROVAO", hint: "Estrondo sonoro que acompanha a descarga de um raio." },
  { word: "URSO", hint: "Mamífero de grande porte, pelos densos e garras fortes." },
  { word: "VAMPIRO", hint: "Ser lendário noturno que evita a luz solar e bebe sangue." },
  { word: "VASSOURA", hint: "Utensílio doméstico composto por haste e cerdas para varrer." },
  { word: "VENTO", hint: "Movimentação natural de ar provocada por diferenças de pressão." },
  { word: "VULCAO", hint: "Abertura geológica por onde lava e cinzas são expelidas do interior da Terra." },
  { word: "XADREZ", hint: "Jogo clássico de estratégia disputado com peças em tabuleiro bicolor." },
  { word: "XICARA", hint: "Pequeno recipiente com asa usado para servir café ou chá quente." },
  { word: "ZEBRA", hint: "Animal da família dos cavalos nativo da África com listras pretas e brancas." }
];

const LETTER_FREQ_PT = [
  "A", "E", "O", "S", "R", "I", "N", "D", "M", "U", "T", "C", "L", "P", "V", "G", "B", "F", "H", "Q", "Z", "J", "X", "K", "W", "Y"
];

function isComputerTurn() {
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
  for (const [a, b, c] of lines) {
    const marks = [board[a], board[b], board[c]];
    if (marks.filter((m) => m === "O").length === 2 && marks.includes(null)) {
      return { index: [a, b, c].find((idx) => board[idx] === null) };
    }
  }
  for (const [a, b, c] of lines) {
    const marks = [board[a], board[b], board[c]];
    if (marks.filter((m) => m === "X").length === 2 && marks.includes(null)) {
      return { index: [a, b, c].find((idx) => board[idx] === null) };
    }
  }
  if (board[4] === null) return { index: 4 };
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length > 0) return { index: corners[Math.floor(Math.random() * corners.length)] };
  const sides = [1, 3, 5, 7].filter((i) => board[i] === null);
  if (sides.length > 0) return { index: sides[Math.floor(Math.random() * sides.length)] };
  const free = board.map((m, i) => (m === null ? i : -1)).filter((i) => i !== -1);
  return { index: free[0] };
}

function getComputerDotsAndBoxesMove(game) {
  const { rows, columns, horizontal, vertical, owners } = game;
  function countBoxEdges(r, c) {
    if (owners[r][c] !== null) return 4;
    let count = 0;
    if (horizontal[r][c]) count++;
    if (horizontal[r + 1][c]) count++;
    if (vertical[r][c]) count++;
    if (vertical[r][c + 1]) count++;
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
    const box3Count = adj.filter(([br, bc]) => countBoxEdges(br, bc) === 3).length;
    const box2Count = adj.filter(([br, bc]) => countBoxEdges(br, bc) === 2).length;

    if (box3Count > 0) {
      captures.push(move);
    } else if (box2Count === 0) {
      safeMoves.push(move);
    } else {
      dangerousMoves.push(move);
    }
  }

  if (captures.length) return captures[Math.floor(Math.random() * captures.length)];
  if (safeMoves.length) return safeMoves[Math.floor(Math.random() * safeMoves.length)];
  return dangerousMoves[Math.floor(Math.random() * dangerousMoves.length)] || available[0];
}

function getComputerHangmanMove(game) {
  if (game.phase === "setting-word") {
    const selected = HANGMAN_WORDS_WITH_HINTS[Math.floor(Math.random() * HANGMAN_WORDS_WITH_HINTS.length)];
    currentHangmanHint = selected.hint;
    return { action: "set-word", word: selected.word };
  }
  if (game.phase === "passing-device") {
    return { action: "start-guessing" };
  }
  if (game.phase === "guessing") {
    const guessed = new Set(game.guessed_letters || []);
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
    };
  } catch (error) {
    console.error("Não foi possível carregar o placar salvo:", error);
    showToast("O placar salvo não pôde ser carregado; a partida começará com zero pontos.");
    return {
      "tic-tac-toe": { X: 0, O: 0 },
      "dots-and-boxes": { X: 0, O: 0 },
      hangman: { X: 0, O: 0 },
      "board-race": { X: 0, O: 0 },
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
  currentGame = JSON.parse(pyodide.globals.get("create_game_json")(kind, size, startingPlayer));
  currentGame.player_names = { ...playerNames };
  elements.newGameButton.disabled = false;
  elements.resetGameButton.disabled = false;
  elements.title.textContent = gameNames[kind];
  document.title = `${gameNames[kind]} | Jogos de Papel`;
  elements.gameEyebrow.textContent = playMode === "cpu" ? "1 JOGADOR · VS COMPUTADOR" : "DUELO LOCAL";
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
  if (game.kind === "board-race") {
    return Boolean(game.last_event) || Object.values(game.positions).some((position) => position > 1);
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

function confirmGameReset() {
  if (!currentGame) return;
  if (elements.resetDialog.open) elements.resetDialog.close();
  const kind = currentGame.kind;
  const size = currentGame.columns || 3;
  scores[kind] = { X: 0, O: 0 };
  const scoresSaved = saveScores();
  sizeSelectionLocked.delete(kind);
  const startingPlayer = (kind === "hangman" && playMode === "cpu") ? "O" : "X";
  newGame(kind, size, startingPlayer);
  if (scoresSaved) showToast("Jogo e placar zerados.");
}

function startNewMatch() {
  if (!currentGame) return;
  let startingPlayer = currentGame.starting_player === "X" ? "O" : "X";
  if (currentGame.kind === "hangman" && playMode === "cpu") {
    startingPlayer = "O";
  }
  sizeSelectionLocked.add(currentGame.kind);
  newGame(currentGame.kind, currentGame.columns || 3, startingPlayer);
  const message = currentGame.kind === "hangman"
    ? (playMode === "cpu" ? "Nova palavra sorteada pelo computador! Placar mantido." : `${getPlayerName(startingPlayer)} escolhe a palavra na nova partida. Placar mantido.`)
    : `${getPlayerName(startingPlayer)} começa a nova partida. Placar mantido.`;
  showToast(message);
}

function playMove(move, { deferRaceAnimation = false } = {}) {
  try {
    const previousGame = currentGame;
    const previousWinner = currentGame.winner;
    currentGame = JSON.parse(
      pyodide.globals.get("apply_move_json")(
        JSON.stringify(currentGame),
        JSON.stringify(move),
      ),
    );
    if (gameHasMoves(currentGame)) sizeSelectionLocked.add(currentGame.kind);
    recordWinner(previousWinner, currentGame.winner);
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
  const isTicTacToe = currentGame.kind === "tic-tac-toe";
  const isDotsAndBoxes = currentGame.kind === "dots-and-boxes";
  const isHangman = currentGame.kind === "hangman";
  const isBoardRace = currentGame.kind === "board-race";
  renderGameOptions();
  elements.board.replaceChildren();
  elements.board.className = `board ${isTicTacToe ? "board-tic" : isDotsAndBoxes ? "board-dots" : isHangman ? "board-hangman" : "board-race"}`;
  elements.board.setAttribute("aria-label", gameNames[currentGame.kind]);
  elements.boardScroll.classList.toggle("board-scroll-hangman", currentGame.kind === "hangman");
  elements.boardScroll.classList.toggle("board-scroll-race", isBoardRace);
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
  else renderBoardRace();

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
  const isCpu = playMode === "cpu";
  const defaultTurnHint = isCpu ? "Você está jogando contra o computador." : "Passe o dispositivo para o próximo jogador.";
  document.querySelector(".turn-hint").textContent = currentGame.kind === "hangman"
    ? isCpu ? "Adivinhe a palavra secreta sorteada pelo computador." : "Passe o dispositivo na troca de papéis; a palavra fica escondida durante os palpites."
    : isBoardRace
      ? "Se passar da casa 50, você vence ao chegar nela. Os efeitos só ativam na casa em que o dado parar."
    : currentGame.kind === "dots-and-boxes" && currentGame.columns >= 7
      ? `${defaultTurnHint} Deslize o tabuleiro para ver tudo.`
      : defaultTurnHint;

  if (elements.modeToggle) {
    elements.modeToggle.textContent = isCpu ? "🤖 vs Computador" : "👥 2 Jogadores";
    elements.modeToggle.classList.toggle("is-cpu-active", isCpu);
    elements.modeToggle.setAttribute("title", `Alternar modo (atual: ${isCpu ? "Computador" : "2 Jogadores"})`);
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
  const isCpuBlocked = isComputerTurn();
  currentGame.board.forEach((mark, index) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = `tic-cell${mark ? ` mark-${mark.toLowerCase()}` : ""}${winningCells.has(index) ? " winning-cell" : ""}`;
    cell.textContent = mark || "";
    cell.disabled = Boolean(mark || currentGame.winner || currentGame.draw || isCpuBlocked);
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
  button.disabled = Boolean(used || currentGame.winner || isComputerTurn());
  button.setAttribute("aria-label", label);
  button.addEventListener("click", () => playMove(move));
  return button;
}

function getGameMessage() {
  const { current_player: player, winner, draw, kind, owners } = currentGame;
  const isCpu = playMode === "cpu";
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

function initializeHomePage() {
  elements.playerXName.value = playerNames.X;
  elements.playerOName.value = playerNames.O;
  updateHomeModeUI();
  renderGameCards();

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
  elements.resetGameButton.addEventListener("click", resetGame);
  elements.newGameButton.addEventListener("click", startNewMatch);
  elements.cancelResetButton.addEventListener("click", () => elements.resetDialog.close());
  elements.confirmResetButton.addEventListener("click", confirmGameReset);

  if (elements.modeToggle) {
    elements.modeToggle.addEventListener("click", () => {
      const nextMode = playMode === "cpu" ? "pvp" : "cpu";
      savePlayMode(nextMode);
      window.clearTimeout(computerMoveTimer);
      showToast(nextMode === "cpu" ? "Modo: Contra o Computador 🤖" : "Modo: 2 Jogadores 👥");
      const startingPlayer = (currentGame.kind === "hangman" && nextMode === "cpu") ? "O" : "X";
      newGame(currentGame.kind, currentGame.columns || 3, startingPlayer);
    });
  }

  if (game.kind === "board-race") {
    elements.raceFloatingDie.addEventListener("click", startRaceRoll);
    initializeRaceBoardNavigation();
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

async function start() {
  setupNativeBackButton();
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
