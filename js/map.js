const CDN = "https://web.poecdn.com/api/endgame-castles/Conquerors%20of%20Wraeclast";
const CELL = 128;
const PAD = 96;
const ORDER = ["Ezomyte", "Maraketh", "Karui"];
const FACTION = {
  Ezomyte: { color: "#e15b4a", art: "/img/ezomyte.png", stronghold: "River Keep", face: "center 8%" },
  Maraketh: { color: "#e4b15c", art: "/img/maraketh.png", stronghold: "Desert Rampart", face: "38% 14%" },
  Karui: { color: "#3cbf6e", art: "/img/karui.png", stronghold: "Island Stronghold", face: "42% 18%" }
};

const map = document.getElementById("map");
const world = document.getElementById("world");
const grid = document.getElementById("grid");
const links = document.getElementById("links");
const nodes = document.getElementById("nodes");
const legend = document.getElementById("legend");
const card = document.getElementById("card");
const tip = document.getElementById("tip");
const statusEl = document.getElementById("status");
const toast = document.getElementById("toast");
const updated = document.getElementById("updated");
const hits = document.getElementById("hits");
const readout = document.getElementById("readout");
const minimap = document.getElementById("minimap");
const q = document.getElementById("q");

const state = {
  castles: [],
  byIndex: new Map(),
  meta: null,
  minX: 0,
  maxX: 0,
  minY: 0,
  maxY: 0,
  worldW: 1,
  worldH: 1,
  scale: 1,
  tx: 0,
  ty: 0,
  factionsOn: new Set(ORDER),
  query: "",
  selected: null,
  drag: null,
  loaded: false
};

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function factionOf(name) {
  return FACTION[name] || { color: "#9aa6b4", art: "", stronghold: "", face: "center 18%" };
}

function colorOf(name) {
  return factionOf(name).color;
}

function relTime(iso) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return min === 1 ? "há 1 minuto" : "há " + min + " minutos";
  const h = Math.floor(min / 60);
  if (h < 24) return h === 1 ? "há 1 hora" : "há " + h + " horas";
  const d = Math.floor(h / 24);
  return d === 1 ? "há 1 dia" : "há " + d + " dias";
}

function absTime(iso) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function pinSize(commanders) {
  return 38 + Math.min(14, Math.log10(commanders + 1) * 7);
}

function queryMatch(c) {
  const query = state.query.trim().toLowerCase();
  if (!query) return true;
  if (/^\d+$/.test(query)) return String(c.index).startsWith(query);
  return c.account.toLowerCase().includes(query);
}

function visibleFaction(c) {
  return state.factionsOn.has(c.faction);
}

async function fetchData() {
  try {
    const direct = await fetch(CDN, { cache: "no-store" });
    if (!direct.ok) throw new Error("HTTP " + direct.status);
    return await direct.json();
  } catch (err) {
    const proxied = await fetch("/api/castles", { cache: "no-store" });
    if (!proxied.ok) throw err;
    return await proxied.json();
  }
}

async function load(initial) {
  document.getElementById("reload").disabled = true;
  try {
    const json = await fetchData();
    ingest(json, initial);
  } catch (err) {
    const msg = "Não foi possível ler a API.";
    if (state.castles.length) showToast(msg);
    else statusEl.textContent = msg + " Confira a conexão e recarregue.";
  } finally {
    document.getElementById("reload").disabled = false;
  }
}

function ingest(json, initial) {
  const list = Array.isArray(json.data) ? json.data : [];
  state.castles = list;
  state.byIndex = new Map(list.map((c) => [c.index, c]));
  state.meta = json.meta || null;
  if (!list.length) {
    statusEl.textContent = "A API não retornou castelos.";
    return;
  }
  state.minX = Math.min(...list.map((c) => c.block_x));
  state.maxX = Math.max(...list.map((c) => c.block_x));
  state.minY = Math.min(...list.map((c) => c.block_y));
  state.maxY = Math.max(...list.map((c) => c.block_y));
  state.worldW = PAD * 2 + (state.maxX - state.minX) * CELL;
  state.worldH = PAD * 2 + (state.maxY - state.minY) * CELL;
  for (const c of list) {
    c.pos = {
      x: PAD + (c.block_x - state.minX) * CELL,
      y: PAD + (state.maxY - c.block_y) * CELL
    };
  }
  world.style.width = state.worldW + "px";
  world.style.height = state.worldH + "px";
  drawGrid();
  renderMap();
  renderLegend();
  renderMeta();
  if (!state.loaded) {
    fit(state.castles);
    const hash = Number(location.hash.slice(1));
    if (location.hash && state.byIndex.has(hash)) select(hash, { zoom: false });
    state.loaded = true;
  } else if (state.selected != null && state.byIndex.has(state.selected)) {
    renderCard(state.byIndex.get(state.selected));
    markSelected();
  }
  statusEl.hidden = true;
}

function drawGrid() {
  const parts = [];
  for (let x = state.minX; x <= state.maxX; x++) {
    const px = PAD + (x - state.minX) * CELL;
    parts.push(`<line x1="${px}" y1="${PAD}" x2="${px}" y2="${state.worldH - PAD}"></line>`);
  }
  for (let y = state.minY; y <= state.maxY; y++) {
    const py = PAD + (state.maxY - y) * CELL;
    parts.push(`<line x1="${PAD}" y1="${py}" x2="${state.worldW - PAD}" y2="${py}"></line>`);
  }
  grid.setAttribute("width", state.worldW);
  grid.setAttribute("height", state.worldH);
  grid.innerHTML = parts.join("");
}

function renderMap() {
  const queryOn = state.query.trim().length > 0;
  let matchCount = 0;
  const nodeHtml = [];
  for (const c of state.castles) {
    const shown = visibleFaction(c);
    const hit = shown && queryMatch(c);
    if (hit && queryOn) matchCount++;
    const dim = queryOn && shown && !hit;
    const size = pinSize(c.commanders);
    const strength = Math.round((c.relative_strength || 0) * 100);
    const info = factionOf(c.faction);
    nodeHtml.push(
      `<button type="button" class="castle${shown ? "" : " off"}${dim ? " dim" : ""}" data-index="${c.index}" data-faction="${esc(c.faction)}" style="left:${c.pos.x}px;top:${c.pos.y}px;--d:${size}px;--s:${strength};--art:url('${info.art}');--face:${info.face}" aria-label="Castelo ${c.index}, ${esc(c.faction)}, ${esc(c.account)}"><span class="id">${c.index}</span></button>`
    );
  }
  nodes.innerHTML = nodeHtml.join("");

  const seen = new Set();
  const lineHtml = [];
  for (const c of state.castles) {
    for (const otherIndex of c.adjacent_castle_indices || []) {
      const a = Math.min(c.index, otherIndex);
      const b = Math.max(c.index, otherIndex);
      const key = a + "-" + b;
      if (seen.has(key)) continue;
      seen.add(key);
      const other = state.byIndex.get(otherIndex);
      if (!other) continue;
      if (!visibleFaction(c) || !visibleFaction(other)) continue;
      const same = c.faction === other.faction;
      const dim = queryOn && !queryMatch(c) && !queryMatch(other);
      lineHtml.push(
        `<line data-a="${a}" data-b="${b}" x1="${c.pos.x}" y1="${c.pos.y}" x2="${other.pos.x}" y2="${other.pos.y}" class="${same ? "same" : "diff"}${dim ? " dim" : ""}" style="stroke:${same ? colorOf(c.faction) : "#7d8b9c"}"></line>`
      );
    }
  }
  links.setAttribute("width", state.worldW);
  links.setAttribute("height", state.worldH);
  links.innerHTML = lineHtml.join("");
  hits.textContent = queryOn ? String(matchCount) : "";
  markSelected();
  apply();
}

function renderLegend() {
  const total = state.castles.length || 1;
  const counts = new Map();
  for (const c of state.castles) counts.set(c.faction, (counts.get(c.faction) || 0) + 1);
  const names = ORDER.filter((name) => counts.has(name)).concat([...counts.keys()].filter((name) => !ORDER.includes(name)));
  legend.innerHTML = names.map((name) => {
    const n = counts.get(name);
    const pct = Math.round((n / total) * 100);
    const on = state.factionsOn.has(name);
    const info = factionOf(name);
    return `<button type="button" class="chip${on ? "" : " off"}" data-faction="${esc(name)}" aria-pressed="${on}" style="--f:${info.color}"><img src="${info.art}" alt="" style="object-position:${info.face}"><span class="chip-copy"><b>${esc(name)}</b><small>${esc(info.stronghold)}</small><em>${n} castelos · ${pct}%</em></span></button>`;
  }).join("") + `<p class="league">Cada castelo aumenta a raridade da facção e abre os Hunting Grounds. Facções menores recebem mais.</p>`;
}

function renderMeta() {
  const when = state.meta && state.meta.last_update ? relTime(state.meta.last_update) : "agora";
  updated.textContent = state.castles.length + " castelos · atualizado " + when;
}

function markSelected() {
  for (const btn of nodes.querySelectorAll(".castle")) {
    btn.classList.toggle("selected", Number(btn.dataset.index) === state.selected);
  }
  for (const line of links.querySelectorAll("line")) {
    const a = Number(line.dataset.a);
    const b = Number(line.dataset.b);
    line.classList.toggle("hot", state.selected != null && (a === state.selected || b === state.selected));
  }
}

function renderCard(c) {
  const strength = Math.round((c.relative_strength || 0) * 100);
  const when = relTime(c.captured);
  const flags = Object.keys(c.flags || {}).filter((key) => c.flags[key]);
  const neighbors = (c.adjacent_castle_indices || [])
    .map((index) => state.byIndex.get(index))
    .filter(Boolean)
    .sort((a, b) => a.index - b.index);
  const info = factionOf(c.faction);
  card.hidden = false;
  card.style.setProperty("--f", info.color);
  card.innerHTML = `
    <header class="hero">
      <img src="${info.art}" alt="" style="object-position:${info.face}">
      <div>
        <p class="kicker">Castelo #${c.index}</p>
        <h2>${esc(c.faction)}</h2>
        <p class="hold">${esc(info.stronghold)}</p>
      </div>
      <button class="x" type="button" data-close aria-label="Fechar">×</button>
    </header>
    ${flags.length ? `<p class="flags">${flags.map(esc).join(" · ")}</p>` : ""}
    <p class="row account"><span><span class="label">Conta</span><strong>${esc(c.account)}</strong></span><button class="copy" type="button" data-copy>Copiar</button></p>
    <p class="row"><span class="label">Capturado</span>${esc(when)} · ${esc(absTime(c.captured))}</p>
    <div class="stats">
      <div class="stat"><span class="label">Força</span><b>${strength}%</b><div class="bar"><i style="--s:${strength}"></i></div></div>
      <div class="stat"><span class="label">Comandantes</span><b>${c.commanders.toLocaleString("pt-BR")}</b></div>
    </div>
    <p class="row" style="margin-top:10px"><span class="label">Posição</span>bloco ${c.block_x}, ${c.block_y}</p>
    <div class="row"><span class="label">Vizinhos</span><div class="neighbors">${neighbors.map((n) => {
      const near = factionOf(n.faction);
      return `<button type="button" data-goto="${n.index}" style="--f:${near.color}"><img src="${near.art}" alt="" style="object-position:${near.face}">#${n.index}</button>`;
    }).join("") || "—"}</div></div>
  `;
}

function clearSelection() {
  state.selected = null;
  card.hidden = true;
  markSelected();
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
}

function center(c) {
  state.tx = map.clientWidth / 2 - c.pos.x * state.scale;
  state.ty = map.clientHeight / 2 - c.pos.y * state.scale;
  apply();
}

function select(index, opts) {
  const c = state.byIndex.get(index);
  if (!c) return;
  const options = opts || {};
  state.selected = index;
  if (options.zoom && state.scale < 0.75) state.scale = 0.75;
  renderCard(c);
  markSelected();
  center(c);
  if (!options.silentHash) history.replaceState(null, "", "#" + index);
}

function fit(list) {
  const items = (list || state.castles).filter(visibleFaction);
  if (!items.length) return;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of items) {
    minX = Math.min(minX, c.pos.x);
    minY = Math.min(minY, c.pos.y);
    maxX = Math.max(maxX, c.pos.x);
    maxY = Math.max(maxY, c.pos.y);
  }
  const vw = map.clientWidth;
  const vh = map.clientHeight;
  const bw = Math.max(CELL, maxX - minX);
  const bh = Math.max(CELL, maxY - minY);
  state.scale = clamp(Math.min((vw - 180) / bw, (vh - 180) / bh), 0.12, 2.2);
  state.tx = (vw - (minX + maxX) * state.scale) / 2;
  state.ty = (vh - (minY + maxY) * state.scale) / 2;
  apply();
}

function zoomAt(sx, sy, next) {
  next = clamp(next, 0.12, 2.8);
  const wx = (sx - state.tx) / state.scale;
  const wy = (sy - state.ty) / state.scale;
  state.scale = next;
  state.tx = sx - wx * state.scale;
  state.ty = sy - wy * state.scale;
  apply();
}

function apply() {
  world.style.transform = `translate(${state.tx}px, ${state.ty}px) scale(${state.scale})`;
  const visual = Math.min(1, 0.48 + state.scale * 0.85);
  world.style.setProperty("--pin", String(visual / state.scale));
  drawMini();
}

function drawMini() {
  const dpr = window.devicePixelRatio || 1;
  const w = minimap.clientWidth || 200;
  const h = minimap.clientHeight || 140;
  const pw = Math.floor(w * dpr);
  const ph = Math.floor(h * dpr);
  if (minimap.width !== pw || minimap.height !== ph) {
    minimap.width = pw;
    minimap.height = ph;
  }
  const ctx = minimap.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (!state.worldW) return;
  const sx = w / state.worldW;
  const sy = h / state.worldH;
  for (const c of state.castles) {
    if (!visibleFaction(c)) continue;
    ctx.fillStyle = colorOf(c.faction);
    ctx.beginPath();
    ctx.arc(c.pos.x * sx, c.pos.y * sy, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  const x0 = -state.tx / state.scale;
  const y0 = -state.ty / state.scale;
  ctx.strokeStyle = "#e7edf4";
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 * sx, y0 * sy, (map.clientWidth / state.scale) * sx, (map.clientHeight / state.scale) * sy);
}

function showTip(btn) {
  const c = state.byIndex.get(Number(btn.dataset.index));
  if (!c) return;
  const strength = Math.round((c.relative_strength || 0) * 100);
  const info = factionOf(c.faction);
  tip.style.setProperty("--f", info.color);
  tip.innerHTML = `<img src="${info.art}" alt="" style="object-position:${info.face}"><div><b>#${c.index} <em>${esc(c.faction)}</em></b><span class="hold">${esc(info.stronghold)}</span><br>${esc(c.account)}<br>${strength}% · ${c.commanders.toLocaleString("pt-BR")} comandantes</div>`;
  const rect = btn.getBoundingClientRect();
  tip.hidden = false;
  tip.style.left = rect.left + rect.width / 2 + "px";
  tip.style.top = rect.top + "px";
}

function hideTip() {
  tip.hidden = true;
}

function showToast(text) {
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 3200);
}

function pointToBlock(clientX, clientY) {
  const rect = map.getBoundingClientRect();
  const wx = (clientX - rect.left - state.tx) / state.scale;
  const wy = (clientY - rect.top - state.ty) / state.scale;
  const blockX = Math.round(state.minX + (wx - PAD) / CELL);
  const blockY = Math.round(state.maxY - (wy - PAD) / CELL);
  return { blockX, blockY };
}

map.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  if (e.target.closest(".side, .top, #card, .controls, #minimap, #status")) return;
  state.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: state.tx, ty: state.ty, moved: false };
});

map.addEventListener("pointermove", (e) => {
  if (state.drag && e.pointerId === state.drag.id) {
    const dx = e.clientX - state.drag.x;
    const dy = e.clientY - state.drag.y;
    if (!state.drag.moved && Math.hypot(dx, dy) > 5) {
      state.drag.moved = true;
      map.classList.add("dragging");
      map.setPointerCapture(e.pointerId);
      hideTip();
    }
    if (state.drag.moved) {
      state.tx = state.drag.tx + dx;
      state.ty = state.drag.ty + dy;
      apply();
    }
  }
  if (!state.loaded) return;
  const block = pointToBlock(e.clientX, e.clientY);
  readout.textContent = "bloco " + block.blockX + ", " + block.blockY;
});

map.addEventListener("pointerup", (e) => {
  if (!state.drag || e.pointerId !== state.drag.id) return;
  if (state.drag.moved) state.suppressClick = true;
  state.drag = null;
  map.classList.remove("dragging");
  if (map.hasPointerCapture(e.pointerId)) map.releasePointerCapture(e.pointerId);
});

map.addEventListener("pointercancel", (e) => {
  if (!state.drag || e.pointerId !== state.drag.id) return;
  state.drag = null;
  map.classList.remove("dragging");
});

map.addEventListener("pointerleave", () => {
  if (!state.drag) readout.textContent = "Arraste para mover · scroll para zoom";
});

map.addEventListener("wheel", (e) => {
  e.preventDefault();
  const rect = map.getBoundingClientRect();
  const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
  zoomAt(e.clientX - rect.left, e.clientY - rect.top, state.scale * factor);
  hideTip();
}, { passive: false });

map.addEventListener("click", (e) => {
  if (state.suppressClick) {
    state.suppressClick = false;
    return;
  }
  if (e.target.closest(".side, .top, #card, .controls, #minimap")) return;
  const btn = e.target.closest(".castle");
  if (!btn || btn.classList.contains("off")) {
    clearSelection();
    return;
  }
  select(Number(btn.dataset.index), { zoom: true });
});

map.addEventListener("dblclick", (e) => {
  if (e.target.closest(".side, .top, #card, .controls, #minimap, .castle")) return;
  const rect = map.getBoundingClientRect();
  zoomAt(e.clientX - rect.left, e.clientY - rect.top, state.scale * 1.6);
});

nodes.addEventListener("pointerover", (e) => {
  const btn = e.target.closest(".castle");
  if (!btn || state.drag) return;
  showTip(btn);
});

nodes.addEventListener("pointerout", (e) => {
  if (e.target.closest(".castle")) hideTip();
});

legend.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  const name = chip.dataset.faction;
  if (state.factionsOn.has(name)) state.factionsOn.delete(name);
  else state.factionsOn.add(name);
  renderMap();
  renderLegend();
});

card.addEventListener("click", async (e) => {
  if (e.target.closest("[data-close]")) {
    clearSelection();
    return;
  }
  const goto = e.target.closest("[data-goto]");
  if (goto) {
    select(Number(goto.dataset.goto), { zoom: true });
    return;
  }
  if (e.target.closest("[data-copy]") && state.selected != null) {
    const castle = state.byIndex.get(state.selected);
    try {
      await navigator.clipboard.writeText(castle.account);
      e.target.textContent = "Copiado";
      setTimeout(() => { if (e.target.isConnected) e.target.textContent = "Copiar"; }, 1200);
    } catch (err) {
      showToast("Não foi possível copiar.");
    }
  }
});

q.addEventListener("input", () => {
  state.query = q.value;
  renderMap();
  const matches = state.castles.filter((c) => visibleFaction(c) && queryMatch(c));
  if (state.query.trim() && matches.length) fit(matches);
});

document.getElementById("reload").addEventListener("click", () => load(false));
document.getElementById("zin").addEventListener("click", () => zoomAt(map.clientWidth / 2, map.clientHeight / 2, state.scale * 1.25));
document.getElementById("zout").addEventListener("click", () => zoomAt(map.clientWidth / 2, map.clientHeight / 2, state.scale / 1.25));
document.getElementById("fit").addEventListener("click", () => fit(state.castles));

function miniJump(e) {
  const rect = minimap.getBoundingClientRect();
  const wx = ((e.clientX - rect.left) / rect.width) * state.worldW;
  const wy = ((e.clientY - rect.top) / rect.height) * state.worldH;
  state.tx = map.clientWidth / 2 - wx * state.scale;
  state.ty = map.clientHeight / 2 - wy * state.scale;
  apply();
}

minimap.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  minimap.setPointerCapture(e.pointerId);
  miniJump(e);
});
minimap.addEventListener("pointermove", (e) => {
  if (minimap.hasPointerCapture(e.pointerId)) miniJump(e);
});

window.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea")) {
    if (e.key === "Escape") e.target.blur();
    return;
  }
  const step = 70;
  if (e.key === "+" || e.key === "=") zoomAt(map.clientWidth / 2, map.clientHeight / 2, state.scale * 1.2);
  else if (e.key === "-" || e.key === "_") zoomAt(map.clientWidth / 2, map.clientHeight / 2, state.scale / 1.2);
  else if (e.key === "0") fit(state.castles);
  else if (e.key === "Escape") clearSelection();
  else if (e.key === "ArrowLeft") { state.tx += step; apply(); }
  else if (e.key === "ArrowRight") { state.tx -= step; apply(); }
  else if (e.key === "ArrowUp") { state.ty += step; apply(); }
  else if (e.key === "ArrowDown") { state.ty -= step; apply(); }
  else return;
  e.preventDefault();
});

window.addEventListener("resize", () => { if (state.loaded) drawMini(); });
window.addEventListener("hashchange", () => {
  const hash = Number(location.hash.slice(1));
  if (location.hash && state.byIndex.has(hash)) select(hash, { zoom: false, silentHash: true });
});

load(true);
setInterval(() => load(false), 60000);
