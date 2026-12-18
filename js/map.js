const CDN = "https://web.poecdn.com/api/endgame-castles/Conquerors%20of%20Wraeclast";
const CELL = 128;
const PAD = 96;
const ORDER = ["Ezomyte", "Maraketh", "Karui"];
const FACTION = {
  Ezomyte: { color: "#3d8fd4", art: "/img/ezomyte.png", stronghold: "River Keep", face: "center 8%" },
  Maraketh: { color: "#e4b15c", art: "/img/maraketh.png", stronghold: "Desert Rampart", face: "38% 14%" },
  Karui: { color: "#3cbf6e", art: "/img/karui.png", stronghold: "Island Stronghold", face: "42% 18%" }
};

const I18N = {
  pt: {
    docTitle: "Castelos — Conquerors of Wraeclast",
    title: "Castelos",
    search: "Buscar conta ou nº do castelo",
    searchLabel: "Buscar conta ou número do castelo",
    refresh: "Atualizar",
    zoomIn: "Aproximar",
    zoomOut: "Afastar",
    fit: "Ver mapa inteiro",
    minimap: "Minimapa",
    loading: "Carregando castelos…",
    hint: "Arraste para mover · scroll para zoom",
    block: "bloco",
    castles: "castelos",
    castleOne: "castelo",
    updated: "atualizado",
    now: "agora",
    league: "Cada castelo aumenta a raridade da facção e abre os Hunting Grounds. Facções menores recebem mais.",
    border: "Fronteira do território",
    frontLine: "Linha de frente",
    underAttack: "Sob ataque",
    castle: "Castelo",
    close: "Fechar",
    account: "Conta",
    copy: "Copiar",
    copied: "Copiado",
    captured: "Capturado",
    strength: "Força",
    commanders: "Comandantes",
    position: "Posição",
    neighbors: "Vizinhos",
    apiFail: "Não foi possível ler a API.",
    apiFailMore: " Confira a conexão e recarregue.",
    empty: "A API não retornou castelos.",
    copyFail: "Não foi possível copiar.",
    lang: "Idioma",
    showMap: "Mostrar no mapa",
    hideMap: "Esconder no mapa",
    avgStrength: "Força média",
    avgCommanders: "Média por castelo",
    frontCastles: "Na linha de frente",
    holders: "Contas",
    tabFaction: "Facção",
    tabLords: "War Lords",
    tabTroops: "Tropas",
    pressure: "Pressão na fronteira",
    strongest: "Castelo mais forte",
    latest: "Captura mais recente",
    contacts: "contatos",
    min1: "há 1 minuto",
    minN: "há {n} minutos",
    hour1: "há 1 hora",
    hourN: "há {n} horas",
    day1: "há 1 dia",
    dayN: "há {n} dias",
    control: "Controle do atlas",
    shape: "Forma do território",
    circles: "Círculos",
    hexes: "Hexágonos",
    locale: "pt-BR"
  },
  en: {
    docTitle: "Castles — Conquerors of Wraeclast",
    title: "Castles",
    search: "Search account or castle number",
    searchLabel: "Search account or castle number",
    refresh: "Refresh",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fit: "Fit map",
    minimap: "Minimap",
    loading: "Loading castles…",
    hint: "Drag to pan · scroll to zoom",
    block: "block",
    castles: "castles",
    castleOne: "castle",
    updated: "updated",
    now: "just now",
    league: "Each castle raises that faction's item rarity and opens the Hunting Grounds. Smaller factions gain more.",
    border: "Territory border",
    frontLine: "Front line",
    underAttack: "Under attack",
    castle: "Castle",
    close: "Close",
    account: "Account",
    copy: "Copy",
    copied: "Copied",
    captured: "Captured",
    strength: "Strength",
    commanders: "Commanders",
    position: "Position",
    neighbors: "Neighbors",
    apiFail: "Could not read the API.",
    apiFailMore: " Check the connection and reload.",
    empty: "The API returned no castles.",
    copyFail: "Could not copy.",
    lang: "Language",
    showMap: "Show on map",
    hideMap: "Hide on map",
    avgStrength: "Average strength",
    avgCommanders: "Average per castle",
    frontCastles: "On the front line",
    holders: "Accounts",
    tabFaction: "Faction",
    tabLords: "War Lords",
    tabTroops: "Troops",
    pressure: "Border pressure",
    strongest: "Strongest castle",
    latest: "Latest capture",
    contacts: "contacts",
    min1: "1 minute ago",
    minN: "{n} minutes ago",
    hour1: "1 hour ago",
    hourN: "{n} hours ago",
    day1: "1 day ago",
    dayN: "{n} days ago",
    control: "Control of the atlas",
    shape: "Territory shape",
    circles: "Circles",
    hexes: "Hexes",
    locale: "en-US"
  }
};

let lang = localStorage.getItem("poe-lang") === "en" ? "en" : "pt";

function t(key) {
  return I18N[lang][key] || key;
}

const ZONE_SIDES = 28;

const map = document.getElementById("map");
const world = document.getElementById("world");
const grid = document.getElementById("grid");
const zones = document.getElementById("zones");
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
  faction: null,
  factionTab: "faction",
  drag: null,
  loaded: false,
  shape: localStorage.getItem("poe-shape") === "hex" ? "hex" : "blob"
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
  if (min < 1) return t("now");
  if (min < 60) return (min === 1 ? t("min1") : t("minN")).replace("{n}", min);
  const h = Math.floor(min / 60);
  if (h < 24) return (h === 1 ? t("hour1") : t("hourN")).replace("{n}", h);
  const d = Math.floor(h / 24);
  return (d === 1 ? t("day1") : t("dayN")).replace("{n}", d);
}

function absTime(iso) {
  return new Date(iso).toLocaleString(t("locale"), { dateStyle: "short", timeStyle: "short" });
}

function touchesEnemy(c) {
  return (c.adjacent_castle_indices || []).some((id) => {
    const other = state.byIndex.get(id);
    return other && other.faction !== c.faction;
  });
}

function onFront(c) {
  return (c.adjacent_castle_indices || []).some((id) => {
    const other = state.byIndex.get(id);
    return other && other.faction !== c.faction && visibleFaction(other);
  });
}

function compactNum(n) {
  const v = n || 0;
  if (v < 1000) return v.toLocaleString(t("locale"));
  const k = v / 1000;
  const text = k >= 100 ? String(Math.round(k)) : (Math.round(k * 10) / 10).toFixed(1).replace(/\.0$/, "");
  return text + "K";
}

function underAttack(c) {
  return Object.values(c.flags || {}).some(Boolean);
}

function pinSize(commanders) {
  return 38 + Math.min(14, Math.log10(commanders + 1) * 7);
}

function troopHalo(commanders) {
  const n = commanders || 0;
  if (n <= 0) return 0;
  return Math.round(Math.min(84, 12 + Math.sqrt(n) * 2));
}

function strengthColor(pct) {
  if (pct >= 70) return "#e6c98a";
  if (pct >= 40) return "#e0a04a";
  return "#d64545";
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
    const msg = t("apiFail");
    if (state.castles.length) showToast(msg);
    else statusEl.textContent = msg + t("apiFailMore");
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
    statusEl.textContent = t("empty");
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
  if (state.faction) renderFaction(state.faction);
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
  const haloHtml = [];
  for (const c of state.castles) {
    const shown = visibleFaction(c);
    const hit = shown && queryMatch(c);
    if (hit && queryOn) matchCount++;
    const dim = queryOn && shown && !hit;
    const size = pinSize(c.commanders);
    const strength = Math.round((c.relative_strength || 0) * 100);
    const ring = Math.max(6, strength);
    const halo = troopHalo(c.commanders);
    const info = factionOf(c.faction);
    const front = shown && onFront(c);
    const attack = underAttack(c);
    if (shown && halo) haloHtml.push(`<span class="halo${dim ? " dim" : ""}" data-faction="${esc(c.faction)}" style="left:${c.pos.x}px;top:${c.pos.y}px;--d:${size}px;--halo:${halo}px"></span>`);
    nodeHtml.push(
      `<button type="button" class="castle${shown ? "" : " off"}${dim ? " dim" : ""}${front ? " front" : ""}${attack ? " attack" : ""}" data-index="${c.index}" data-faction="${esc(c.faction)}" style="left:${c.pos.x}px;top:${c.pos.y}px;--d:${size}px;--s:${ring};--sc:${strengthColor(strength)};--art:url('${info.art}');--face:${info.face}" aria-label="${t("castle")} ${c.index}, ${esc(c.faction)}, ${esc(c.account)}${attack ? ", " + t("underAttack") : ""}"><span class="id">${c.index}</span>${attack ? `<i class="fa-solid fa-flag attack-flag" aria-hidden="true"></i>` : ""}</button>`
    );
  }
  nodes.innerHTML = haloHtml.join("") + nodeHtml.join("");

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
  renderZones();
  hits.textContent = queryOn ? String(matchCount) : "";
  markSelected();
  apply();
}

function zoneRadius(c) {
  let radius = CELL * 0.75;
  for (const id of c.adjacent_castle_indices || []) {
    const other = state.byIndex.get(id);
    if (!other) continue;
    radius = Math.max(radius, Math.hypot(c.pos.x - other.pos.x, c.pos.y - other.pos.y) * 0.51);
  }
  return radius;
}

function circlePoly(x, y, radius) {
  const poly = [];
  for (let i = 0; i < ZONE_SIDES; i++) {
    const a = (Math.PI * 2 * i) / ZONE_SIDES;
    poly.push({ x: x + Math.cos(a) * radius, y: y + Math.sin(a) * radius });
  }
  return poly;
}

function clipHalf(poly, mx, my, dx, dy) {
  const out = [];
  const eps = 0.4;
  const side = (p) => (p.x - mx) * dx + (p.y - my) * dy;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    const ain = sa <= eps;
    const bin = sb <= eps;
    if (ain && bin) {
      out.push(b);
      continue;
    }
    const den = sa - sb;
    let hit = null;
    if (Math.abs(den) > 1e-6) {
      const k = sa / den;
      if (k >= -0.001 && k <= 1.001) hit = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
    if (ain && !bin && hit) out.push(hit);
    else if (!ain && bin) {
      if (hit) out.push(hit);
      out.push(b);
    }
  }
  return out;
}

function edgeMate(castle, mx, my, radius) {
  let best = null;
  let bestD = 8;
  for (const other of state.castles) {
    if (other.index === castle.index || !visibleFaction(other)) continue;
    const dx = other.pos.x - castle.pos.x;
    const dy = other.pos.y - castle.pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1 || dist > radius + zoneRadius(other) + 12) continue;
    const px = (castle.pos.x + other.pos.x) / 2;
    const py = (castle.pos.y + other.pos.y) / 2;
    const lineDist = Math.abs((mx - px) * dx + (my - py) * dy) / dist;
    if (lineDist < bestD) {
      bestD = lineDist;
      best = other;
    }
  }
  return best;
}

function renderZones() {
  if (state.shape === "hex") renderHexZones();
  else renderBlobZones();
}

function renderBlobZones() {
  const fills = [];
  const inners = [];
  const rims = [];
  const fronts = [];
  const queryOn = state.query.trim().length > 0;
  for (const c of state.castles) {
    if (!visibleFaction(c)) continue;
    const radius = zoneRadius(c);
    let poly = circlePoly(c.pos.x, c.pos.y, radius);
    for (const other of state.castles) {
      if (other.index === c.index || !visibleFaction(other)) continue;
      const dx = other.pos.x - c.pos.x;
      const dy = other.pos.y - c.pos.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1 || dist > radius + zoneRadius(other) + 8) continue;
      poly = clipHalf(poly, (c.pos.x + other.pos.x) / 2, (c.pos.y + other.pos.y) / 2, dx, dy);
      if (poly.length < 3) break;
    }
    if (poly.length < 3) continue;
    const dim = queryOn && !queryMatch(c);
    const color = colorOf(c.faction);
    const pts = poly.map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ");
    fills.push(`<polygon class="cell${dim ? " dim" : ""}" points="${pts}" fill="${color}" fill-opacity="0.42"></polygon>`);
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const other = edgeMate(c, (a.x + b.x) / 2, (a.y + b.y) / 2, radius);
      if (other && c.index > other.index) continue;
      const kind = !other ? "rim" : other.faction === c.faction ? "inner" : "front-edge";
      const bucket = kind === "front-edge" ? fronts : kind === "inner" ? inners : rims;
      bucket.push(`<line class="${kind}${dim ? " dim" : ""}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" style="--c:${color}"></line>`);
    }
  }
  zones.setAttribute("width", state.worldW);
  zones.setAttribute("height", state.worldH);
  zones.innerHTML = fills.join("") + inners.join("") + rims.join("") + fronts.join("");
}

function renderHexZones() {
  const size = 34;
  const width = Math.sqrt(3) * size;
  const height = size * 1.5;
  const visible = state.castles.filter(visibleFaction);
  const radii = new Map(visible.map((c) => [c.index, zoneRadius(c)]));
  const queryOn = state.query.trim().length > 0;
  const cells = new Map();
  const r0 = Math.floor(-size / height) - 1;
  const r1 = Math.ceil((state.worldH + size) / height) + 1;
  for (let r = r0; r <= r1; r++) {
    const q0 = Math.floor(-size / width - r / 2) - 1;
    const q1 = Math.ceil((state.worldW + size) / width - r / 2) + 1;
    for (let q = q0; q <= q1; q++) {
      const cx = width * (q + r / 2);
      const cy = height * r;
      let owner = null;
      let best = Infinity;
      for (const castle of visible) {
        const d = Math.hypot(cx - castle.pos.x, cy - castle.pos.y);
        if (d < best) {
          best = d;
          owner = castle;
        }
      }
      if (!owner || best > radii.get(owner.index)) continue;
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 3 * i - Math.PI / 2;
        pts.push({ x: cx + size * Math.cos(a), y: cy + size * Math.sin(a) });
      }
      cells.set(q + "," + r, {
        q, r, cx, cy, pts,
        faction: owner.faction,
        color: colorOf(owner.faction),
        dim: queryOn && !queryMatch(owner)
      });
    }
  }
  const dirs = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const fills = [];
  const rims = [];
  const fronts = [];
  const reach = size * 1.05;
  for (const cell of cells.values()) {
    fills.push(`<polygon class="hex${cell.dim ? " dim" : ""}" points="${cell.pts.map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ")}" fill="${cell.color}" style="--c:${cell.color}"></polygon>`);
    const mates = [];
    for (const [dq, dr] of dirs) {
      const mate = cells.get((cell.q + dq) + "," + (cell.r + dr));
      if (mate) mates.push(mate);
    }
    for (let i = 0; i < 6; i++) {
      const a = cell.pts[i];
      const b = cell.pts[(i + 1) % 6];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      let mate = null;
      let bestD = reach;
      for (const other of mates) {
        const d = Math.hypot(mx - other.cx, my - other.cy);
        if (d < bestD) {
          bestD = d;
          mate = other;
        }
      }
      if (mate && mate.faction === cell.faction) continue;
      if (mate && (cell.q < mate.q || (cell.q === mate.q && cell.r < mate.r))) continue;
      const edgeDim = cell.dim && (!mate || mate.dim) ? " dim" : "";
      const bucket = mate ? fronts : rims;
      bucket.push(`<line class="${mate ? "hex-front" : "hex-rim"}${edgeDim}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" style="--c:${cell.color}"></line>`);
    }
  }
  zones.setAttribute("width", state.worldW);
  zones.setAttribute("height", state.worldH);
  zones.innerHTML = fills.join("") + rims.join("") + fronts.join("");
}

function renderLegend() {
  const total = state.castles.length || 1;
  const buckets = new Map();
  for (const c of state.castles) {
    let row = buckets.get(c.faction);
    if (!row) {
      row = { n: 0, commanders: 0, strength: 0, front: 0, accounts: new Set() };
      buckets.set(c.faction, row);
    }
    row.n += 1;
    row.commanders += c.commanders || 0;
    row.strength += c.relative_strength || 0;
    if (touchesEnemy(c)) row.front += 1;
    if (c.account) row.accounts.add(c.account);
  }
  const names = ORDER.filter((name) => buckets.has(name)).concat([...buckets.keys()].filter((name) => !ORDER.includes(name)));
  const romans = ["I", "II", "III", "IV", "V"];
  const rankOf = new Map([...names].sort((a, b) => buckets.get(b).n - buckets.get(a).n).map((name, i) => [name, romans[i] || String(i + 1)]));
  legend.innerHTML = names.map((name) => {
    const row = buckets.get(name);
    const pct = Math.round((row.n / total) * 100);
    const avg = row.n ? Math.round(row.strength / row.n * 100) : 0;
    const on = state.factionsOn.has(name);
    const info = factionOf(name);
    const eye = on ? "fa-eye" : "fa-eye-slash";
    return `<div class="chip${on ? "" : " off"}" data-faction="${esc(name)}" role="button" tabindex="0" style="--f:${info.color}"><img src="${info.art}" alt="" style="object-position:${info.face}"><span class="chip-copy"><span class="chip-name"><i class="rank">${rankOf.get(name)}</i><b>${esc(name)}</b></span><small>${esc(info.stronghold)}</small><span class="chip-power"><strong>${row.n}</strong><i class="fa-solid fa-chess-rook" aria-hidden="true"></i><em>${pct}%</em></span></span><span class="chip-stats"><span title="${esc(t("commanders"))}"><i class="fa-solid fa-users" aria-hidden="true"></i>${compactNum(row.commanders)}</span><span title="${esc(t("avgStrength"))}"><i class="fa-solid fa-bolt" aria-hidden="true"></i>${avg}%</span><span title="${esc(t("frontLine"))}"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i>${row.front}</span><span title="${esc(t("tabLords"))}"><i class="fa-solid fa-crown" aria-hidden="true"></i>${row.accounts.size}</span></span><button type="button" class="eye" data-eye="${esc(name)}" aria-pressed="${on}" aria-label="${on ? t("hideMap") : t("showMap")}"><i class="fa-solid ${eye}" aria-hidden="true"></i></button></div>`;
  }).join("") + `<div class="atlas"><span>${esc(t("control"))}</span><span class="atlas-bar">${names.map((name) => {
    const pct = buckets.get(name).n / total * 100;
    return `<i style="width:${pct}%;background:${factionOf(name).color}" title="${esc(name)} ${Math.round(pct)}%"></i>`;
  }).join("")}</span></div><p class="key"><span><i></i>${esc(t("border"))}</span><span><i class="front"></i>${esc(t("frontLine"))}</span><span><b class="atk"></b>${esc(t("underAttack"))}</span></p><p class="league">${esc(t("league"))}</p>`;
}

function openFaction(name) {
  if (state.faction !== name) state.factionTab = "faction";
  state.faction = name;
  renderFaction(name);
}

function closeFaction() {
  state.faction = null;
  document.getElementById("faction-modal").hidden = true;
}

function renderFaction(name) {
  const modal = document.getElementById("faction-modal");
  const sheet = modal.querySelector(".sheet");
  const list = state.castles.filter((c) => c.faction === name);
  if (!list.length) {
    closeFaction();
    return;
  }
  const info = factionOf(name);
  const total = state.castles.length || 1;
  const allCmd = state.castles.reduce((sum, c) => sum + (c.commanders || 0), 0) || 1;
  const commanders = list.reduce((sum, c) => sum + (c.commanders || 0), 0);
  const avgStr = Math.round(list.reduce((sum, c) => sum + (c.relative_strength || 0), 0) / list.length * 100);
  const avgCmd = Math.round(commanders / list.length);
  const front = list.filter(onFront);
  const strongest = list.reduce((best, c) => (c.relative_strength || 0) > (best.relative_strength || 0) ? c : best, list[0]);
  const latest = list.reduce((best, c) => new Date(c.captured) > new Date(best.captured) ? c : best, list[0]);
  const holders = new Map();
  for (const c of list) {
    const row = holders.get(c.account) || { account: c.account, castles: 0, commanders: 0 };
    row.castles += 1;
    row.commanders += c.commanders || 0;
    holders.set(c.account, row);
  }
  const lords = [...holders.values()].sort((a, b) => b.castles - a.castles || b.commanders - a.commanders);
  const troops = [...list].sort((a, b) => (b.commanders || 0) - (a.commanders || 0) || a.index - b.index);
  const pressure = new Map();
  for (const c of list) {
    for (const id of c.adjacent_castle_indices || []) {
      const other = state.byIndex.get(id);
      if (!other || other.faction === name) continue;
      pressure.set(other.faction, (pressure.get(other.faction) || 0) + 1);
    }
  }
  const foes = [...pressure.entries()].sort((a, b) => b[1] - a[1]);
  modal.hidden = false;
  modal.style.setProperty("--f", info.color);
  const tab = state.factionTab || "faction";
  const factionPane = `
    <div class="stats">
      <div class="stat"><span class="label">${t("commanders")}</span><b>${commanders.toLocaleString(t("locale"))}</b><small>${Math.round(commanders / allCmd * 100)}%</small></div>
      <div class="stat"><span class="label">${t("avgCommanders")}</span><b>${avgCmd.toLocaleString(t("locale"))}</b></div>
      <div class="stat"><span class="label">${t("avgStrength")}</span><b>${avgStr}%</b><div class="bar"><i style="--s:${avgStr}"></i></div></div>
      <div class="stat"><span class="label">${t("frontCastles")}</span><b>${front.length}</b><small>${Math.round(front.length / list.length * 100)}%</small></div>
    </div>
    <p class="label">${t("pressure")}</p>
    <div class="pressure">${foes.map(([foe, n]) => {
      const near = factionOf(foe);
      return `<span style="--f:${near.color}"><b>${esc(foe)}</b><em>${n} ${t("contacts")}</em></span>`;
    }).join("") || "—"}</div>
    <p class="label">${t("strongest")}</p>
    <button type="button" class="pick" data-goto="${strongest.index}"><b>#${strongest.index}</b><span>${Math.round((strongest.relative_strength || 0) * 100)}% · ${strongest.commanders.toLocaleString(t("locale"))} ${t("commanders").toLowerCase()}</span></button>
    <p class="label">${t("latest")}</p>
    <button type="button" class="pick" data-goto="${latest.index}"><b>#${latest.index}</b><span>${esc(relTime(latest.captured))} · ${esc(latest.account)}</span></button>
  `;
  const lordsPane = `<div class="troops">${lords.map((row) => `<div class="pick troop"><b>${row.castles}</b><span>${esc(row.account)}</span><em>${row.commanders.toLocaleString(t("locale"))}</em></div>`).join("")}</div>`;
  const troopsPane = `<div class="troops">${troops.map((c) => `<button type="button" class="pick troop" data-goto="${c.index}"><b>#${c.index}</b><span>${esc(c.account)}</span><em>${(c.commanders || 0).toLocaleString(t("locale"))}</em></button>`).join("")}</div>`;
  sheet.innerHTML = `
    <header class="hero">
      <img src="${info.art}" alt="" style="object-position:${info.face}">
      <div>
        <p class="kicker">${list.length} ${t("castles")} · ${Math.round(list.length / total * 100)}%</p>
        <h2>${esc(name)}</h2>
        <p class="hold">${esc(info.stronghold)}</p>
      </div>
      <button class="x" type="button" data-close-faction aria-label="${t("close")}">×</button>
    </header>
    <div class="tabs" role="tablist">
      <button type="button" role="tab" data-tab="faction" aria-selected="${tab === "faction"}" class="${tab === "faction" ? "on" : ""}">${t("tabFaction")}</button>
      <button type="button" role="tab" data-tab="lords" aria-selected="${tab === "lords"}" class="${tab === "lords" ? "on" : ""}">${t("tabLords")}</button>
      <button type="button" role="tab" data-tab="troops" aria-selected="${tab === "troops"}" class="${tab === "troops" ? "on" : ""}">${t("tabTroops")}</button>
    </div>
    ${tab === "lords" ? lordsPane : tab === "troops" ? troopsPane : factionPane}
  `;
}

function renderMeta() {
  const when = state.meta && state.meta.last_update ? relTime(state.meta.last_update) : t("now");
  updated.textContent = state.castles.length + " " + t("castles") + " · " + t("updated") + " " + when;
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
  const front = onFront(c);
  card.innerHTML = `
    <header class="hero">
      <img src="${info.art}" alt="" style="object-position:${info.face}">
      <div>
        <p class="kicker">${t("castle")} #${c.index}</p>
        <h2>${esc(c.faction)}</h2>
        <p class="hold">${esc(info.stronghold)}</p>
      </div>
      <button class="x" type="button" data-close aria-label="${t("close")}">×</button>
    </header>
    ${front ? `<p class="frontline">${esc(t("frontLine"))}</p>` : ""}
    ${underAttack(c) ? `<p class="under-attack"><i class="fa-solid fa-flag" aria-hidden="true"></i> ${esc(t("underAttack"))}</p>` : ""}
    ${flags.length ? `<p class="flags">${flags.map(esc).join(" · ")}</p>` : ""}
    <p class="row account"><span><span class="label">${t("account")}</span><strong>${esc(c.account)}</strong></span><button class="copy" type="button" data-copy>${t("copy")}</button></p>
    <p class="row"><span class="label">${t("captured")}</span>${esc(when)} · ${esc(absTime(c.captured))}</p>
    <div class="stats">
      <div class="stat"><span class="label">${t("strength")}</span><b>${strength}%</b><div class="bar"><i style="--s:${strength};--sc:${strengthColor(strength)}"></i></div></div>
      <div class="stat"><span class="label">${t("commanders")}</span><b>${c.commanders.toLocaleString(t("locale"))}</b></div>
    </div>
    <p class="row" style="margin-top:10px"><span class="label">${t("position")}</span>${t("block")} ${c.block_x}, ${c.block_y}</p>
    <div class="row"><span class="label">${t("neighbors")}</span><div class="neighbors">${neighbors.map((n) => {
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
    if (underAttack(c)) {
      ctx.strokeStyle = "#e23b3b";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(c.pos.x * sx, c.pos.y * sy, 4.2, 0, Math.PI * 2);
      ctx.stroke();
    }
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
  const front = onFront(c) ? ` · ${esc(t("frontLine"))}` : "";
  const attack = underAttack(c) ? ` · ${esc(t("underAttack"))}` : "";
  tip.innerHTML = `<img src="${info.art}" alt="" style="object-position:${info.face}"><div><b>#${c.index} <em>${esc(c.faction)}</em></b><span class="hold">${esc(info.stronghold)}</span><br>${esc(c.account)}<br>${strength}% · ${c.commanders.toLocaleString(t("locale"))} ${t("commanders").toLowerCase()}${front}${attack}</div>`;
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
  if (e.target.closest(".side, .top, #card, .dock, #status, #faction-modal")) return;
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
  readout.textContent = t("block") + " " + block.blockX + ", " + block.blockY;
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
  if (!state.drag) readout.textContent = t("hint");
});

map.addEventListener("wheel", (e) => {
  if (e.target.closest("#faction-modal, #card, #legend")) return;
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
  if (e.target.closest(".side, .top, #card, .dock, #faction-modal")) return;
  const btn = e.target.closest(".castle");
  if (!btn || btn.classList.contains("off")) {
    clearSelection();
    return;
  }
  select(Number(btn.dataset.index), { zoom: true });
});

map.addEventListener("dblclick", (e) => {
  if (e.target.closest(".side, .top, #card, .dock, .castle, #faction-modal")) return;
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

function toggleFaction(name) {
  if (state.factionsOn.has(name)) state.factionsOn.delete(name);
  else state.factionsOn.add(name);
  renderMap();
  renderLegend();
}

legend.addEventListener("click", (e) => {
  const eye = e.target.closest("[data-eye]");
  if (eye) {
    toggleFaction(eye.dataset.eye);
    return;
  }
  const chip = e.target.closest(".chip");
  if (!chip) return;
  openFaction(chip.dataset.faction);
});

legend.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  if (e.target.closest("[data-eye]")) return;
  const chip = e.target.closest(".chip");
  if (!chip) return;
  e.preventDefault();
  openFaction(chip.dataset.faction);
});

document.getElementById("faction-modal").addEventListener("click", (e) => {
  if (e.target.closest("[data-close-faction]")) {
    closeFaction();
    return;
  }
  const tab = e.target.closest("[data-tab]");
  if (tab && state.faction) {
    state.factionTab = tab.dataset.tab;
    renderFaction(state.faction);
    return;
  }
  const goto = e.target.closest("[data-goto]");
  if (!goto) return;
  closeFaction();
  select(Number(goto.dataset.goto), { zoom: true });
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
      e.target.textContent = t("copied");
      setTimeout(() => { if (e.target.isConnected) e.target.textContent = t("copy"); }, 1200);
    } catch (err) {
      showToast(t("copyFail"));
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
  else if (e.key === "Escape") {
    if (state.faction) closeFaction();
    else clearSelection();
  }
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

function applyI18n() {
  document.documentElement.lang = t("locale");
  document.title = t("docTitle");
  document.querySelector(".brand h1").textContent = t("title");
  q.placeholder = t("search");
  q.setAttribute("aria-label", t("searchLabel"));
  document.getElementById("reload").textContent = t("refresh");
  document.getElementById("zin").title = t("zoomIn");
  document.getElementById("zout").title = t("zoomOut");
  document.getElementById("fit").title = t("fit");
  minimap.setAttribute("aria-label", t("minimap"));
  document.querySelector(".lang").setAttribute("aria-label", t("lang"));
  for (const btn of document.querySelectorAll(".lang button")) {
    btn.classList.toggle("on", btn.dataset.lang === lang);
  }
  syncShape();
  if (!state.loaded) statusEl.textContent = t("loading");
  else {
    renderLegend();
    renderMeta();
    renderMap();
    if (state.selected != null && state.byIndex.has(state.selected)) renderCard(state.byIndex.get(state.selected));
    if (state.faction) renderFaction(state.faction);
    if (!state.drag) readout.textContent = t("hint");
  }
  try { localStorage.setItem("poe-lang", lang); } catch (err) {}
}

document.querySelector(".lang").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-lang]");
  if (!btn || btn.dataset.lang === lang) return;
  lang = btn.dataset.lang;
  applyI18n();
});

function syncShape() {
  map.classList.toggle("hex", state.shape === "hex");
  const group = document.querySelector(".shape");
  group.setAttribute("aria-label", t("shape"));
  for (const btn of group.querySelectorAll("button")) {
    const on = btn.dataset.shape === state.shape;
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.title = t(btn.dataset.shape === "hex" ? "hexes" : "circles");
  }
  try { localStorage.setItem("poe-shape", state.shape); } catch (err) {}
}

document.querySelector(".shape").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-shape]");
  if (!btn || btn.dataset.shape === state.shape) return;
  state.shape = btn.dataset.shape;
  syncShape();
  if (state.loaded) renderZones();
});

applyI18n();
load(true);
setInterval(() => load(false), 60000);
