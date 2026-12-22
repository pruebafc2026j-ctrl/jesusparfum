/* ==========================================================================
   JESÚS PARFUM · MOTOR INTERACTIVO 3D A 60 FPS
   - Fondo Canvas 3D de partículas doradas y rayos de luz volumétricos
   - Frasco 3D arrastrable con efecto "Atomizar / Estela" (partículas)
   - Tilt 3D + brillo especular en tarjetas del catálogo (solo GPU transform)
   - Comparador interactivo lado a lado (hasta 3 fragancias con notas en común)
   - Ruleta de Lujo "Descubre tu aroma al azar"
   - Selector de atmósfera (Oro / Champagne / Esmeralda)
   - Barra de progreso de scroll + header glassmorphism + toasts
   ========================================================================== */
(function () {
  "use strict";

  const REDUCED_MOTION =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );

  const getCatalog = () =>
    (Array.isArray(window.CATALOGO) && window.CATALOGO.length
      ? window.CATALOGO
      : (window.JP_WEB_DATA && Array.isArray(window.JP_WEB_DATA.catalogo)
          ? window.JP_WEB_DATA.catalogo
          : []));

  const getAccentRGB = () => {
    const mood = document.documentElement.getAttribute("data-jp-mood");
    if (mood === "esmeralda") return [85, 224, 178];
    if (mood === "champagne") return [236, 210, 170];
    return [230, 194, 82];
  };

  /* ---------- TOAST NOTIFICATIONS ---------- */
  let toastWrap = null;
  function showToast(msg) {
    if (!toastWrap) {
      toastWrap = document.createElement("div");
      toastWrap.id = "jpToastWrap";
      toastWrap.setAttribute("aria-live", "polite");
      document.body.appendChild(toastWrap);
    }
    const el = document.createElement("div");
    el.className = "jp-toast";
    el.textContent = msg;
    toastWrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add("jp-show"));
    setTimeout(() => {
      el.classList.remove("jp-show");
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  /* ---------- SCROLL PROGRESS BAR & HEADER GLASS ---------- */
  function initScrollChrome() {
    const bar = document.createElement("div");
    bar.id = "jpScrollBar";
    bar.setAttribute("aria-hidden", "true");
    const inner = document.createElement("i");
    bar.appendChild(inner);
    document.body.appendChild(bar);

    const header = document.querySelector("header");
    let ticking = false;

    const update = () => {
      ticking = false;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, window.scrollY / max));
      inner.style.transform = `scaleX(${pct.toFixed(4)})`;
      if (header) header.classList.toggle("jp-scrolled", window.scrollY > 18);
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  /* ---------- HERO 3D PARTICLE CANVAS (60 FPS) ---------- */
  const mistParticles = [];

  function spawnSprayBurst(originX, originY, count) {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.78 + Math.random() * Math.PI * 0.56;
      const speed = 1.6 + Math.random() * 4.4;
      mistParticles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : 0.75) - 1.2,
        vy: Math.sin(angle) * speed,
        r: 1.5 + Math.random() * 4.2,
        life: 1,
        decay: 0.012 + Math.random() * 0.016,
      });
    }
  }

  function initHeroCanvas() {
    const hero = document.querySelector(".hero");
    if (!hero || REDUCED_MOTION) return;

    const canvas = document.createElement("canvas");
    canvas.id = "jpHeroCanvas";
    canvas.setAttribute("aria-hidden", "true");
    hero.insertBefore(canvas, hero.firstChild);

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let visible = true;
    let ptrX = 0;
    let ptrY = 0;
    let smoothX = 0;
    let smoothY = 0;
    let rafId = 0;

    const COUNT = window.innerWidth < 700 ? 34 : 68;
    const dust = Array.from({ length: COUNT }, () => ({
      x: (Math.random() - 0.5) * 2,
      y: (Math.random() - 0.5) * 2,
      z: 0.2 + Math.random() * 1.4,
      vy: 0.00055 + Math.random() * 0.0012,
      phase: Math.random() * Math.PI * 2,
      size: 0.9 + Math.random() * 2.1,
    }));

    function resize() {
      const rect = hero.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });

    hero.addEventListener(
      "pointermove",
      (e) => {
        const rect = hero.getBoundingClientRect();
        ptrX = ((e.clientX - rect.left) / w - 0.5) * 2;
        ptrY = ((e.clientY - rect.top) / h - 0.5) * 2;
      },
      { passive: true }
    );

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          visible = entries[0] ? entries[0].isIntersecting : true;
          if (visible && !rafId && !document.hidden) loop();
        },
        { threshold: 0.05 }
      );
      io.observe(hero);
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && visible && !rafId) loop();
    });

    function drawFrame(now) {
      ctx.clearRect(0, 0, w, h);
      const [r, g, b] = getAccentRGB();

      smoothX += (ptrX - smoothX) * 0.06;
      smoothY += (ptrY - smoothY) * 0.06;

      // Sutil resplandor volumétrico siguiendo el cursor
      const gx = w * (0.5 + smoothX * 0.14);
      const gy = h * (0.4 + smoothY * 0.12);
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(w, h) * 0.45);
      grad.addColorStop(0, `rgba(${r},${g},${b},0.13)`);
      grad.addColorStop(0.5, `rgba(${r},${g},${b},0.03)`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Partículas flotantes con profundidad 3D (paralaje)
      for (let i = 0; i < dust.length; i++) {
        const p = dust[i];
        p.y -= p.vy;
        if (p.y < -1.1) {
          p.y = 1.1;
          p.x = (Math.random() - 0.5) * 2;
        }
        const depth = 1 / p.z;
        const px =
          w * 0.5 +
          (p.x * 0.52 * w + smoothX * 26 * depth + Math.sin(now * 0.0008 + p.phase) * 14);
        const py = h * 0.5 + (p.y * 0.52 * h + smoothY * 18 * depth);
        const radius = p.size * Math.min(1.8, depth * 0.72);
        const alpha = Math.min(0.85, 0.18 + 0.34 * depth) * (0.65 + 0.35 * Math.sin(now * 0.0018 + p.phase));

        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Niebla del atomizador interactivo
      for (let i = mistParticles.length - 1; i >= 0; i--) {
        const m = mistParticles[i];
        m.x += m.vx;
        m.y += m.vy;
        m.vx *= 0.96;
        m.vy = m.vy * 0.96 + 0.025;
        m.r += 0.16;
        m.life -= m.decay;
        if (m.life <= 0) {
          mistParticles.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${(m.life * 0.42).toFixed(3)})`;
        ctx.fill();
      }
    }

    function loop(now) {
      rafId = 0;
      if (!visible || document.hidden) return;
      drawFrame(now || performance.now());
      rafId = requestAnimationFrame(loop);
    }

    loop();

    // Guardar referencia para disparar el atomizador desde el botón
    window.jpSprayBottle = function () {
      const bottle = document.querySelector(".hero-bottle__cap") || document.querySelector(".hero-art");
      if (!bottle) return;
      const hRect = hero.getBoundingClientRect();
      const bRect = bottle.getBoundingClientRect();
      const ox = bRect.left - hRect.left + bRect.width * 0.5;
      const oy = bRect.top - hRect.top + bRect.height * 0.25;
      spawnSprayBurst(ox, oy, 52);
      showToast("✨ Estela atomizada — Alta concentración 8–12 h");
    };
  }

  /* ---------- ARRASTRE 3D DEL FRASCO EN EL HERO ---------- */
  function initBottle3D() {
    const art = document.querySelector(".hero-art");
    const tilt = document.querySelector(".hero-bottle-tilt");
    if (!art || !tilt || REDUCED_MOTION) return;

    if (!art.querySelector(".jp-hero-lab-hint")) {
      const hint = document.createElement("span");
      hint.className = "jp-hero-lab-hint";
      hint.textContent = "↻ Arrastra el frasco 3D";
      art.appendChild(hint);
    }

    let rotX = 4;
    let rotY = -10;
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startRotX = 0;
    let startRotY = 0;

    const currentRotation = (property, fallback) => {
      const value = window.getComputedStyle(tilt).getPropertyValue(property).trim();
      const degrees = Number.parseFloat(value);
      return Number.isFinite(degrees) ? degrees : fallback;
    };

    const apply = (x, y, gx, gy) => {
      tilt.style.setProperty("--jp-scene-x", `${x.toFixed(2)}deg`);
      tilt.style.setProperty("--jp-scene-y", `${y.toFixed(2)}deg`);
      if (gx != null) tilt.style.setProperty("--jp-glare-x", `${gx.toFixed(1)}%`);
      if (gy != null) tilt.style.setProperty("--jp-glare-y", `${gy.toFixed(1)}%`);
    };

    art.addEventListener("pointerdown", (e) => {
      rotX = currentRotation("--jp-scene-x", rotX);
      rotY = currentRotation("--jp-scene-y", rotY);
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startRotX = rotX;
      startRotY = rotY;
      art.classList.add("jp-dragging");
      if (art.setPointerCapture) art.setPointerCapture(e.pointerId);
    });

    art.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      rotY = Math.max(-38, Math.min(38, startRotY + (e.clientX - startX) * 0.32));
      rotX = Math.max(-24, Math.min(24, startRotX - (e.clientY - startY) * 0.24));
      apply(rotX, rotY, 50 + rotY * 0.9, 45 - rotX * 0.9);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      art.classList.remove("jp-dragging");
      // Deja que la inclinación existente en index.html vuelva a controlar el hero.
      ["--jp-scene-x", "--jp-scene-y", "--jp-glare-x", "--jp-glare-y"].forEach((property) =>
        tilt.style.removeProperty(property)
      );
    };
    art.addEventListener("pointerup", endDrag);
    art.addEventListener("pointercancel", endDrag);
    art.addEventListener("lostpointercapture", endDrag);
  }

  /* ---------- COMPARADOR DE FRAGANCIAS (HASTA 3) ---------- */
  const cmpIds = [];
  let cmpBar = null;
  let cmpOverlay = null;

  function parseNotes(str) {
    if (!str) return [];
    return String(str)
      .replace(/\.$/, "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function normNote(s) {
    return s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function updateCmpUI() {
    document.querySelectorAll(".jp-cmp-btn").forEach((btn) => {
      const id = Number(btn.dataset.jpCmpId);
      const active = cmpIds.includes(id);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.textContent = active ? "✓ Comparando" : "⚖ Comparar";
    });

    if (!cmpBar) return;
    if (!cmpIds.length) {
      cmpBar.classList.remove("jp-open");
      return;
    }

    const cat = getCatalog();
    const chips = cmpBar.querySelector(".jp-cmp-chips");
    const goBtn = cmpBar.querySelector(".jp-cmp-go");
    chips.innerHTML = cmpIds
      .map((id) => {
        const p = cat.find((x) => x.id === id);
        if (!p) return "";
        return `<span class="jp-cmp-chip">${esc(p.n)} <button type="button" aria-label="Quitar ${esc(p.n)}" data-jp-rm="${id}">✕</button></span>`;
      })
      .join("");
    chips.querySelectorAll("[data-jp-rm]").forEach((b) =>
      b.addEventListener("click", () => toggleCompare(Number(b.dataset.jpRm)))
    );
    goBtn.disabled = cmpIds.length < 2;
    goBtn.textContent =
      cmpIds.length < 2 ? "Elige 1 más" : `Comparar (${cmpIds.length})`;
    cmpBar.classList.add("jp-open");
  }

  function toggleCompare(id) {
    const idx = cmpIds.indexOf(id);
    if (idx >= 0) {
      cmpIds.splice(idx, 1);
      updateCmpUI();
      return;
    }
    if (cmpIds.length >= 3) {
      showToast("Máximo 3 fragancias en el comparador.");
      return;
    }
    cmpIds.push(id);
    const p = getCatalog().find((x) => x.id === id);
    if (p) showToast(`⚖ ${p.n} añadido al comparador`);
    updateCmpUI();
  }

  function openCmpModal() {
    if (cmpIds.length < 2) return;
    if (!cmpOverlay) {
      cmpOverlay = document.createElement("div");
      cmpOverlay.className = "jp-lx-overlay";
      cmpOverlay.id = "jpCmpOverlay";
      cmpOverlay.innerHTML = `
        <div class="jp-lx-modal" role="dialog" aria-modal="true" aria-labelledby="jpCmpTitle">
          <button type="button" class="jp-lx-close" aria-label="Cerrar comparador">✕</button>
          <div class="jp-lx-head">
            <h2 id="jpCmpTitle">Comparador de fragancias</h2>
            <p>Las notas resaltadas en dorado son las que tienen en común.</p>
          </div>
          <div class="jp-cmp-body"></div>
        </div>`;
      cmpOverlay.addEventListener("click", (e) => {
        if (e.target === cmpOverlay || e.target.closest(".jp-lx-close")) {
          cmpOverlay.classList.remove("jp-open");
        }
      });
      document.body.appendChild(cmpOverlay);
    }

    const cat = getCatalog();
    const items = cmpIds.map((id) => cat.find((x) => x.id === id)).filter(Boolean);
    const noteFreq = {};
    items.forEach((p) => {
      const seen = new Set();
      parseNotes(p.notas).forEach((n) => {
        const k = normNote(n);
        if (!seen.has(k)) {
          seen.add(k);
          noteFreq[k] = (noteFreq[k] || 0) + 1;
        }
      });
    });

    const shared = Object.entries(noteFreq)
      .filter(([, c]) => c >= 2)
      .map(([k]) => k);

    const body = cmpOverlay.querySelector(".jp-cmp-body");
    body.innerHTML = `
      <div class="jp-cmp-grid">
        ${items
          .map((p) => {
            const notes = parseNotes(p.notas);
            const gLabel = p.g === "f" ? "Mujer" : p.g === "m" ? "Hombre" : "Unisex";
            return `
            <article class="jp-cmp-col">
              <img src="${esc(p.img || "")}" alt="${esc(p.n)}" loading="lazy">
              <span class="jp-cmp-fam">${esc(gLabel)} · ${esc(p.fam || "Fragancia")}</span>
              <h3>${esc(p.n)}</h3>
              <p style="font-size:.76rem;color:#b8b3a8">${esc(p.insp || "")}</p>
              <div class="jp-cmp-notes">
                ${notes
                  .map(
                    (n) =>
                      `<span class="jp-cmp-note ${
                        shared.includes(normNote(n)) ? "jp-shared" : ""
                      }">${esc(n)}</span>`
                  )
                  .join("")}
              </div>
              <button type="button" class="jp-cmp-go" style="margin-top:auto" data-jp-open-p="${p.id}">Ver ficha y tamaños</button>
            </article>`;
          })
          .join("")}
      </div>
      <div class="jp-cmp-shared-banner">
        ${
          shared.length
            ? `✨ <b>Notas en común (${shared.length}):</b> ${esc(shared.join(", "))}`
            : "Cada fragancia ofrece un perfil distinto — ideal para llevar un combo versátil (15% o 20% OFF)."
        }
      </div>`;

    body.querySelectorAll("[data-jp-open-p]").forEach((b) =>
      b.addEventListener("click", () => {
        cmpOverlay.classList.remove("jp-open");
        if (typeof window.abrirProducto === "function") {
          window.abrirProducto(Number(b.dataset.jpOpenP));
        }
      })
    );

    cmpOverlay.classList.add("jp-open");
  }

  function enhanceCard(card) {
    if (card.querySelector(".jp-cmp-btn")) return;
    const likeBtn = card.querySelector(".like[data-like]");
    if (!likeBtn) return;
    const match = String(likeBtn.dataset.like || "").match(/^p-(\d+)$/);
    if (!match) return;
    const id = Number(match[1]);
    const frasco = card.querySelector(".frasco");
    if (!frasco) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "jp-cmp-btn";
    btn.dataset.jpCmpId = String(id);
    const active = cmpIds.includes(id);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
    btn.textContent = active ? "✓ Comparando" : "⚖ Comparar";
    btn.setAttribute("aria-label", "Comparar fragancia");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleCompare(id);
    });
    frasco.appendChild(btn);
  }

  function initCatalogEnhancer() {
    cmpBar = document.createElement("div");
    cmpBar.id = "jpCmpBar";
    cmpBar.setAttribute("role", "region");
    cmpBar.setAttribute("aria-label", "Comparador de fragancias");
    cmpBar.innerHTML = `
      <div class="jp-cmp-chips"></div>
      <div class="jp-cmp-actions">
        <button type="button" class="jp-cmp-go" disabled>Elige 1 más</button>
        <button type="button" class="jp-cmp-clear">Limpiar</button>
      </div>`;
    cmpBar.querySelector(".jp-cmp-go").addEventListener("click", openCmpModal);
    cmpBar.querySelector(".jp-cmp-clear").addEventListener("click", () => {
      cmpIds.length = 0;
      updateCmpUI();
    });
    document.body.appendChild(cmpBar);

    const grid = document.getElementById("productos");
    if (!grid) return;
    grid.querySelectorAll(".card").forEach(enhanceCard);

    if ("MutationObserver" in window) {
      const mo = new MutationObserver(() => {
        grid.querySelectorAll(".card").forEach(enhanceCard);
      });
      mo.observe(grid, { childList: true });
    }
  }

  /* ---------- RULETA DE LUJO: DESCUBRE UN AROMA AL AZAR ---------- */
  let rouletteOverlay = null;

  function openRoulette() {
    const cat = getCatalog();
    if (!cat.length) return;

    if (!rouletteOverlay) {
      rouletteOverlay = document.createElement("div");
      rouletteOverlay.className = "jp-lx-overlay";
      rouletteOverlay.id = "jpRouletteOverlay";
      rouletteOverlay.innerHTML = `
        <div class="jp-lx-modal" role="dialog" aria-modal="true" aria-labelledby="jpRouletteTitle">
          <button type="button" class="jp-lx-close" aria-label="Cerrar ruleta">✕</button>
          <div class="jp-lx-head">
            <h2 id="jpRouletteTitle">Descubre tu próximo aroma</h2>
            <p>Selección instantánea entre nuestras 182 fragancias de alta concentración.</p>
          </div>
          <div class="jp-roulette-stage">
            <div class="jp-roulette-frame"><img id="jpRImg" src="" alt="Fragancia destacada"></div>
            <div class="jp-roulette-info">
              <span class="jp-cmp-fam" id="jpRFam"></span>
              <h3 id="jpRName"></h3>
              <p class="jp-roulette-insp" id="jpRInsp"></p>
              <p class="jp-roulette-notas" id="jpRNotas"></p>
              <div class="jp-roulette-btns">
                <button type="button" class="jp-cmp-go" id="jpRVer">Ver ficha y precios</button>
                <button type="button" class="jp-pill-btn" id="jpRSpin">🎲 Girar de nuevo</button>
              </div>
            </div>
          </div>
        </div>`;
      rouletteOverlay.addEventListener("click", (e) => {
        if (e.target === rouletteOverlay || e.target.closest(".jp-lx-close")) {
          rouletteOverlay.classList.remove("jp-open");
        }
      });
      document.body.appendChild(rouletteOverlay);
    }

    const frame = rouletteOverlay.querySelector(".jp-roulette-frame");
    const imgEl = rouletteOverlay.querySelector("#jpRImg");
    const famEl = rouletteOverlay.querySelector("#jpRFam");
    const nameEl = rouletteOverlay.querySelector("#jpRName");
    const inspEl = rouletteOverlay.querySelector("#jpRInsp");
    const notasEl = rouletteOverlay.querySelector("#jpRNotas");
    const verBtn = rouletteOverlay.querySelector("#jpRVer");
    const spinBtn = rouletteOverlay.querySelector("#jpRSpin");

    let current = cat[0];
    const renderItem = (p) => {
      current = p;
      imgEl.src = p.img || "";
      imgEl.alt = p.n || "Fragancia";
      const gLabel = p.g === "f" ? "Mujer" : p.g === "m" ? "Hombre" : "Unisex";
      famEl.textContent = `${gLabel} · ${p.fam || "Fragancia"}`;
      nameEl.textContent = p.n || "";
      inspEl.textContent = p.insp || "";
      notasEl.textContent = p.notas || "";
    };

    const spin = () => {
      spinBtn.disabled = true;
      frame.classList.add("jp-spinning");
      let step = 0;
      const maxSteps = REDUCED_MOTION ? 1 : 9;
      const tick = () => {
        const pick = cat[Math.floor(Math.random() * cat.length)];
        renderItem(pick);
        step++;
        if (step < maxSteps) {
          setTimeout(tick, 45 + step * 20);
        } else {
          frame.classList.remove("jp-spinning");
          spinBtn.disabled = false;
        }
      };
      tick();
    };

    verBtn.onclick = () => {
      rouletteOverlay.classList.remove("jp-open");
      if (current && typeof window.abrirProducto === "function") {
        window.abrirProducto(current.id);
      }
    };
    spinBtn.onclick = spin;

    rouletteOverlay.classList.add("jp-open");
    spin();
  }

  /* ---------- CONTROLES EXTRA EN EL HERO (ATOMIZAR + RULETA + ATMÓSFERA) ---------- */
  function initHeroExtras() {
    const acciones = document.querySelector(".hero .acciones");
    if (!acciones || document.querySelector(".jp-hero-extras")) return;

    const wrap = document.createElement("div");
    wrap.className = "jp-hero-extras";
    wrap.innerHTML = `
      <button type="button" class="jp-pill-btn" id="jpBtnSpray">💨 Atomizar estela 3D</button>
      <button type="button" class="jp-pill-btn" id="jpBtnRoulette">🎲 Aroma al azar</button>
      <div class="jp-mood-switch" role="group" aria-label="Atmósfera de color">
        <small>Ambiente</small>
        <button type="button" class="jp-mood-dot" data-mood="oro" aria-pressed="true" title="Oro Imperial"></button>
        <button type="button" class="jp-mood-dot" data-mood="champagne" aria-pressed="false" title="Champagne Real"></button>
        <button type="button" class="jp-mood-dot" data-mood="esmeralda" aria-pressed="false" title="Esmeralda Nocturna"></button>
      </div>`;

    acciones.insertAdjacentElement("afterend", wrap);

    wrap.querySelector("#jpBtnSpray").addEventListener("click", () => {
      if (typeof window.jpSprayBottle === "function") {
        window.jpSprayBottle();
      } else {
        showToast("✨ Alta concentración 8–12 horas en piel");
      }
    });

    wrap.querySelector("#jpBtnRoulette").addEventListener("click", openRoulette);

    const savedMood = (() => {
      try {
        return localStorage.getItem("jp_mood_v1") || "oro";
      } catch (e) {
        return "oro";
      }
    })();

    const applyMood = (mood) => {
      if (mood === "oro") document.documentElement.removeAttribute("data-jp-mood");
      else document.documentElement.setAttribute("data-jp-mood", mood);
      wrap.querySelectorAll(".jp-mood-dot").forEach((dot) => {
        dot.setAttribute("aria-pressed", dot.dataset.mood === mood ? "true" : "false");
      });
      try {
        localStorage.setItem("jp_mood_v1", mood);
      } catch (e) {}
    };

    applyMood(savedMood);
    wrap.querySelectorAll(".jp-mood-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        applyMood(dot.dataset.mood);
        showToast(`✨ Ambiente: ${dot.title}`);
      });
    });
  }

  /* ---------- CERRAR MODALES CON ESCAPE ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (cmpOverlay && cmpOverlay.classList.contains("jp-open")) {
      cmpOverlay.classList.remove("jp-open");
    }
    if (rouletteOverlay && rouletteOverlay.classList.contains("jp-open")) {
      rouletteOverlay.classList.remove("jp-open");
    }
  });

  function boot() {
    initScrollChrome();
    initHeroCanvas();
    initBottle3D();
    initHeroExtras();
    initCatalogEnhancer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
