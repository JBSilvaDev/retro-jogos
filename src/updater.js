/**
 * Gerenciador de Atualizações e Download do APK
 */
const CURRENT_APP_VERSION = "1.0.0";
const VERSION_MANIFEST_URL = "./version.json";
const GITHUB_RELEASE_APK_URL = "https://github.com/JBSilvaDev/retro-jogos/releases/latest/download/jogos-de-papel.apk";

/**
 * Compara duas versões no formato semver (ex: "1.0.1" vs "1.0.0")
 */
function compareSemver(v1, v2) {
  const parts1 = String(v1).split(".").map(Number);
  const parts2 = String(v2).split(".").map(Number);
  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const p1 = parts1[i] || 0;
    const p2 = parts2[i] || 0;
    if (p1 > p2) return 1;
    if (p1 < p2) return -1;
  }
  return 0;
}

/**
 * Verifica se o app está rodando dentro do APK / Capacitor Nativo
 */
function isNativeApp() {
  return Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}

/**
 * Verifica se o dispositivo do usuário é Android
 */
function isAndroidDevice() {
  return /Android/i.test(navigator.userAgent);
}

/**
 * Consulta o version.json do servidor e avisa caso haja atualização disponível
 */
async function checkForAppUpdates() {
  try {
    const response = await fetch(`${VERSION_MANIFEST_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;
    const remoteData = await response.json();

    if (remoteData && remoteData.version && compareSemver(remoteData.version, CURRENT_APP_VERSION) > 0) {
      showUpdateDialog(remoteData);
    }
  } catch (error) {
    console.warn("Não foi possível verificar atualizações no momento:", error);
  }
}

/**
 * Exibe a caixa de diálogo para atualização do APK
 */
function showUpdateDialog(data) {
  let dialog = document.querySelector("#app-update-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "app-update-dialog";
    dialog.className = "app-dialog update-dialog";
    dialog.innerHTML = `
      <div class="dialog-content">
        <p class="eyebrow">NOVA ATUALIZAÇÃO DISPONÍVEL</p>
        <h3 id="update-dialog-title">Versão <span id="update-version-text"></span></h3>
        <p id="update-dialog-notes" class="update-notes"></p>
        <div class="dialog-actions">
          <button id="update-dismiss-btn" class="button button-quiet" type="button">Depois</button>
          <a id="update-download-btn" class="button button-primary" href="#" target="_blank" rel="noopener">Baixar APK Atualizado</a>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);

    dialog.querySelector("#update-dismiss-btn").addEventListener("click", () => dialog.close());
  }

  dialog.querySelector("#update-version-text").textContent = `v${data.version}`;
  dialog.querySelector("#update-dialog-notes").textContent = data.releaseNotes || "Novas melhorias e correções disponíveis.";
  dialog.querySelector("#update-download-btn").href = data.apkUrl || GITHUB_RELEASE_APK_URL;

  if (!dialog.open) {
    dialog.showModal();
  }
}

/**
 * Configura o botão de download de APK (apenas Android fora do app nativo)
 */
function setupApkDownloadButton() {
  const apkBtn = document.querySelector("#fixed-apk-button");

  if (!apkBtn) return;

  if (isAndroidDevice() && !isNativeApp()) {
    apkBtn.hidden = false;
    apkBtn.addEventListener("click", (e) => {
      e.preventDefault();
      fetch(`${VERSION_MANIFEST_URL}?t=${Date.now()}`)
        .then((res) => res.json())
        .then((data) => {
          window.location.href = data.apkUrl || GITHUB_RELEASE_APK_URL;
        })
        .catch(() => {
          window.location.href = GITHUB_RELEASE_APK_URL;
        });
    });
  } else {
    apkBtn.hidden = true;
  }
}

// Inicialização
window.addEventListener("DOMContentLoaded", () => {
  setupApkDownloadButton();
  checkForAppUpdates();
});
