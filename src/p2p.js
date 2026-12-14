/**
 * Módulo de Multiplayer P2P (Wi-Fi / WebRTC DataChannel) para Jogos de Papel
 * Permite dois dispositivos na mesma rede Wi-Fi / Local jogarem juntos sem servidor.
 */

const P2PManager = (function () {
  let peerConnection = null;
  let dataChannel = null;
  let role = null; // 'host' (X) ou 'guest' (O)
  let status = "disconnected"; // 'disconnected' | 'creating' | 'joining' | 'connected'
  let pendingOfferCode = "";
  let pendingAnswerCode = "";
  let cameraStream = null;
  let cameraScanInterval = null;

  function p2pLog(level, ...args) {
    if (typeof Logger !== "undefined" && typeof Logger[level] === "function") {
      Logger[level]("P2P", ...args);
    } else {
      const fn = console[level] || console.log;
      fn("[P2P]", ...args);
    }
  }

  const RTC_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
    ],
  };

  /**
   * Compacta dados essenciais do SDP para gerar payloads ultracurtos para o QR Code
   */
  function compressSdpData(sdp, type, extra = {}) {
    const ufragMatch = sdp.match(/a=ice-ufrag:([^\r\n]+)/);
    const pwdMatch = sdp.match(/a=ice-pwd:([^\r\n]+)/);
    const fpMatch = sdp.match(/a=fingerprint:([^\r\n]+)/);
    const setupMatch = sdp.match(/a=setup:([^\r\n]+)/);
    const candidates = [];
    const candRegex = /a=candidate:([^\r\n]+)/g;
    let m;
    while ((m = candRegex.exec(sdp)) !== null) {
      candidates.push(m[1]);
    }
    return {
      t: type,
      u: ufragMatch ? ufragMatch[1] : "",
      p: pwdMatch ? pwdMatch[1] : "",
      f: fpMatch ? fpMatch[1] : "",
      s: setupMatch ? setupMatch[1] : (type === "offer" ? "actpass" : "active"),
      c: candidates,
      ...extra,
    };
  }

  /**
   * Reconstrói o SDP completo a partir do payload compacto ou retorna o SDP original
   */
  function reconstructSdp(data) {
    if (data.sdp) return data.sdp;
    const lines = [
      "v=0",
      "o=- 5500000000000000000 2 IN IP4 127.0.0.1",
      "s=-",
      "t=0 0",
      "a=group:BUNDLE 0",
      "a=extmap-allow-mixed",
      "a=msid-semantic: WMS",
      "m=application 9 UDP/DTLS/SCTP webrtc-datachannel",
      "c=IN IP4 0.0.0.0",
      `a=ice-ufrag:${data.u || ""}`,
      `a=ice-pwd:${data.p || ""}`,
      "a=ice-options:trickle",
      `a=fingerprint:${data.f || ""}`,
      `a=setup:${data.s || (data.t === "offer" ? "actpass" : "active")}`,
      "a=mid:0",
      "a=sctp-port:5000",
      "a=max-message-size:262144",
    ];
    if (Array.isArray(data.c)) {
      for (const cand of data.c) {
        lines.push(`a=candidate:${cand}`);
      }
    }
    return lines.join("\r\n") + "\r\n";
  }

  /**
   * Converte string UTF-8 para Base64 de forma segura
   */
  function utf8ToBase64(str) {
    if (typeof TextEncoder !== "undefined") {
      const bytes = new TextEncoder().encode(str);
      let binary = "";
      const len = bytes.byteLength;
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      return btoa(binary);
    }
    return btoa(unescape(encodeURIComponent(str)));
  }

  /**
   * Converte Base64 para string UTF-8 com suporte a múltiplos fallbacks
   */
  function base64ToUtf8(b64) {
    let clean = String(b64 || "").replace(/\s+/g, "").replace(/ /g, "+");
    while (clean.length % 4 !== 0) {
      clean += "=";
    }
    const binary = atob(clean);
    if (typeof TextDecoder !== "undefined") {
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder("utf-8").decode(bytes);
    }
    return decodeURIComponent(escape(binary));
  }

  /**
   * Converte objeto para código de conexão Base64 compacto
   */
  function encodeSignalingData(prefix, data) {
    try {
      const jsonStr = JSON.stringify(data);
      const b64 = utf8ToBase64(jsonStr);
      return `${prefix}:${b64}`;
    } catch (err) {
      p2pLog("error", "Erro ao codificar sinal P2P:", err);
      return "";
    }
  }

  /**
   * Decodifica código de conexão Base64 para objeto
   */
  function decodeSignalingData(expectedPrefix, codeString) {
    try {
      const trimmed = String(codeString || "").trim();
      if (!trimmed) throw new Error("Código vazio fornecido.");

      let clean = trimmed.replace(/^["']|["']$/g, "").trim();

      // Extrai a parte Base64 após o último ':'
      let b64 = clean;
      if (clean.includes(":")) {
        const parts = clean.split(":");
        b64 = parts[parts.length - 1];
      }

      let jsonStr = "";
      try {
        jsonStr = base64ToUtf8(b64);
      } catch (e1) {
        try {
          jsonStr = decodeURIComponent(escape(atob(b64.replace(/\s+/g, "").replace(/ /g, "+"))));
        } catch (e2) {
          jsonStr = atob(b64.replace(/\s+/g, "").replace(/ /g, "+"));
        }
      }

      return JSON.parse(jsonStr);
    } catch (err) {
      p2pLog("error", "Erro ao decodificar sinal P2P:", err);
      throw err;
    }
  }

  /**
   * Aguarda a coleta de todos os candidatos ICE (ou timeout de 2s)
   */
  function waitForIceGathering(pc) {
    return new Promise((resolve) => {
      if (pc.iceGatheringState === "complete") {
        resolve();
        return;
      }
      function checkState() {
        if (pc.iceGatheringState === "complete") {
          pc.removeEventListener("icegatheringstatechange", checkState);
          resolve();
        }
      }
      pc.addEventListener("icegatheringstatechange", checkState);
      // Timeout de segurança para redes locais onde o gathering é quase instantâneo
      setTimeout(() => {
        pc.removeEventListener("icegatheringstatechange", checkState);
        resolve();
      }, 2200);
    });
  }

  /**
   * Configura listeners no DataChannel
   */
  function setupDataChannel(channel) {
    dataChannel = channel;
    dataChannel.onopen = () => {
      status = "connected";
      Logger.info("P2P", "Canal de dados WebRTC aberto com sucesso!");
      updateConnectionStatusUI();
      onConnected();
    };

    dataChannel.onclose = () => {
      p2pLog("warn", "Canal de dados WebRTC foi desconectado.");
      cleanup();
      updateConnectionStatusUI();
      if (typeof window.updateHomeP2PState === "function") {
        window.updateHomeP2PState();
      }
      if (typeof window.showToast === "function") {
        window.showToast("Conexão Wi-Fi/P2P encerrada.");
      }
    };

    dataChannel.onerror = (err) => {
      p2pLog("error", "Erro no canal de dados WebRTC:", err);
    };

    dataChannel.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        handleIncomingMessage(msg);
      } catch (err) {
        p2pLog("error", "Falha ao processar mensagem recebida:", err);
      }
    };
  }

  /**
   * Trata mensagens recebidas pelo DataChannel
   */
  function handleIncomingMessage(msg) {
    p2pLog("debug", "Mensagem recebida do oponente:", msg.type);
    if (msg.type === "HANDSHAKE") {
      if (typeof window.setPlayMode === "function") {
        window.setPlayMode("pvp");
      } else if (typeof window.savePlayMode === "function") {
        window.savePlayMode("pvp");
      }
      if (msg.playerName) {
        const opponentMark = role === "host" ? "O" : "X";
        if (window.playerNames) {
          window.playerNames[opponentMark] = msg.playerName;
        }
        const oppInput = document.querySelector(opponentMark === "X" ? "#player-x-name" : "#player-o-name");
        if (oppInput) oppInput.value = msg.playerName;
        if (typeof window.savePlayerNames === "function") window.savePlayerNames();
        if (window.currentGame) {
          window.currentGame.player_names = { ...window.playerNames };
          if (typeof window.renderGame === "function") window.renderGame();
        }
      }
      if (msg.gameKind && role === "guest" && window.currentGame?.kind !== msg.gameKind) {
        if (typeof window.newGame === "function") {
          window.newGame(msg.gameKind, msg.size || 3, "X");
        }
      }
    } else if (msg.type === "PLAYER_NAME") {
      p2pLog("info", `Nome do oponente (${msg.mark || (role === "host" ? "O" : "X")}) recebido via P2P:`, msg.playerName);
      const opponentMark = role === "host" ? "O" : "X";
      if (window.playerNames && msg.playerName) {
        window.playerNames[opponentMark] = msg.playerName;
      }
      const oppInput = document.querySelector(opponentMark === "X" ? "#player-x-name" : "#player-o-name");
      if (oppInput) oppInput.value = msg.playerName;
      if (typeof window.savePlayerNames === "function") window.savePlayerNames();
      if (window.currentGame) {
        window.currentGame.player_names = { ...window.playerNames };
        if (typeof window.renderGame === "function") window.renderGame();
      }
      if (typeof window.showToast === "function" && msg.playerName) {
        window.showToast(`Oponente conectado: "${msg.playerName}"! ⚔️`);
      }
    } else if (msg.type === "SELECT_GAME") {
      p2pLog("info", `[Guest] O Anfitrião selecionou o jogo: ${msg.gameKind}`);
      if (typeof window.launchGameInApp === "function") {
        window.launchGameInApp(msg.gameKind, msg.size || 3);
      }
      if (typeof window.showToast === "function") {
        const gameTitle = typeof window.getGameName === "function" ? window.getGameName(msg.gameKind) : msg.gameKind;
        window.showToast(`O Anfitrião iniciou ${gameTitle}! 🎮`);
      }
    } else if (msg.type === "RETURN_TO_CATALOG") {
      p2pLog("info", "[Guest] O Anfitrião retornou ao catálogo de jogos.");
      if (typeof window.returnToCatalogInApp === "function") {
        window.returnToCatalogInApp();
      }
      if (typeof window.showToast === "function") {
        window.showToast("O Anfitrião voltou ao catálogo. Aguarde a próxima partida.");
      }
    } else if (msg.type === "MOVE") {
      if (typeof window.playMove === "function") {
        window.playMove(msg.move, { fromRemoteP2P: true });
      }
    } else if (msg.type === "NEW_MATCH") {
      if (typeof window.startNewMatch === "function") {
        window.startNewMatch({ fromRemoteP2P: true });
      }
    } else if (msg.type === "RESET_GAME") {
      if (typeof window.confirmGameReset === "function") {
        window.confirmGameReset({ fromRemoteP2P: true });
      }
    }
  }

  function onConnected() {
    closeModal();
    if (typeof window.setPlayMode === "function") {
      window.setPlayMode("pvp");
    } else if (typeof window.savePlayMode === "function") {
      window.savePlayMode("pvp");
    }
    const myName = role === "host" ? window.playerNames?.X || "Jogador X" : window.playerNames?.O || "Jogador O";
    sendMessage({
      type: "HANDSHAKE",
      playerName: myName,
      gameKind: window.currentGame?.kind,
      size: window.currentGame?.columns,
    });
    if (typeof window.showToast === "function") {
      window.showToast(role === "host" ? "🎉 Conectado! Você é o Jogador X (Inicia a partida)." : "🎉 Conectado! Você é o Jogador O.");
    }
    if (typeof window.updateHomeP2PState === "function") {
      window.updateHomeP2PState();
    }
    if (window.currentGame && typeof window.renderGame === "function") {
      window.renderGame();
    }
    promptPlayerNameOnConnection();
  }

  /**
   * Solicita o nome de usuário do jogador em sua respectiva tela logo após a conexão P2P
   */
  function promptPlayerNameOnConnection() {
    let nameDialog = document.querySelector("#p2p-name-dialog");
    if (!nameDialog) {
      nameDialog = document.createElement("dialog");
      nameDialog.id = "p2p-name-dialog";
      nameDialog.className = "p2p-name-dialog app-dialog";
      nameDialog.setAttribute("aria-labelledby", "p2p-name-dialog-title");
      nameDialog.innerHTML = `
        <div class="dialog-content p2p-name-dialog-content">
          <div class="p2p-name-dialog-header">
            <span class="p2p-name-dialog-badge" aria-hidden="true">🎮</span>
            <div>
              <p class="eyebrow">CONEXÃO WI-FI ESTABELECIDA</p>
              <h3 id="p2p-name-dialog-title">Quem é você no duelo?</h3>
            </div>
          </div>
          <p id="p2p-name-dialog-desc" class="dialog-desc">
            Digite seu nome de jogador para esta partida. Seu oponente verá seu nome em tempo real no placar.
          </p>
          <form id="p2p-name-form" class="p2p-name-form">
            <div class="p2p-name-input-group">
              <label id="p2p-name-input-label" for="p2p-player-name-input">Seu nome de jogador</label>
              <div class="p2p-name-input-wrapper">
                <span id="p2p-name-mark-tag" class="p2p-name-mark-tag" aria-hidden="true">X</span>
                <input
                  id="p2p-player-name-input"
                  type="text"
                  maxlength="20"
                  autocomplete="nickname"
                  placeholder="Seu nome ou apelido..."
                  required
                >
              </div>
            </div>
            <div class="dialog-actions p2p-name-dialog-actions">
              <button id="p2p-name-confirm-btn" class="button button-primary" type="submit">
                Confirmar Nome e Jogar 🚀
              </button>
            </div>
          </form>
        </div>
      `;
      document.body.appendChild(nameDialog);
    }

    const myMark = role === "host" ? "X" : "O";
    const roleLabel = role === "host" ? "Criador da Sala" : "Convidado";
    const defaultFallback = `Jogador ${myMark}`;
    const currentStoredName = (window.playerNames && window.playerNames[myMark])
      ? window.playerNames[myMark]
      : defaultFallback;

    const descEl = nameDialog.querySelector("#p2p-name-dialog-desc");
    if (descEl) {
      descEl.innerHTML = `Você está conectado como <strong>Jogador ${myMark} (${roleLabel})</strong>. Digite como deseja ser chamado no placar:`;
    }

    const markTag = nameDialog.querySelector("#p2p-name-mark-tag");
    if (markTag) {
      markTag.textContent = myMark;
      markTag.className = `p2p-name-mark-tag mark-${myMark.toLowerCase()}`;
    }

    const nameInput = nameDialog.querySelector("#p2p-player-name-input");
    if (nameInput) {
      nameInput.value = currentStoredName;
    }

    const nameForm = nameDialog.querySelector("#p2p-name-form");
    if (nameForm) {
      nameForm.onsubmit = (e) => {
        e.preventDefault();
        const rawValue = nameInput ? nameInput.value : "";
        const cleanName = typeof window.normalizePlayerName === "function"
          ? window.normalizePlayerName(rawValue, defaultFallback)
          : (String(rawValue || "").trim().slice(0, 20) || defaultFallback);

        if (window.playerNames) {
          window.playerNames[myMark] = cleanName;
        }
        if (typeof window.savePlayerNames === "function") {
          window.savePlayerNames();
        }

        const myHomeInput = document.querySelector(myMark === "X" ? "#player-x-name" : "#player-o-name");
        if (myHomeInput) {
          myHomeInput.value = cleanName;
        }

        if (window.currentGame) {
          window.currentGame.player_names = { ...window.playerNames };
          if (typeof window.renderGame === "function") {
            window.renderGame();
          }
        }

        sendMessage({
          type: "PLAYER_NAME",
          playerName: cleanName,
          senderRole: role,
          mark: myMark,
        });

        if (typeof nameDialog.close === "function") {
          nameDialog.close();
        }

        if (typeof window.showToast === "function") {
          window.showToast(`Nome confirmado: "${cleanName}"! 🎮`);
        }
      };
    }

    try {
      if (typeof nameDialog.showModal === "function") {
        nameDialog.showModal();
      } else {
        nameDialog.setAttribute("open", "");
      }
      setTimeout(() => {
        if (nameInput) {
          nameInput.focus();
          nameInput.select();
        }
      }, 120);
    } catch (err) {
      p2pLog("warn", "Não foi possível exibir o diálogo de nome:", err);
    }
  }

  /**
   * Envia uma mensagem via DataChannel se estiver conectado
   */
  function sendMessage(payload) {
    if (dataChannel && dataChannel.readyState === "open") {
      try {
        dataChannel.send(JSON.stringify(payload));
      } catch (err) {
        p2pLog("error", "Erro ao enviar mensagem via DataChannel:", err);
      }
    }
  }

  /**
   * Host: Cria uma sala de jogo e gera o código de Oferta (SDP + ICE)
   */
  async function createRoom() {
    cleanup();
    role = "host";
    status = "creating";
    updateConnectionStatusUI();

    try {
      peerConnection = new RTCPeerConnection(RTC_CONFIG);
      const channel = peerConnection.createDataChannel("joga-junto-p2p");
      setupDataChannel(channel);

      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);

      await waitForIceGathering(peerConnection);

      const offerData = compressSdpData(
        peerConnection.localDescription.sdp,
        peerConnection.localDescription.type,
        {
          playerName: window.playerNames?.X || "Jogador X",
          gameKind: window.currentGame?.kind || "tic-tac-toe",
        }
      );

      pendingOfferCode = encodeSignalingData("JJ1:OFFER", offerData);
      try {
        localStorage.setItem("joga-junto-p2p-latest-offer", pendingOfferCode);
      } catch (e) {}

      // Requisito 1 & 2: O código NÃO é exibido na UI, mas vai para os logs do console
      p2pLog("info", "[Host] Código da Sala gerado com sucesso:", pendingOfferCode);
      console.log("%c[P2P Host Code] %s", "color: #38bdf8; font-weight: bold;", pendingOfferCode);

      showStepUI("host-offer-ready");
      renderQRCode(pendingOfferCode, "#p2p-qrcode-canvas");
    } catch (err) {
      p2pLog("error", "Falha ao criar sala P2P:", err);
      if (typeof window.showToast === "function") {
        window.showToast("Falha ao gerar sala Wi-Fi. Tente novamente.");
      }
      showStepUI("initial");
    }
  }

  /**
   * Host: Aplica o código de Resposta recebido do Convidado
   */
  async function applyGuestAnswer(answerCode) {
    try {
      const trimmedCode = String(answerCode || "").trim();
      if (!trimmedCode) return;

      const answerData = decodeSignalingData("JJ1:ANSWER", trimmedCode);
      p2pLog("info", "[Host] Aplicando Resposta do Convidado...", { signalingState: peerConnection?.signalingState });
      console.log("%c[P2P Guest Answer Received] %s", "color: #4ade80; font-weight: bold;", trimmedCode);

      if (!peerConnection) {
        throw new Error("Conexão do Anfitrião não inicializada.");
      }

      await peerConnection.setRemoteDescription(new RTCSessionDescription({
        type: answerData.t || answerData.type || "answer",
        sdp: reconstructSdp(answerData),
      }));

      showStepUI("connecting");
      if (typeof window.showToast === "function") {
        window.showToast("Resposta do Convidado validada! Conectando... 🚀");
      }
    } catch (err) {
      p2pLog("error", "Código de resposta inválido ou expirado:", err);
      if (typeof window.showToast === "function") {
        window.showToast("Código de resposta inválido. Verifique e tente novamente.");
      }
    }
  }

  /**
   * Guest: Processa o código de Oferta do Host e gera o código de Resposta
   */
  async function joinRoomWithOffer(offerCode) {
    cleanup();
    role = "guest";
    status = "joining";
    updateConnectionStatusUI();

    try {
      const offerData = decodeSignalingData("JJ1:OFFER", offerCode);
      p2pLog("info", "[Guest] Oferta do Host decodificada com sucesso!");
      console.log("%c[P2P Host Offer Received] %s", "color: #38bdf8; font-weight: bold;", offerCode);

      peerConnection = new RTCPeerConnection(RTC_CONFIG);
      peerConnection.ondatachannel = (event) => {
        setupDataChannel(event.channel);
      };

      await peerConnection.setRemoteDescription(new RTCSessionDescription({
        type: offerData.t || offerData.type || "offer",
        sdp: reconstructSdp(offerData),
      }));

      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      await waitForIceGathering(peerConnection);

      const answerData = compressSdpData(
        peerConnection.localDescription.sdp,
        peerConnection.localDescription.type,
        {
          playerName: window.playerNames?.O || "Jogador O",
        }
      );

      pendingAnswerCode = encodeSignalingData("JJ1:ANSWER", answerData);
      try {
        localStorage.setItem("joga-junto-p2p-latest-answer", pendingAnswerCode);
      } catch (e) {}

      // Requisito 1 & 2: O código NÃO é visível na tela, mas é logado e tem botão de copiar
      p2pLog("info", "[Guest] Código de Resposta gerado com sucesso:", pendingAnswerCode);
      console.log("%c[P2P Guest Code] %s", "color: #4ade80; font-weight: bold;", pendingAnswerCode);

      showStepUI("guest-answer-ready");
      renderQRCode(pendingAnswerCode, "#p2p-qrcode-canvas-guest");
    } catch (err) {
      p2pLog("error", "Erro ao entrar na sala com o código informado:", err);
      if (typeof window.showToast === "function") {
        window.showToast("Código de sala inválido. Verifique o QR Code ou texto colado.");
      }
      showStepUI("guest-input");
    }
  }

  /**
   * Renderiza o QR Code nos Canvas da interface P2P
   */
  function renderQRCode(text, targetSelector) {
    if (!text || !window.QRCode) return;
    const canvases = targetSelector
      ? document.querySelectorAll(targetSelector)
      : document.querySelectorAll("#p2p-qrcode-canvas, #p2p-qrcode-canvas-guest");

    if (!canvases || canvases.length === 0) return;

    canvases.forEach((canvas) => {
      try {
        window.QRCode.renderToCanvas(
          {
            text: text,
            width: 260,
            height: 260,
            colorDark: "#000000",
            colorLight: "#ffffff",
            margin: 4,
            correctLevel: window.QRCode.QRErrorCorrectLevel.L,
          },
          canvas
        );
      } catch (err) {
        p2pLog("error", "Falha ao desenhar QR Code no canvas:", err);
      }
    });
  }

  /**
   * Helper ultra-robusto para copiar texto para a área de transferência
   */
  async function copyTextToClipboard(text) {
    if (!text) return false;
    let succeeded = false;

    // 1. Tenta API moderna navigator.clipboard (funciona em HTTPS e localhost)
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        succeeded = true;
      } catch (e) {
        p2pLog("debug", "navigator.clipboard.writeText falhou, tentando fallback...", e);
      }
    }

    // 2. Fallback via textarea inserida DENTRO do modal ativo (evita bloqueio inert de showModal no dialog)
    if (!succeeded) {
      try {
        const targetContainer =
          document.querySelector("#p2p-modal-dialog[open]") ||
          document.querySelector("dialog[open]") ||
          document.body;
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.top = "0";
        textarea.style.left = "0";
        textarea.style.width = "2em";
        textarea.style.height = "2em";
        textarea.style.padding = "0";
        textarea.style.border = "none";
        textarea.style.outline = "none";
        textarea.style.boxShadow = "none";
        textarea.style.background = "transparent";
        textarea.style.opacity = "0.01";
        textarea.style.zIndex = "-1";

        targetContainer.appendChild(textarea);
        textarea.focus({ preventScroll: true });
        textarea.select();
        textarea.setSelectionRange(0, text.length);

        succeeded = document.execCommand("copy");
        targetContainer.removeChild(textarea);
      } catch (err) {
        p2pLog("warn", "Fallback execCommand copy falhou:", err);
      }
    }

    return succeeded;
  }

  function triggerButtonFeedback(btn, feedbackText) {
    if (!btn) return;
    const originalText = btn.innerHTML;
    btn.innerHTML = `<span aria-hidden="true">✓</span> ${feedbackText}`;
    btn.classList.add("is-active-feedback");
    setTimeout(() => {
      btn.innerHTML = originalText;
      btn.classList.remove("is-active-feedback");
    }, 2000);
  }

  /**
   * Helper para colar texto da área de transferência diretamente no input
   */
  async function pasteIntoInput(inputElement, triggerBtn) {
    if (!inputElement) return;
    let pastedText = "";

    // 1. Tenta ler da Clipboard API moderna (funciona nativamente em HTTPS, localhost e WebView nativo)
    if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
      try {
        pastedText = await navigator.clipboard.readText();
      } catch (err) {
        p2pLog("debug", "navigator.clipboard.readText bloqueado pelo navegador/contexto:", err);
      }
    }

    // 2. Se o navegador bloqueou clipboard.readText (ex: HTTP local via IP sem HTTPS)
    // resgata do cache de sinalização local recente
    if (!pastedText || !pastedText.trim()) {
      try {
        const isGuestInput = inputElement.id.includes("guest");
        const key = isGuestInput ? "joga-junto-p2p-latest-offer" : "joga-junto-p2p-latest-answer";
        const expectedPrefix = isGuestInput ? "JJ1:OFFER:" : "JJ1:ANSWER:";
        const cached = localStorage.getItem(key);
        if (cached && cached.startsWith(expectedPrefix)) {
          pastedText = cached;
        }
      } catch (e) {}
    }

    // 3. Fallback para conexões HTTP (IP local) onde o navegador bloqueia a leitura programática do clipboard por segurança
    if (!pastedText || !pastedText.trim()) {
      const isGuest = inputElement.id.includes("guest");
      const promptLabel = isGuest
        ? "Cole o Código da Sala (Oferta) abaixo (Ctrl+V ou segure para Colar):"
        : "Cole o Código de Resposta abaixo (Ctrl+V ou segure para Colar):";
      const manualInput = window.prompt(promptLabel, "");
      if (manualInput && manualInput.trim()) {
        pastedText = manualInput.trim();
      }
    }

    // Se temos texto colado, atribui, dispara eventos e conecta automaticamente
    if (pastedText && typeof pastedText === "string" && pastedText.trim()) {
      const cleanText = pastedText.trim();
      inputElement.value = cleanText;
      inputElement.dispatchEvent(new Event("input", { bubbles: true }));
      inputElement.dispatchEvent(new Event("change", { bubbles: true }));
      inputElement.focus();
      triggerButtonFeedback(triggerBtn, "Colado!");
      if (typeof window.showToast === "function") {
        window.showToast("Código colado com sucesso! Conectando... 📋");
      }

      // Auto-conexão ao colar código válido
      if (inputElement.id.includes("guest") && cleanText.startsWith("JJ1:OFFER:")) {
        joinRoomWithOffer(cleanText);
      } else if (inputElement.id.includes("host") && cleanText.startsWith("JJ1:ANSWER:")) {
        applyGuestAnswer(cleanText);
      }
      return;
    }

    // Fallback se o usuário fechar o prompt sem colar
    inputElement.focus();
    inputElement.select();
  }

  /**
   * Copia o código atual para a área de transferência
   */
  async function copyCurrentCode(triggerBtn) {
    const code = role === "host" ? pendingOfferCode : pendingAnswerCode;
    if (!code) {
      if (typeof window.showToast === "function") window.showToast("Nenhum código disponível para copiar.");
      return;
    }
    if (code.startsWith("JJ1:OFFER:")) {
      try { localStorage.setItem("joga-junto-p2p-latest-offer", code); } catch (e) {}
    } else if (code.startsWith("JJ1:ANSWER:")) {
      try { localStorage.setItem("joga-junto-p2p-latest-answer", code); } catch (e) {}
    }
    const success = await copyTextToClipboard(code);
    if (success) {
      triggerButtonFeedback(triggerBtn, "Copiado!");
      if (typeof window.showToast === "function") {
        window.showToast("Código copiado para a área de transferência! 📋");
      }
    } else {
      // Fallback para restrições extremas de clipboard: abre prompt com texto pré-selecionado
      window.prompt("Copie o código abaixo (Ctrl+C ou segure para copiar):", code);
      if (typeof window.showToast === "function") {
        window.showToast("Código pronto para cópia.");
      }
    }
  }

  /**
   * Inicia o leitor de QR Code usando câmera (BarcodeDetector)
   */
  async function startCameraScanner(onCodeDetected) {
    stopCameraScanner();
    const video = document.querySelector("#p2p-scanner-video");
    const container = document.querySelector("#p2p-scanner-container");
    if (!video || !container) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      if (typeof window.showToast === "function") {
        window.showToast("Câmera indisponível neste navegador. Use a opção de colar código.");
      }
      return;
    }

    try {
      container.hidden = false;
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      video.srcObject = cameraStream;
      try {
        await video.play();
      } catch (playErr) {
        if (playErr?.name !== "AbortError") {
          throw playErr;
        }
      }

      if (typeof window.showToast === "function") {
        window.showToast("Câmera ativada. Aponte para o QR Code na outra tela.");
      }

      const scanCanvas = document.createElement("canvas");
      const scanCtx = scanCanvas.getContext("2d", { willReadFrequently: true });
      let detector = null;
      if (window.BarcodeDetector) {
        try {
          detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        } catch (e) {}
      }

      cameraScanInterval = setInterval(async () => {
        if (!video.videoWidth || !video.videoHeight || video.readyState < 2) return;

        // 1. Tenta decodificar com jsQR em canvas com tentativa de inversão para contraste máximo
        if (typeof window.jsQR === "function") {
          try {
            const maxDim = 800;
            const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
            scanCanvas.width = Math.floor(video.videoWidth * scale);
            scanCanvas.height = Math.floor(video.videoHeight * scale);
            scanCtx.drawImage(video, 0, 0, scanCanvas.width, scanCanvas.height);
            const imageData = scanCtx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
            const qrResult = window.jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: "attemptBoth",
            });
            if (qrResult && qrResult.data) {
              const detectedData = qrResult.data.trim();
              if (detectedData.startsWith("JJ1:")) {
                stopCameraScanner();
                p2pLog("info", "QR Code lido com sucesso pela câmera via jsQR:", detectedData);
                if (typeof window.showToast === "function") {
                  window.showToast("QR Code detectado com sucesso! 📷");
                }
                onCodeDetected(detectedData);
                return;
              }
            }
          } catch (e) {
            // Frame skip
          }
        }

        // 2. Fallback via BarcodeDetector nativo
        if (detector) {
          try {
            const barcodes = await detector.detect(video);
            if (barcodes && barcodes.length > 0) {
              const rawValue = barcodes[0].rawValue;
              if (rawValue && rawValue.startsWith("JJ1:")) {
                stopCameraScanner();
                p2pLog("info", "QR Code lido com sucesso pela câmera via BarcodeDetector:", rawValue);
                if (typeof window.showToast === "function") {
                  window.showToast("QR Code detectado com sucesso! 📷");
                }
                onCodeDetected(rawValue);
                return;
              }
            }
          } catch (e) {
            // Frame skip
          }
        }
      }, 150);
    } catch (err) {
      p2pLog("warn", "Acesso à câmera recusado ou não suportado:", err);
      container.hidden = true;
      if (typeof window.showToast === "function") {
        window.showToast("Não foi possível acessar a câmera. Você pode colar o código.");
      }
    }
  }

  function stopCameraScanner() {
    if (cameraScanInterval) {
      clearInterval(cameraScanInterval);
      cameraScanInterval = null;
    }
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
    const video = document.querySelector("#p2p-scanner-video");
    if (video && video.srcObject) {
      video.srcObject = null;
    }
    const container = document.querySelector("#p2p-scanner-container");
    if (container) container.hidden = true;
  }

  /**
   * Alterna a visibilidade das etapas do diálogo modal P2P
   */
  function showStepUI(stepName) {
    const dialog = document.querySelector("#p2p-modal-dialog");
    if (!dialog) return;

    const sections = dialog.querySelectorAll(".p2p-step-section");
    sections.forEach((sec) => (sec.hidden = true));

    const target = dialog.querySelector(`[data-p2p-step="${stepName}"]`);
    if (target) target.hidden = false;

    stopCameraScanner();
  }

  function openModal() {
    const dialog = document.querySelector("#p2p-modal-dialog");
    if (!dialog) return;
    if (status === "connected") {
      showStepUI("connected-status");
    } else {
      showStepUI("initial");
    }
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  }

  function closeModal() {
    stopCameraScanner();
    const dialog = document.querySelector("#p2p-modal-dialog");
    if (dialog && dialog.open) {
      dialog.close();
    }
  }

  function cleanup() {
    stopCameraScanner();
    const nameDialog = document.querySelector("#p2p-name-dialog");
    if (nameDialog && nameDialog.open) {
      nameDialog.close();
    }
    if (dataChannel) {
      try {
        dataChannel.onclose = null;
        dataChannel.onerror = null;
        dataChannel.onmessage = null;
        dataChannel.onopen = null;
        dataChannel.close();
      } catch (e) {}
      dataChannel = null;
    }
    if (peerConnection) {
      try {
        peerConnection.ondatachannel = null;
        peerConnection.onconnectionstatechange = null;
        peerConnection.close();
      } catch (e) {}
      peerConnection = null;
    }
    status = "disconnected";
    role = null;
    pendingOfferCode = "";
    pendingAnswerCode = "";
    if (typeof window.updateHomeP2PState === "function") {
      window.updateHomeP2PState();
    }
  }

  function updateConnectionStatusUI() {
    const statusBadges = document.querySelectorAll(".p2p-status-badge");
    statusBadges.forEach((badge) => {
      badge.classList.remove("is-connected", "is-connecting", "is-disconnected");
      if (status === "connected") {
        badge.classList.add("is-connected");
        badge.textContent = `📡 Wi-Fi P2P Conectado (${role === "host" ? "Jogador X" : "Jogador O"})`;
      } else if (status === "creating" || status === "joining") {
        badge.classList.add("is-connecting");
        badge.textContent = "📡 Conectando...";
      } else {
        badge.classList.add("is-disconnected");
        badge.textContent = "Wi-Fi (P2P)";
      }
    });

    const p2pBtns = document.querySelectorAll(".button-p2p-toggle, #mode-wifi-btn");
    p2pBtns.forEach((btn) => {
      btn.classList.toggle("is-active", status === "connected");
    });
  }

  /**
   * Inicializa e amarra todos os eventos da interface P2P
   */
  function initUI() {
    const modal = document.querySelector("#p2p-modal-dialog");
    if (!modal) return;

    // Botões de acionamento do modal
    const openBtns = document.querySelectorAll(".button-p2p-toggle, #p2p-open-btn, #mode-wifi-btn");
    openBtns.forEach((btn) => btn.addEventListener("click", openModal));

    const closeBtn = document.querySelector("#p2p-close-dialog-btn");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);

    // Etapa 1: Criar Sala (Host) ou Entrar (Guest)
    const createBtn = document.querySelector("#p2p-action-create-room");
    if (createBtn) {
      createBtn.addEventListener("click", () => {
        createRoom();
      });
    }

    const joinBtn = document.querySelector("#p2p-action-join-room");
    if (joinBtn) {
      joinBtn.addEventListener("click", () => {
        showStepUI("guest-input");
      });
    }

    // Botão de Copiar Código (Funciona tanto para Host quanto para Guest)
    const copyBtns = document.querySelectorAll(".p2p-copy-btn");
    copyBtns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        copyCurrentCode(btn);
      });
    });

    // Botões de Colar Rápido nos inputs
    const hostPasteBtn = document.querySelector("#p2p-host-paste-btn");
    if (hostPasteBtn) {
      hostPasteBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const input = document.querySelector("#p2p-host-paste-answer-input");
        pasteIntoInput(input, hostPasteBtn);
      });
    }

    const guestPasteBtn = document.querySelector("#p2p-guest-paste-btn");
    if (guestPasteBtn) {
      guestPasteBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const input = document.querySelector("#p2p-guest-paste-offer-input");
        pasteIntoInput(input, guestPasteBtn);
      });
    }

    // Host: Botão de Ler QR da Resposta do Convidado
    const hostScanAnswerBtn = document.querySelector("#p2p-host-scan-answer-btn");
    if (hostScanAnswerBtn) {
      hostScanAnswerBtn.addEventListener("click", () => {
        startCameraScanner((scannedCode) => {
          applyGuestAnswer(scannedCode);
        });
      });
    }

    // Host: Formulário para colar resposta do convidado
    const hostPasteAnswerForm = document.querySelector("#p2p-host-paste-answer-form");
    if (hostPasteAnswerForm) {
      hostPasteAnswerForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = document.querySelector("#p2p-host-paste-answer-input");
        if (input && input.value) {
          applyGuestAnswer(input.value);
          input.value = "";
        }
      });
    }

    // Guest: Botão de Ler QR da Oferta do Host
    const guestScanOfferBtn = document.querySelector("#p2p-guest-scan-offer-btn");
    if (guestScanOfferBtn) {
      guestScanOfferBtn.addEventListener("click", () => {
        startCameraScanner((scannedCode) => {
          joinRoomWithOffer(scannedCode);
        });
      });
    }

    // Guest: Formulário para colar código da oferta do Host
    const guestPasteOfferForm = document.querySelector("#p2p-guest-paste-offer-form");
    if (guestPasteOfferForm) {
      guestPasteOfferForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = document.querySelector("#p2p-guest-paste-offer-input");
        if (input && input.value) {
          joinRoomWithOffer(input.value);
          input.value = "";
        }
      });
    }

    // Captura global de Colar (Ctrl+V ou menu de contexto) no diálogo P2P
    document.addEventListener("paste", (e) => {
      const modal = document.querySelector("#p2p-modal-dialog");
      if (!modal || !modal.open) return;

      const clipboardText = (e.clipboardData || window.clipboardData)?.getData("text")?.trim();
      if (!clipboardText) return;

      if (clipboardText.startsWith("JJ1:OFFER:")) {
        const guestInput = document.querySelector("#p2p-guest-paste-offer-input");
        if (guestInput) {
          guestInput.value = clipboardText;
          guestInput.dispatchEvent(new Event("input", { bubbles: true }));
          guestInput.dispatchEvent(new Event("change", { bubbles: true }));
          const guestBtn = document.querySelector("#p2p-guest-paste-btn");
          triggerButtonFeedback(guestBtn, "Colado!");
          if (typeof window.showToast === "function") {
            window.showToast("Código da Sala colado! Conectando... 🚀");
          }
          joinRoomWithOffer(clipboardText);
        }
      } else if (clipboardText.startsWith("JJ1:ANSWER:")) {
        const hostInput = document.querySelector("#p2p-host-paste-answer-input");
        if (hostInput) {
          hostInput.value = clipboardText;
          hostInput.dispatchEvent(new Event("input", { bubbles: true }));
          hostInput.dispatchEvent(new Event("change", { bubbles: true }));
          const hostBtn = document.querySelector("#p2p-host-paste-btn");
          triggerButtonFeedback(hostBtn, "Colado!");
          if (typeof window.showToast === "function") {
            window.showToast("Resposta colada! Conectando... 🚀");
          }
          applyGuestAnswer(clipboardText);
        }
      }
    });

    // Auto-seleção e facilitação ao focar nos inputs
    const pasteInputs = document.querySelectorAll("#p2p-host-paste-answer-input, #p2p-guest-paste-offer-input");
    pasteInputs.forEach((inp) => {
      inp.addEventListener("focus", () => inp.select());
      inp.addEventListener("paste", (e) => {
        setTimeout(() => {
          if (inp.value && inp.value.trim().startsWith("JJ1:")) {
            const form = inp.closest("form");
            if (form) form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
          }
        }, 50);
      });
    });

    // Desconectar / Voltar
    const disconnectBtn = document.querySelector("#p2p-disconnect-btn");
    if (disconnectBtn) {
      disconnectBtn.addEventListener("click", () => {
        cleanup();
        updateConnectionStatusUI();
        showStepUI("initial");
        if (typeof window.showToast === "function") {
          window.showToast("Desconectado do modo Wi-Fi/P2P.");
        }
      });
    }

    const backBtns = modal.querySelectorAll(".p2p-back-step-btn");
    backBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        showStepUI("initial");
      });
    });

    updateConnectionStatusUI();
  }

  return {
    initUI,
    openModal,
    closeModal,
    sendMessage,
    getStatus: () => status,
    getRole: () => role,
    isConnected: () => status === "connected",
    isMyTurn: () => {
      if (status !== "connected") return true;
      if (!window.currentGame) return true;
      const myMark = role === "host" ? "X" : "O";
      if (window.currentGame.kind === "hangman") {
        if (window.currentGame.phase === "setting-word") {
          return window.currentGame.word_setter === myMark;
        }
        if (window.currentGame.phase === "passing-device" || window.currentGame.phase === "guessing") {
          return window.currentGame.guesser === myMark;
        }
      }
      const current = window.currentGame.current_player;
      return current === myMark;
    },
    cleanup,
  };
})();

// Auto-inicialização no carregamento da página
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      P2PManager.initUI();
    });
  } else {
    P2PManager.initUI();
  }
}

window.P2PManager = P2PManager;
