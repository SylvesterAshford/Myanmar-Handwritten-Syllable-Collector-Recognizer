let lines = [];
let currentIndex = 0;
let currentUser = null;
let strokes = [];
let currentStroke = null;
let totalSaved = 0;
let isDrawing = false;
let saveCountForLine = 0;
let SAVES_TO_ADVANCE = parseInt(localStorage.getItem('savesToAdvance') || '3', 10);

const canvas = document.getElementById("draw-canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  const wrap = document.getElementById("canvas-wrap");
  const dpr = window.devicePixelRatio || 1;
  const w = wrap.clientWidth - 32;
  const h = wrap.clientHeight - 24;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  ctx.scale(dpr, dpr);
  redraw();
}

window.addEventListener("resize", resizeCanvas);

function getPos(e) {
  const r = canvas.getBoundingClientRect();
  const src = e.touches ? e.touches[0] : e;
  return {
    x: Math.round(src.clientX - r.left),
    y: Math.round(src.clientY - r.top),
    t: parseFloat((Date.now() / 1000).toFixed(6)),
  };
}

function startDraw(e) {
  e.preventDefault();
  const p = getPos(e);
  currentStroke = [p];
  isDrawing = true;
}

function moveDraw(e) {
  if (!isDrawing || !currentStroke) return;
  e.preventDefault();
  const p = getPos(e);
  currentStroke.push(p);
  redraw();
}

function endDraw(e) {
  if (!isDrawing) return;
  e.preventDefault();
  if (currentStroke && currentStroke.length > 1) {
    strokes.push(currentStroke);
  }
  currentStroke = null;
  isDrawing = false;
  updateStrokeCount();
  redraw();
}

canvas.addEventListener("mousedown", startDraw);
canvas.addEventListener("mousemove", moveDraw);
canvas.addEventListener("mouseup", endDraw);
canvas.addEventListener("touchstart", startDraw, { passive: false });
canvas.addEventListener("touchmove", moveDraw, { passive: false });
canvas.addEventListener("touchend", endDraw, { passive: false });

function redraw() {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;

  ctx.clearRect(0, 0, w, h);

  const isLight = document.documentElement.classList.contains('light');
  ctx.strokeStyle = isLight ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.03)";
  ctx.lineWidth = 1;
  const step = 30;
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  if (strokes.length === 0 && !currentStroke) {
    ctx.strokeStyle = isLight ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2 - 20);
    ctx.lineTo(w / 2, h / 2 + 20);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 2 - 20, h / 2);
    ctx.lineTo(w / 2 + 20, h / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || "#f5c518";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const drawStroke = (s) => {
    if (s.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i++) {
      ctx.lineTo(s[i].x, s[i].y);
    }
    ctx.stroke();
  };

  strokes.forEach(drawStroke);
  if (currentStroke) drawStroke(currentStroke);
}

function updateStrokeCount() {
  document.getElementById("stroke-count").textContent =
    strokes.length === 1 ? "1 stroke" : `${strokes.length} strokes`;
}

function clearCanvas() {
  strokes = [];
  currentStroke = null;
  isDrawing = false;
  updateStrokeCount();
  redraw();
}

function undoStroke() {
  if (strokes.length > 0) {
    strokes.pop();
    updateStrokeCount();
    redraw();
  }
}

function updateDisplay() {
  if (!lines.length) return;
  document.getElementById("syllable-text").textContent = lines[currentIndex];
  document.getElementById("line-counter").textContent =
    `LINE ${currentIndex + 1} / ${lines.length}`;
}

function prevLine() {
  if (currentIndex > 0) {
    currentIndex--;
    saveCountForLine = 0;
    updateDisplay();
  }
}

function nextLine() {
  if (currentIndex < lines.length - 1) {
    currentIndex++;
    saveCountForLine = 0;
    updateDisplay();
  }
}

function jumpLine() {
  const val = parseInt(document.getElementById("jump-input").value);
  if (!isNaN(val) && val >= 1 && val <= lines.length) {
    currentIndex = val - 1;
    saveCountForLine = 0;
    updateDisplay();
    clearCanvas();
    document.getElementById("jump-input").value = "";
    toast(`Jumped to line ${val}`);
  } else {
    toast(`Enter 1 – ${lines.length}`, true);
  }
}

function updateProgress(saved) {
  totalSaved = saved;
  const pct = lines.length ? (saved / lines.length) * 100 : 0;
  document.getElementById("prog-fill").style.width = pct + "%";
  document.getElementById("prog-label").textContent = `${saved} / ${lines.length}`;
}

async function saveSample() {
  if (!currentUser) {
    toast("Select a user first", true);
    return;
  }
  if (strokes.length === 0) {
    toast("Draw something first", true);
    return;
  }

  const payload = {
    user: currentUser,
    index: currentIndex,
    strokes: strokes,
  };

  try {
    const r = await fetch("/api/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json();
    if (d.ok) {
      saveCountForLine++;
      const remaining = SAVES_TO_ADVANCE - saveCountForLine;
      if (remaining > 0) {
        toast(`Saved → ${d.file}  (${saveCountForLine}/${SAVES_TO_ADVANCE})`);
      } else {
        toast(`Saved → ${d.file}  ✓ moving to next line`);
      }
      updateProgress(d.progress);
      clearCanvas();
      if (saveCountForLine >= SAVES_TO_ADVANCE) {
        saveCountForLine = 0;
        if (currentIndex < lines.length - 1) {
          setTimeout(() => {
            currentIndex++;
            updateDisplay();
          }, 400);
        }
      }
    } else {
      toast(d.error || "Save failed", true);
    }
  } catch (err) {
    toast("Network error", true);
  }
}

async function loadUsers() {
  const r = await fetch("/api/users");
  const d = await r.json();
  const list = document.getElementById("user-list");
  list.innerHTML = "";
  d.users.forEach((u) => {
    const pct = d.total ? Math.round((u.progress / d.total) * 100) : 0;
    const el = document.createElement("div");
    el.className = "user-item" + (u.name === currentUser ? " active" : "");
    el.innerHTML = `
      <div>
        <div class="uname">${u.name}</div>
        <div class="uprog">${u.progress}/${d.total} samples (${pct}%)</div>
      </div>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="9 18 15 12 9 6"/>
      </svg>
    `;
    el.onclick = () => selectUser(u.name, u.progress);
    list.appendChild(el);
  });
}

function selectUser(name, progress) {
  currentUser = name;
  saveCountForLine = 0;
  updateProgress(progress);
  currentIndex = Math.min(progress, lines.length - 1);
  updateDisplay();
  clearCanvas();
  closeOverlay("user-overlay");
  closeOverlay("settings-overlay");
  toast(`User: ${name} — line ${currentIndex + 1}`);
}

async function createUser() {
  const name = document.getElementById("f-name").value.trim();
  const age  = document.getElementById("f-age").value.trim();
  const sex  = document.getElementById("f-sex").value;
  const edu  = document.getElementById("f-edu").value.trim();

  if (!name) {
    toast("Name required", true);
    return;
  }

  const r = await fetch("/api/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, age, sex, education: edu }),
  });
  const d = await r.json();
  if (d.ok) {
    closeOverlay("newuser-overlay");
    selectUser(d.name, 0);
    ["f-name", "f-age", "f-edu"].forEach((id) => (document.getElementById(id).value = ""));
    document.getElementById("f-sex").value = "";
    loadUsers();
    openSettings();
  } else {
    toast(d.error || "Error", true);
  }
}

function openUserSheet() {
  loadUsers();
  document.getElementById("user-overlay").classList.add("open");
}

function openNewUserSheet() {
  closeOverlay("user-overlay");
  document.getElementById("newuser-overlay").classList.add("open");
}

function openNewUserFromSettings() {
  closeOverlay('settings-overlay');
  document.getElementById('newuser-overlay').classList.add('open');
}

function closeOverlay(id) {
  document.getElementById(id).classList.remove("open");
}

function closeSheet(e, id) {
  if (e.target.id === id) closeOverlay(id);
}

let toastTimer;
function toast(msg, isError = false) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = "show" + (isError ? " error" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = ""), 2200);
}

let galleryMode = "single";
let galleryUser = null;
const galleryCache = {};

function galleryCacheKey(user, mode) {
  return `${user}|${mode}`;
}

async function openBrowser() {
  galleryMode = "single";
  document.querySelectorAll(".color-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === "single");
  });
  document.getElementById("gallery-grid").innerHTML = "";
  document.getElementById("gallery-status").textContent = "";
  const nameEl = document.getElementById("browser-user-name");
  if (nameEl) nameEl.textContent = currentUser ? `· ${currentUser}` : "— no user selected —";
  document.getElementById("browser-overlay").classList.add("open");
  if (currentUser) {
    browserLoadGallery();
  } else {
    document.getElementById("gallery-status").textContent = "Select a user in Settings first.";
  }
}

function switchGalleryTab(mode, btn) {
  if (mode === galleryMode) return;
  galleryMode = mode;
  document.querySelectorAll(".color-tab").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  browserLoadGallery();
}

async function browserLoadGallery() {
  const user = currentUser;
  const grid = document.getElementById("gallery-grid");
  const status = document.getElementById("gallery-status");
  grid.innerHTML = "";
  if (!user) {
    status.textContent = "";
    return;
  }
  galleryUser = user;

  const key = galleryCacheKey(user, galleryMode);
  const entry = galleryCache[key];

  if (entry && entry.items.length > 0) {
    entry.items.forEach((item) => grid.appendChild(item._card));
    status.textContent = `${entry.items.length} sample${entry.items.length !== 1 ? "s" : ""} — ${galleryMode} mode (checking for new…)`;
  } else {
    status.textContent = `Generating ${galleryMode} images…`;
  }

  const knownTxts = entry ? entry.items.map((i) => i.txt) : [];

  let d;
  try {
    const r = await fetch(
      `/api/gallery/${encodeURIComponent(user)}/${galleryMode}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ known: knownTxts }),
      }
    );
    d = await r.json();
  } catch (e) {
    status.textContent = "Network error.";
    return;
  }
  if (d.error) {
    status.textContent = d.error;
    return;
  }

  const newItems = d.items;
  if (!galleryCache[key]) galleryCache[key] = { items: [] };
  const cacheEntry = galleryCache[key];

  if (newItems.length > 0) {
    newItems.forEach((item) => {
      item._card = makeCard(item, user);
      cacheEntry.items.push(item);
      grid.appendChild(item._card);
    });
  } else if (cacheEntry.items.length === 0) {
    grid.innerHTML = '<div style="color:var(--muted);font-size:12px;grid-column:1/-1;padding:8px">No samples yet.</div>';
  }

  const total = cacheEntry.items.length;
  status.textContent = `${total} sample${total !== 1 ? "s" : ""} — ${galleryMode} mode`;
}

function makeCard(item, user) {
  const card = document.createElement("div");
  card.className = "gallery-card";
  card.dataset.txt = item.txt;
  card.innerHTML = `
    <img src="${item.img}" alt="${item.txt}" loading="lazy">
    <div class="card-meta">
      <div class="card-label">${item.label || "—"}</div>
      <div class="card-fname">${item.txt}</div>
      <button class="card-del" onclick="galleryDelete('${user}','${item.txt}',this)">Delete</button>
    </div>
  `;
  return card;
}

async function galleryDelete(user, fname, btn) {
  if (!confirm(`Delete ${fname} and all its images?`)) return;
  const r = await fetch(
    `/api/delete/${encodeURIComponent(user)}/${encodeURIComponent(fname)}`,
    { method: "DELETE" }
  );
  const d = await r.json();
  if (d.ok) {
    ["single", "stroke", "time"].forEach((mode) => {
      const key = galleryCacheKey(user, mode);
      if (galleryCache[key]) {
        galleryCache[key].items = galleryCache[key].items.filter((i) => i.txt !== fname);
      }
    });
    btn.closest(".gallery-card").remove();
    const remaining = document.querySelectorAll("#gallery-grid .gallery-card").length;
    document.getElementById("gallery-status").textContent =
      `${remaining} sample${remaining !== 1 ? "s" : ""} — ${galleryMode} mode`;
    if (user === currentUser) updateProgress(d.progress);
    toast(`Deleted ${fname}`);
  } else {
    toast(d.error || "Delete failed", true);
  }
}

async function openSettings() {
  // Saves to Advance
  document.getElementById('settings-sta').value = SAVES_TO_ADVANCE;

  // User dropdown
  const r = await fetch('/api/users');
  const d = await r.json();
  const sel = document.getElementById('settings-user-sel');
  sel.innerHTML = '<option value="">— select user —</option>';
  d.users.forEach(u => {
    const o = document.createElement('option');
    o.value = u.name;
    o.textContent = u.name;
    if (u.name === currentUser) o.selected = true;
    sel.appendChild(o);
  });

  const total = lines.length || 100;
  const slider = document.getElementById('nav-line-slider');
  slider.max = total;
  slider.value = currentIndex + 1;
  document.getElementById('nav-slider-val').textContent = currentIndex + 1;
  document.getElementById('nav-slider-max').textContent = total;
  document.getElementById('nav-tick-25').textContent = Math.round(total * 0.25);
  document.getElementById('nav-tick-50').textContent = Math.round(total * 0.50);
  document.getElementById('nav-tick-75').textContent = Math.round(total * 0.75);
  document.getElementById('nav-slider-end').textContent = total;
  document.getElementById('nav-preview-text').textContent = lines[currentIndex] || '—';

  document.getElementById('settings-light-toggle').checked =
    document.documentElement.classList.contains('light');

  document.getElementById('settings-overlay').classList.add('open');
}

function onNavSlider(val) {
  const idx = parseInt(val, 10) - 1;
  document.getElementById('nav-slider-val').textContent = val;
  document.getElementById('nav-preview-text').textContent = lines[idx] || '—';
}

function applySavesToAdvance(val) {
  const n = parseInt(val, 10);
  if (n >= 1 && n <= 20) {
    SAVES_TO_ADVANCE = n;
    localStorage.setItem('savesToAdvance', n);
    toast(`Saves to advance: ${n}`);
  }
}

function stepSTA(delta) {
  const input = document.getElementById('settings-sta');
  const current = parseInt(input.value, 10) || SAVES_TO_ADVANCE;
  const next = Math.min(20, Math.max(1, current + delta));
  input.value = next;
  applySavesToAdvance(next);
}

function settingsSelectUser(name) {
  if (!name) return;
  fetch('/api/users').then(r => r.json()).then(d => {
    const u = d.users.find(u => u.name === name);
    if (u) selectUser(u.name, u.progress);
  });
}

function settingsJumpLine() {
  const val = parseInt(document.getElementById('nav-line-slider').value, 10);
  if (!isNaN(val) && val >= 1 && val <= lines.length) {
    currentIndex = val - 1;
    saveCountForLine = 0;
    updateDisplay();
    clearCanvas();
    closeOverlay('settings-overlay');
    toast(`Jumped to line ${val}`);
  } else {
    toast(`Invalid line`, true);
  }
}

function goToLatestLine() {
  if (!currentUser) { toast('Select a user first', true); return; }
  currentIndex = Math.min(totalSaved, lines.length - 1);
  saveCountForLine = 0;
  updateDisplay();
  clearCanvas();
  closeOverlay('settings-overlay');
  toast(`Jumped to line ${currentIndex + 1}`);
}

function toggleTheme(isLight) {
  document.documentElement.classList.toggle('light', isLight);
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
}

if (localStorage.getItem('theme') === 'light') {
  document.documentElement.classList.add('light');
}

async function init() {
  const r = await fetch("/api/lines");
  const d = await r.json();
  lines = d.lines;
  updateDisplay();
  updateProgress(0);
  resizeCanvas();
}

init();