(() => {
  const VISION_URL = "http://127.0.0.1:8766";
  const POLL_MS = 320;

  let currentBlueNames = ["", "", ""];

  function getOrderTeams(blueFirst) {
    const f = blueFirst ? "blue" : "red";
    const s = f === "blue" ? "red" : "blue";
    return [f, s, s, f, f, s];
  }

  function decorateBlueNicknames(api) {
    const wrap = document.getElementById("blueSlots");
    if (!wrap) return;
    const cards = wrap.querySelectorAll(".slot-blue");
    const order = getOrderTeams(api.state.config.settings.bluePicksFirst);
    const blueIndices = [];
    order.forEach((team, idx) => {
      if (team === "blue") blueIndices.push(idx);
    });

    cards.forEach((card, r) => {
      const nick = (currentBlueNames[r] || "").trim();
      const idx = blueIndices[r];
      const hasPick = idx !== undefined && api.state.picks[idx] !== null;
      const nameEl = card.querySelector(".slot-name");
      const subEl = card.querySelector(".slot-sub");

      if (nick && !hasPick && nameEl) {
        nameEl.textContent = nick;
      }

      if (subEl) {
        let badge = subEl.querySelector(".vision-player-nick");
        if (nick && hasPick) {
          if (!badge) {
            badge = document.createElement("span");
            badge.className = "vision-player-nick";
            subEl.appendChild(badge);
          }
          if (badge.textContent !== nick) badge.textContent = nick;
        } else if (badge) {
          badge.remove();
        }
      }
    });
  }

  async function pushPlayerIdentity(api) {
    const tag = api.state.config?.playerTag || api.state.playerProfile?.tag || "";
    const name = api.state.playerProfile?.name || "";
    if (!name && !tag) return;
    try {
      await fetch(`${VISION_URL}/identity`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerTag: tag, playerName: name }),
      });
    } catch {}
  }

  function applyVisionState(st, prev, api, showToast) {
    let changed = false;

    // 1. Карта (и автоматический сброс при переходе на новую карту)
    if (st.mapId && st.mapId !== prev.mapId) {
      const m = (api.state.meta.maps || []).find((x) => x.id === st.mapId);
      if (m) {
        if (prev.mapId && prev.mapId !== st.mapId) {
          api.resetDraft();
        }
        api.selectMap(m);
        if (typeof api.showDetectedMap === "function") api.showDetectedMap(m);
        changed = true;
      }
    }

    // 2. Кто пикает первым (по монетке CB / CR или номерам слотов)
    let orderChanged = false;
    if (typeof st.bluePicksFirst === "boolean" && st.bluePicksFirst !== prev.bluePicksFirst) {
      api.state.config.settings.bluePicksFirst = st.bluePicksFirst;
      api.persistConfigQuiet();
      orderChanged = true;
      changed = true;
      showToast(st.bluePicksFirst ? "🔵 Первыми пикают СИНИЕ" : "🔴 Первыми пикают КРАСНЫЕ");
    }

    const order = getOrderTeams(api.state.config.settings.bluePicksFirst);
    const blueIndices = [];
    const redIndices = [];
    order.forEach((team, idx) => (team === "blue" ? blueIndices.push(idx) : redIndices.push(idx)));

    // 3. Мой слот (обновляется автоматически, в том числе после свапа с тиммейтом)
    if (
      typeof st.myBlueRow === "number" &&
      st.myBlueRow >= 0 &&
      st.myBlueRow < 3 &&
      (st.myBlueRow !== prev.myBlueRow || orderChanged)
    ) {
      const slotIdx = blueIndices[st.myBlueRow];
      if (slotIdx !== undefined && api.state.config.settings.mySlotIndex !== slotIdx) {
        api.state.config.settings.mySlotIndex = slotIdx;
        api.persistConfigQuiet();
        changed = true;
        if (typeof prev.myBlueRow === "number" && prev.myBlueRow !== st.myBlueRow) {
          showToast(`🔄 Свап: твой слот #${slotIdx + 1}`);
        }
      }
    }

    // 4. Ники синих игроков
    const nextNames = Array.isArray(st.blueNames) ? st.blueNames.slice(0, 3) : ["", "", ""];
    if (JSON.stringify(nextNames) !== JSON.stringify(currentBlueNames)) {
      currentBlueNames = nextNames;
      changed = true;
    }

    // 5. Баны (до 6 слотов — одинаковый бан от обеих команд сохраняется)
    const nextBans = (st.bans || []).filter(Boolean).slice(0, 6);
    const prevBansKey = JSON.stringify(prev.bans || []);
    const nextBansKey = JSON.stringify(nextBans);
    if (nextBansKey !== prevBansKey) {
      api.pushHistory();
      api.state.bans = nextBans;
      changed = true;
    }
    const banSet = new Set(api.state.bans);

    // 6. Пики (с защитой от дублей)
    const nextBlue = st.bluePicks || [null, null, null];
    const nextRed = st.redPicks || [null, null, null];
    const prevPicksKey = JSON.stringify([prev.bluePicks || [null, null, null], prev.redPicks || [null, null, null]]);
    const nextPicksKey = JSON.stringify([nextBlue, nextRed]);

    if (nextPicksKey !== prevPicksKey || orderChanged) {
      const used = new Set(banSet);
      const nextSlots = [null, null, null, null, null, null];
      for (let r = 0; r < 3; r++) {
        const bid = nextBlue[r] ?? null;
        if (bid && !used.has(bid) && blueIndices[r] !== undefined) {
          nextSlots[blueIndices[r]] = bid;
          used.add(bid);
        }
      }
      for (let c = 0; c < 3; c++) {
        const bid = nextRed[c] ?? null;
        if (bid && !used.has(bid) && redIndices[c] !== undefined) {
          nextSlots[redIndices[c]] = bid;
          used.add(bid);
        }
      }
      api.state.picks = nextSlots;
      changed = true;
    }

    // 7. Фаза и активный слот
    const hasAnyPick = api.state.picks.some((p) => p !== null);
    if (st.phase && st.phase !== prev.phase) {
      api.state.phase = hasAnyPick ? "picks" : st.phase;
      changed = true;
    } else if (hasAnyPick && api.state.phase !== "picks") {
      api.state.phase = "picks";
      changed = true;
    }

    if (changed) {
      if (api.state.phase === "picks") {
        api.state.activeSlot = api.state.picks.findIndex((p) => p === null);
      } else {
        api.state.activeSlot = 0;
      }
      api.renderAll();
      decorateBlueNicknames(api);
    }
  }

  function mountVisionWidget() {
    const api = window.BS_DRAFT;
    if (!api) return;

    const style = document.createElement("style");
    style.textContent = `
      .vision-widget {
        position: fixed;
        right: 72px;
        bottom: 14px;
        z-index: 300;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .vision-btn {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        border: 2px solid #3c548a;
        background: #142240;
        color: #98a9cf;
        font-size: 20px;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: border-color 0.2s, background 0.2s, color 0.2s;
      }
      .vision-btn.online {
        border-color: #2d8bff;
        color: #f1f5ff;
      }
      .vision-btn.tracking {
        background: #11442c;
        border-color: #32d583;
        color: #ffffff;
        box-shadow: 0 0 14px rgba(50, 213, 131, 0.55);
      }
      .vision-btn.paused {
        background: #3d2c12;
        border-color: #f59220;
        color: #facc15;
      }
      .vision-preview-btn {
        height: 30px;
        padding: 0 9px;
        border-radius: 15px;
        border: 1px solid #3c548a;
        background: rgba(12, 18, 34, 0.92);
        color: #cfe0ff;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
        display: none;
      }
      .vision-preview-btn.show { display: inline-flex; align-items: center; }
      .vision-toast {
        max-width: 280px;
        background: rgba(12, 18, 34, 0.94);
        border: 1px solid #32d583;
        color: #f1f5ff;
        font-size: 12px;
        font-weight: 700;
        padding: 6px 10px;
        border-radius: 8px;
        display: none;
      }
      .vision-toast.show { display: block; }
      .vision-player-nick {
        color: #cfe0ff;
        opacity: 0.85;
        font-size: 11px;
        max-width: 96px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `;
    document.head.appendChild(style);

    const wrap = document.createElement("div");
    wrap.className = "vision-widget";

    const toast = document.createElement("div");
    toast.className = "vision-toast";

    const previewBtn = document.createElement("button");
    previewBtn.className = "vision-preview-btn";
    previewBtn.textContent = "CV";
    previewBtn.title = "Открыть живое превью рамок";
    previewBtn.onclick = () => window.open(`${VISION_URL}/debug`, "_blank");

    const btn = document.createElement("button");
    btn.className = "vision-btn";
    btn.textContent = "👁";
    btn.title = "Компьютерное зрение (клик — пауза/возобновить)";

    wrap.append(toast, previewBtn, btn);
    document.body.appendChild(wrap);

    const blueSlotsEl = document.getElementById("blueSlots");
    if (blueSlotsEl) {
      let decorating = false;
      const obs = new MutationObserver(() => {
        if (decorating) return;
        decorating = true;
        try {
          decorateBlueNicknames(api);
        } finally {
          decorating = false;
        }
      });
      obs.observe(blueSlotsEl, { childList: true });
    }

    let toastTimer = null;
    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
    }

    let online = false;
    let paused = false;
    let lastRevision = -1;
    let lastIdentityKey = "";
    let prevState = {};

    btn.onclick = () => {
      if (!online) {
        showToast("Запусти модуль зрения в лаунчере");
        return;
      }
      paused = !paused;
      btn.classList.toggle("paused", paused);
      showToast(paused ? "⏸ Авто-зрение на паузе" : "▶ Авто-зрение включено");
      if (!paused) {
        lastRevision = -1;
      }
    };

    setInterval(async () => {
      try {
        const resp = await fetch(`${VISION_URL}/state`, { cache: "no-store" });
        if (!resp.ok) throw new Error("bad status");
        const st = await resp.json();

        const idKey = `${api.state.config?.playerTag || ""}|${api.state.playerProfile?.name || ""}`;
        if (!online) {
          online = true;
          btn.classList.add("online");
          previewBtn.classList.add("show");
          showToast("👁 Зрение подключено");
          lastIdentityKey = "";
        }
        if (idKey !== lastIdentityKey && (api.state.playerProfile?.name || api.state.config?.playerTag)) {
          lastIdentityKey = idKey;
          pushPlayerIdentity(api);
        }

        btn.classList.toggle("tracking", !!st.inDraft && !paused);
        btn.classList.toggle("paused", paused);

        if (!paused && st.inDraft && st.revision !== lastRevision) {
          lastRevision = st.revision;
          applyVisionState(st, prevState, api, showToast);
          prevState = {
            mapId: st.mapId,
            phase: st.phase,
            bluePicksFirst: st.bluePicksFirst,
            myBlueRow: st.myBlueRow,
            blueNames: [...(st.blueNames || ["", "", ""])],
            bluePicks: [...(st.bluePicks || [null, null, null])],
            redPicks: [...(st.redPicks || [null, null, null])],
            bans: [...(st.bans || [])],
          };
        } else if (!st.inDraft && (prevState.mapId || currentBlueNames.some(Boolean))) {
          prevState = {};
          currentBlueNames = ["", "", ""];
          lastRevision = -1;
          decorateBlueNicknames(api);
        }
      } catch {
        if (online) {
          online = false;
          btn.classList.remove("online", "tracking", "paused");
          previewBtn.classList.remove("show");
          lastRevision = -1;
          prevState = {};
        }
      }
    }, POLL_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(mountVisionWidget, 350));
  } else {
    setTimeout(mountVisionWidget, 350);
  }
})();