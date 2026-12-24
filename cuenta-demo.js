/* Acceso de prueba de clientas: funcionalidad local, sin servidor. */
(() => {
  "use strict";

  const STORAGE_KEY = "jp_cuenta_demo_v1";
  const PBKDF2_ITERATIONS = 120000;
  const EMPTY_STORE = () => ({ version: 1, accounts: [], activeId: null });
  const $ = id => document.getElementById(id);
  const overlay = $("jpCuentaDemoOverlay");
  const card = overlay && overlay.querySelector(".jp-account-card");
  const form = $("jpCuentaDemoForm");
  if (!overlay || !card || !form) return;

  const aliasInput = $("jpCuentaDemoAlias");
  const passwordInput = $("jpCuentaDemoClave");
  const confirmInput = $("jpCuentaDemoConfirmar");
  const confirmWrap = $("jpCuentaDemoConfirmarWrap");
  const submitButton = $("jpCuentaDemoEnviar");
  const status = $("jpCuentaDemoEstado");
  const activePanel = $("jpCuentaDemoActiva");
  const accessPanel = $("jpCuentaDemoAcceso");
  const loginTab = $("jpCuentaDemoTabEntrar");
  const createTab = $("jpCuentaDemoTabCrear");
  const help = $("jpCuentaDemoAyuda");
  const triggers = [$("btnCuentaDemo"), $("btnCuentaDemoMovil")].filter(Boolean);
  let store = loadStore();
  let mode = "entrar";
  let previousFocus = null;
  let previousOverflow = "";

  function loadStore() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!parsed || !Array.isArray(parsed.accounts)) return EMPTY_STORE();
      const accounts = parsed.accounts.filter(account => account &&
        typeof account.id === "string" && typeof account.alias === "string" &&
        typeof account.salt === "string" && /^[a-f0-9]{32}$/i.test(account.salt) &&
        typeof account.hash === "string" && /^[a-f0-9]{64}$/i.test(account.hash));
      const activeId = accounts.some(account => account.id === parsed.activeId) ? parsed.activeId : null;
      return { version: 1, accounts, activeId };
    } catch (error) {
      return EMPTY_STORE();
    }
  }

  function saveStore(next) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      store = next;
      return true;
    } catch (error) {
      return false;
    }
  }

  function normalizarAlias(value) {
    return String(value || "").trim().normalize("NFKC").toLocaleLowerCase("es");
  }

  function bytesHex(bytes) {
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  }

  function hexBytes(hex) {
    return new Uint8Array((hex.match(/.{2}/g) || []).map(byte => parseInt(byte, 16)));
  }

  function cryptoDisponible() {
    return !!(window.crypto && window.crypto.subtle && window.crypto.getRandomValues && window.TextEncoder);
  }

  async function derivarVerificador(clave, salt) {
    if (!cryptoDisponible()) throw new Error("Este navegador no permite comprobar la clave de prueba. Puedes continuar como invitada.");
    const material = new window.TextEncoder().encode(clave);
    const llave = await window.crypto.subtle.importKey("raw", material, "PBKDF2", false, ["deriveBits"]);
    const resultado = await window.crypto.subtle.deriveBits({
      name: "PBKDF2",
      salt: hexBytes(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256"
    }, llave, 256);
    return bytesHex(new Uint8Array(resultado));
  }

  function cuentaActiva() {
    return store.accounts.find(account => account.id === store.activeId) || null;
  }

  function setEstado(message, kind) {
    status.textContent = message || "";
    if (kind) status.dataset.state = kind;
    else delete status.dataset.state;
  }

  function limpiarClaves() {
    passwordInput.value = "";
    confirmInput.value = "";
  }

  function actualizarBotonesCuenta() {
    const account = cuentaActiva();
    const aliasBreve = account ? account.alias.slice(0, 14) + (account.alias.length > 14 ? "…" : "") : "";
    const desktopLabel = $("btnCuentaDemoTexto");
    const mobileLabel = $("btnCuentaDemoMovilTexto");
    if (desktopLabel) desktopLabel.textContent = account ? `Demo: ${aliasBreve}` : "Cuenta demo";
    if (mobileLabel) mobileLabel.textContent = account ? `Mi cuenta demo · ${account.alias}` : "Mi cuenta demo";
    triggers.forEach(button => {
      button.title = account ? `Sesión de prueba: ${account.alias}` : "Abrir el acceso de prueba opcional";
      button.setAttribute("aria-label", account ? `Abrir sesión demo de ${account.alias}` : "Abrir el acceso de prueba opcional");
      button.setAttribute("aria-expanded", String(!overlay.hidden));
    });
    const activeAlias = $("jpCuentaDemoAliasActivo");
    if (activeAlias) activeAlias.textContent = account ? account.alias : "";
    activePanel.hidden = !account;
    accessPanel.hidden = !!account;
  }

  function setMode(nextMode) {
    mode = nextMode === "crear" ? "crear" : "entrar";
    const creating = mode === "crear";
    loginTab.setAttribute("aria-selected", String(!creating));
    createTab.setAttribute("aria-selected", String(creating));
    loginTab.tabIndex = creating ? -1 : 0;
    createTab.tabIndex = creating ? 0 : -1;
    form.setAttribute("aria-labelledby", creating ? createTab.id : loginTab.id);
    confirmWrap.hidden = !creating;
    confirmInput.required = creating;
    passwordInput.autocomplete = creating ? "new-password" : "current-password";
    submitButton.textContent = creating ? "Crear perfil de prueba" : "Iniciar sesión";
    help.textContent = creating
      ? "Elige un alias y una clave inventada solo para esta demostración; no uses datos reales."
      : "Escribe el alias y la clave ficticia que guardaste en este navegador.";
    setEstado("");
  }

  function abrir() {
    if (!overlay.hidden) return;
    previousFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    const mobileMenu = $("menuMovil");
    if (mobileMenu && mobileMenu.classList.contains("abierto")) {
      mobileMenu.classList.remove("abierto");
      const menuButton = $("btnMenu");
      if (menuButton) menuButton.setAttribute("aria-expanded", "false");
    }
    if (!cuentaActiva()) setMode(store.accounts.length ? "entrar" : "crear");
    actualizarBotonesCuenta();
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    actualizarBotonesCuenta();
    window.requestAnimationFrame(() => {
      const target = cuentaActiva() ? card.querySelector("[data-jp-cuenta-cerrar]") : aliasInput;
      (target || $("jpCuentaDemoCerrar")).focus();
    });
  }

  function cerrar() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    document.body.style.overflow = previousOverflow;
    actualizarBotonesCuenta();
    const target = previousFocus && previousFocus.isConnected && previousFocus.getClientRects().length
      ? previousFocus
      : $("btnMenu");
    if (target && typeof target.focus === "function") target.focus();
  }

  function ajustarSesion(nextId) {
    const next = { version: 1, accounts: store.accounts, activeId: nextId };
    return saveStore(next);
  }

  async function enviarFormulario(event) {
    event.preventDefault();
    const alias = aliasInput.value.trim();
    const aliasKey = normalizarAlias(alias);
    const clave = passwordInput.value;

    if (alias.length < 3 || alias.length > 32) {
      setEstado("El alias debe tener entre 3 y 32 caracteres.", "error");
      aliasInput.focus();
      return;
    }
    if (clave.length < 6 || clave.length > 64) {
      setEstado("Usa una clave ficticia de 6 a 64 caracteres; no uses una contraseña real.", "error");
      passwordInput.focus();
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Comprobando…";
    setEstado("Preparando el acceso local…");
    try {
      if (mode === "crear") {
        if (clave !== confirmInput.value) {
          setEstado("Las claves no coinciden.", "error");
          confirmInput.focus();
          return;
        }
        if (store.accounts.some(account => normalizarAlias(account.alias) === aliasKey)) {
          setEstado("Ese alias ya tiene un perfil en este navegador. Prueba iniciar sesión o elige otro alias.", "error");
          aliasInput.focus();
          return;
        }
        if (!cryptoDisponible()) throw new Error("Este navegador no permite comprobar la clave de prueba. Puedes continuar como invitada.");
        const saltBytes = new Uint8Array(16);
        window.crypto.getRandomValues(saltBytes);
        const salt = bytesHex(saltBytes);
        const hash = await derivarVerificador(clave, salt);
        const account = {
          id: (window.crypto.randomUUID ? window.crypto.randomUUID() : `demo-${salt}`),
          alias,
          salt,
          hash,
          createdAt: new Date().toISOString()
        };
        const next = { version: 1, accounts: [...store.accounts, account], activeId: account.id };
        if (!saveStore(next)) throw new Error("No se pudo guardar en este navegador. Revisa el almacenamiento local o continúa como invitada.");
        setEstado("");
      } else {
        const account = store.accounts.find(item => normalizarAlias(item.alias) === aliasKey);
        if (!account) {
          setEstado("No encontramos ese alias en este navegador. Puedes crear un perfil demo nuevo.", "error");
          return;
        }
        const hash = await derivarVerificador(clave, account.salt);
        if (hash !== account.hash) {
          setEstado("La clave de prueba no coincide. Puedes volver a intentarlo o continuar como invitada.", "error");
          passwordInput.value = "";
          passwordInput.focus();
          return;
        }
        if (!ajustarSesion(account.id)) throw new Error("No se pudo guardar la sesión en este navegador. Puedes continuar como invitada.");
        setEstado("");
      }
      limpiarClaves();
      actualizarBotonesCuenta();
      window.requestAnimationFrame(() => {
        const continueButton = card.querySelector("[data-jp-cuenta-cerrar]");
        if (continueButton) continueButton.focus();
      });
    } catch (error) {
      setEstado(error && error.message ? error.message : "No se pudo abrir el acceso de prueba. Puedes continuar como invitada.", "error");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = mode === "crear" ? "Crear perfil de prueba" : "Iniciar sesión";
    }
  }

  function cerrarSesion() {
    if (!ajustarSesion(null)) {
      setEstado("No se pudo cerrar la sesión local. Prueba de nuevo o limpia los datos del sitio.", "error");
      return;
    }
    limpiarClaves();
    aliasInput.value = "";
    setMode("entrar");
    actualizarBotonesCuenta();
    window.requestAnimationFrame(() => aliasInput.focus());
  }

  function eliminarPerfil() {
    const account = cuentaActiva();
    if (!account || !window.confirm("¿Borrar este perfil de prueba de este navegador? No se eliminarán tus favoritos ni tu carrito.")) return;
    const nextAccounts = store.accounts.filter(item => item.id !== account.id);
    const next = { version: 1, accounts: nextAccounts, activeId: null };
    if (!saveStore(next)) {
      setEstado("No se pudo borrar el perfil del navegador. Prueba de nuevo.", "error");
      return;
    }
    limpiarClaves();
    aliasInput.value = "";
    setMode(nextAccounts.length ? "entrar" : "crear");
    actualizarBotonesCuenta();
    window.requestAnimationFrame(() => aliasInput.focus());
  }

  triggers.forEach(button => button.addEventListener("click", abrir));
  $("jpCuentaDemoCerrar").addEventListener("click", cerrar);
  card.querySelectorAll("[data-jp-cuenta-cerrar]").forEach(button => button.addEventListener("click", cerrar));
  overlay.addEventListener("click", event => {
    if (event.target === overlay) cerrar();
  });
  loginTab.addEventListener("click", () => setMode("entrar"));
  createTab.addEventListener("click", () => setMode("crear"));
  [loginTab, createTab].forEach((tab, index, tabs) => tab.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const nextIndex = (index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    const nextTab = tabs[nextIndex];
    setMode(nextIndex === 0 ? "entrar" : "crear");
    nextTab.focus();
  }));
  form.addEventListener("submit", enviarFormulario);
  $("jpCuentaDemoSalir").addEventListener("click", cerrarSesion);
  $("jpCuentaDemoEliminar").addEventListener("click", eliminarPerfil);
  document.addEventListener("keydown", event => {
    if (overlay.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      cerrar();
      return;
    }
    if (event.key === "Tab") {
      const focusables = Array.from(card.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex="0"]'))
        .filter(element => !element.closest("[hidden]") && element.getClientRects().length);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  window.addEventListener("storage", event => {
    if (event.key !== STORAGE_KEY) return;
    store = loadStore();
    actualizarBotonesCuenta();
    if (!cuentaActiva() && !overlay.hidden) setMode(store.accounts.length ? "entrar" : "crear");
  });

  setMode(store.accounts.length ? "entrar" : "crear");
  actualizarBotonesCuenta();
  window.abrirCuentaDemo = abrir;
  window.cerrarCuentaDemo = cerrar;
})();
