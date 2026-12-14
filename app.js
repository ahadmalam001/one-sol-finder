"use strict";
/* One SOL Finder — read-only calculator over CoinGecko onchain (Solana) data.
   No wallet connect, no transactions, no buy/sell advice.
   Live mode: keyless public CoinGecko endpoints. If they fail (rate limit /
   CORS / offline), falls back to the bundled, clearly-labelled sample
   snapshot in sample-data.json. No API key is ever used in the browser. */

const API = "https://api.coingecko.com/api/v3";
const state = { lang: "id", mode: "trending", solAmount: 1, solPriceUsd: null,
                data: { trending: [], new24h: [] }, source: "loading",
                sampleDate: null, compare: new Map() };

const I18N = {
  id: {
    disclaimer: "Data saja, bukan saran finansial. Bukan ajakan beli/jual. Token long-tail sangat berisiko dan bisa turun ke nol.",
    tagline: "Satu SOL bisa beli apa? Masukkan jumlah SOL-mu, lihat token long-tail Solana yang terjangkau — lengkap dengan harga, likuiditas, dan flag risikonya.",
    amountLabel: "Jumlah SOL", solPriceLabel: "Harga SOL",
    modeTrending: "Trending hari ini", modeNew: "Baru lahir 24 jam", modeLiquid: "Paling likuid",
    liquidNote: "Mode “Paling likuid” mengurutkan token dari daftar trending + baru lahir berdasarkan likuiditas pool terbesar.",
    compareTitle: "Bandingkan (maks. 3 token)", clearCompare: "Bersihkan pilihan",
    empty: "Tidak ada data untuk mode ini.",
    attribution: "Data pasar oleh", noWallet: "Tanpa connect wallet, tanpa transaksi — hanya baca data dan hitung.",
    youGet: (sol) => `Dengan ${sol} SOL kamu dapat kira-kira`,
    units: "unit", price: "Harga", mcap: "Market cap", fdv: "FDV (mcap kosong)",
    liquidity: "Likuiditas pool", volume: "Volume 24 jam", change: "Perubahan 24 jam",
    poolAge: "Umur pool", compare: "Bandingkan", compared: "Dipilih ✓",
    explorer: "Solana Explorer", gecko: "GeckoTerminal", dataBy: "Data: CoinGecko",
    live: "Data live dari CoinGecko API (onchain, network Solana).",
    sample: (d) => `Endpoint publik tidak terjangkau — menampilkan data contoh (sample) dari snapshot CoinGecko tanggal ${d}. Angka bisa sudah berubah.`,
    loading: "Mengambil data CoinGecko…",
    worth: (v) => `≈ ${v}`,
    flagLowLiq: "Likuiditas kecil (<$10 rb)",
    flagExtremeUp: "Naik ekstrem 24 jam (>500%)",
    flagExtremeDown: "Turun ekstrem 24 jam (<-50%)",
    flagYoung: "Pool < 24 jam",
    flagMint: "Mint authority masih aktif",
    flagFreeze: "Freeze authority masih aktif",
    flagTop10: (p) => `Top-10 holder ${p}% (>40%)`,
    flagNoFlags: "Tidak ada flag risiko dari data yang tersedia",
    flagUnknownAuth: "Mint/freeze/holder: data tidak tersedia di mode publik",
    ageMin: (n) => `${n} menit`, ageHour: (n) => `${n} jam`, ageDay: (n) => `${n} hari`,
    rows: { units: "Unit yang didapat", price: "Harga", mcap: "Market cap / FDV",
            liquidity: "Likuiditas", volume: "Volume 24 jam", change: "Perubahan 24 jam",
            poolAge: "Umur pool", flags: "Flag risiko" },
  },
  en: {
    disclaimer: "Data only, not financial advice. Not a buy/sell recommendation. Long-tail tokens are very risky and can go to zero.",
    tagline: "What can one SOL buy? Enter your SOL amount and see affordable Solana long-tail tokens — with price, liquidity, and transparent risk flags.",
    amountLabel: "SOL amount", solPriceLabel: "SOL price",
    modeTrending: "Trending today", modeNew: "New in 24h", modeLiquid: "Most liquid",
    liquidNote: "“Most liquid” sorts tokens from the trending + new lists by largest pool liquidity.",
    compareTitle: "Compare (max 3 tokens)", clearCompare: "Clear selection",
    empty: "No data for this mode.",
    attribution: "Market data by", noWallet: "No wallet connect, no transactions — read data and calculate only.",
    youGet: (sol) => `With ${sol} SOL you get roughly`,
    units: "units", price: "Price", mcap: "Market cap", fdv: "FDV (no mcap)",
    liquidity: "Pool liquidity", volume: "24h volume", change: "24h change",
    poolAge: "Pool age", compare: "Compare", compared: "Selected ✓",
    explorer: "Solana Explorer", gecko: "GeckoTerminal", dataBy: "Data: CoinGecko",
    live: "Live data from the CoinGecko API (onchain, Solana network).",
    sample: (d) => `Public endpoint unreachable — showing bundled sample data from a CoinGecko snapshot dated ${d}. Numbers may have moved.`,
    loading: "Fetching CoinGecko data…",
    worth: (v) => `≈ ${v}`,
    flagLowLiq: "Low liquidity (<$10k)",
    flagExtremeUp: "Extreme 24h rise (>500%)",
    flagExtremeDown: "Extreme 24h drop (<-50%)",
    flagYoung: "Pool < 24h old",
    flagMint: "Mint authority still active",
    flagFreeze: "Freeze authority still active",
    flagTop10: (p) => `Top-10 holders ${p}% (>40%)`,
    flagNoFlags: "No risk flags from available data",
    flagUnknownAuth: "Mint/freeze/holders: not available in public mode",
    ageMin: (n) => `${n} min`, ageHour: (n) => `${n} h`, ageDay: (n) => `${n} d`,
    rows: { units: "Units obtainable", price: "Price", mcap: "Market cap / FDV",
            liquidity: "Liquidity", volume: "24h volume", change: "24h change",
            poolAge: "Pool age", flags: "Risk flags" },
  },
};
const t = () => I18N[state.lang];

/* ---------- formatting ---------- */
const usdCompact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });
const fmtUsd = (v) => (v == null || !isFinite(v) ? "—" : usdCompact.format(v));
function fmtPrice(v) {
  if (v == null || !isFinite(v)) return "—";
  if (v >= 1) return "$" + v.toLocaleString("en-US", { maximumFractionDigits: 4 });
  if (v >= 0.01) return "$" + v.toFixed(4);
  return "$" + v.toPrecision(3);
}
function fmtUnits(v) {
  if (v == null || !isFinite(v)) return "—";
  if (v >= 1000) return v.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (v >= 1) return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return v.toPrecision(3);
}
function fmtAge(iso) {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (!isFinite(ms) || ms < 0) return "—";
  const min = Math.floor(ms / 60000);
  if (min < 60) return t().ageMin(min);
  const h = Math.floor(min / 60);
  if (h < 48) return t().ageHour(h);
  return t().ageDay(Math.floor(h / 24));
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- risk flags (transparent rules, no mystery score) ---------- */
function riskFlags(tok) {
  const flags = [];
  if (tok.liquidityUsd != null && tok.liquidityUsd < 10000)
    flags.push({ cls: "danger", label: t().flagLowLiq });
  if (tok.change24hPct != null && tok.change24hPct > 500)
    flags.push({ cls: "warn", label: t().flagExtremeUp });
  if (tok.change24hPct != null && tok.change24hPct < -50)
    flags.push({ cls: "danger", label: t().flagExtremeDown });
  if (tok.poolCreatedAt && Date.now() - new Date(tok.poolCreatedAt).getTime() < 86400000)
    flags.push({ cls: "warn", label: t().flagYoung });
  const r = tok.risk;
  if (r) {
    const active = (v) => v != null && v !== "no" && v !== false;
    if (active(r.mintAuthority)) flags.push({ cls: "danger", label: t().flagMint });
    if (active(r.freezeAuthority)) flags.push({ cls: "danger", label: t().flagFreeze });
    if (r.top10Pct != null && r.top10Pct > 40)
      flags.push({ cls: "warn", label: t().flagTop10(r.top10Pct.toFixed(1)) });
  } else {
    flags.push({ cls: "info", label: t().flagUnknownAuth });
  }
  if (!flags.some((f) => f.cls !== "info")) flags.unshift({ cls: "ok", label: t().flagNoFlags });
  return flags;
}

/* ---------- data ---------- */
function normalizePool(p, included) {
  const a = p.attributes || {};
  const baseId = p.relationships?.base_token?.data?.id || "";
  const mint = baseId.replace(/^solana_/, "");
  const inc = included.get(baseId) || {};
  const num = (v) => (v == null ? null : Number(v));
  return {
    symbol: inc.symbol || (a.name || "?").split(" / ")[0].trim(),
    name: inc.name || (a.name || "").split(" / ")[0].trim(),
    poolName: a.name, mint, pool: a.address,
    dex: p.relationships?.dex?.data?.id || null,
    priceUsd: num(a.base_token_price_usd),
    marketCapUsd: num(a.market_cap_usd), fdvUsd: num(a.fdv_usd),
    liquidityUsd: num(a.reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    change24hPct: num(a.price_change_percentage?.h24),
    poolCreatedAt: a.pool_created_at || null,
  };
}
async function fetchJson(url, ms = 7000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { accept: "application/json" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}
async function loadLive() {
  const [price, trending, fresh] = await Promise.all([
    fetchJson(`${API}/simple/price?ids=solana&vs_currencies=usd`),
    fetchJson(`${API}/onchain/networks/solana/trending_pools?include=base_token`),
    fetchJson(`${API}/onchain/networks/solana/new_pools?include=base_token`),
  ]);
  const inc = (j) => new Map((j.included || []).map((i) => [i.id, i.attributes || {}]));
  state.solPriceUsd = price?.solana?.usd ?? null;
  state.data.trending = (trending.data || []).map((p) => normalizePool(p, inc(trending)));
  state.data.new24h = (fresh.data || []).map((p) => normalizePool(p, inc(fresh)));
  if (!state.solPriceUsd || !state.data.trending.length) throw new Error("empty live data");
  state.source = "live";
}
async function loadSample() {
  const j = await fetchJson("sample-data.json", 5000);
  state.solPriceUsd = j.solPriceUsd;
  state.data.trending = j.trending || [];
  state.data.new24h = j.new24h || [];
  state.sampleDate = j.date;
  state.source = "sample";
}
async function load() {
  renderStatus();
  try { await loadLive(); }
  catch (e) { console.warn("Live CoinGecko fetch failed, using sample:", e.message); await loadSample(); }
  render();
}

/* ---------- rendering ---------- */
function currentList() {
  if (state.mode === "liquid") {
    const seen = new Map();
    for (const tok of [...state.data.trending, ...state.data.new24h])
      if (!seen.has(tok.pool)) seen.set(tok.pool, tok);
    return [...seen.values()].sort((a, b) => (b.liquidityUsd || 0) - (a.liquidityUsd || 0)).slice(0, 20);
  }
  return state.data[state.mode] || [];
}
const unitsFor = (tok) =>
  tok.priceUsd && state.solPriceUsd ? (state.solAmount * state.solPriceUsd) / tok.priceUsd : null;

function renderStatus() {
  const el = document.getElementById("dataStatus");
  if (state.source === "loading") el.textContent = t().loading;
  else if (state.source === "live") el.innerHTML = `<span class="live">● LIVE</span> ${esc(t().live)}`;
  else el.innerHTML = `<span class="sample">● SAMPLE</span> ${esc(t().sample(state.sampleDate))}`;
}
function render() {
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t()[el.dataset.i18n]; });
  document.documentElement.lang = state.lang;
  document.getElementById("langToggle").textContent = state.lang === "id" ? "EN" : "ID";
  document.querySelectorAll(".modes button").forEach((b) =>
    b.classList.toggle("active", b.dataset.mode === state.mode));
  document.getElementById("solPrice").textContent =
    state.solPriceUsd ? fmtPrice(state.solPriceUsd) : "—";
  document.getElementById("solValue").textContent =
    state.solPriceUsd ? t().worth(fmtUsd(state.solAmount * state.solPriceUsd)) : "";
  renderStatus();
  renderGrid();
  renderCompare();
}
function tokenCard(tok) {
  const units = unitsFor(tok);
  const mcap = tok.marketCapUsd ?? tok.fdvUsd;
  const mcapLabel = tok.marketCapUsd != null ? t().mcap : t().fdv;
  const chg = tok.change24hPct;
  const selected = state.compare.has(tok.pool);
  const flags = riskFlags(tok).map((f) => `<span class="flag ${f.cls}">${esc(f.label)}</span>`).join("");
  return `<article class="token ${selected ? "selected" : ""}">
    <div class="token-head">
      <div><div class="symbol">${esc(tok.symbol)}</div><div class="name">${esc(tok.name)}${tok.dex ? " · " + esc(tok.dex) : ""}</div></div>
      <button type="button" class="compare-btn" data-compare="${esc(tok.pool)}" aria-pressed="${selected}">${selected ? t().compared : t().compare}</button>
    </div>
    <div class="units"><div class="lbl">${esc(t().youGet(state.solAmount))}</div>
      <div class="big">${fmtUnits(units)} ${esc(tok.symbol)}</div></div>
    <dl class="stats">
      <dt>${t().price}</dt><dd>${fmtPrice(tok.priceUsd)}</dd>
      <dt>${mcapLabel}</dt><dd>${fmtUsd(mcap)}</dd>
      <dt>${t().liquidity}</dt><dd>${fmtUsd(tok.liquidityUsd)}</dd>
      <dt>${t().volume}</dt><dd>${fmtUsd(tok.volume24hUsd)}</dd>
      <dt>${t().change}</dt><dd class="${chg > 0 ? "pos" : chg < 0 ? "neg" : ""}">${chg == null ? "—" : (chg > 0 ? "+" : "") + chg.toFixed(1) + "%"}</dd>
      <dt>${t().poolAge}</dt><dd>${fmtAge(tok.poolCreatedAt)}</dd>
    </dl>
    <div class="flags">${flags}</div>
    <div class="mint">${esc(tok.mint)}</div>
    <div class="token-foot">
      <span>${t().dataBy}</span>
      <span><a href="https://explorer.solana.com/address/${encodeURIComponent(tok.mint)}" target="_blank" rel="noopener">${t().explorer}</a>
      · <a href="https://www.geckoterminal.com/solana/pools/${encodeURIComponent(tok.pool)}" target="_blank" rel="noopener">${t().gecko}</a></span>
    </div>
  </article>`;
}
function renderGrid() {
  const list = currentList();
  document.getElementById("grid").innerHTML = list.map(tokenCard).join("");
  document.getElementById("empty").hidden = list.length > 0;
  document.querySelectorAll("[data-compare]").forEach((btn) =>
    btn.addEventListener("click", () => toggleCompare(btn.dataset.compare)));
}
function toggleCompare(pool) {
  if (state.compare.has(pool)) state.compare.delete(pool);
  else {
    if (state.compare.size >= 3) return;
    const tok = [...state.data.trending, ...state.data.new24h].find((x) => x.pool === pool);
    if (tok) state.compare.set(pool, tok);
  }
  renderGrid(); renderCompare();
}
function renderCompare() {
  const section = document.getElementById("compareSection");
  const toks = [...state.compare.values()];
  section.hidden = toks.length === 0;
  if (!toks.length) return;
  const r = t().rows;
  const row = (label, fn) => `<tr><td>${label}</td>${toks.map((x) => `<td>${fn(x)}</td>`).join("")}</tr>`;
  document.getElementById("compareTable").innerHTML =
    `<tr><th></th>${toks.map((x) => `<th>${esc(x.symbol)}</th>`).join("")}</tr>` +
    row(r.units, (x) => fmtUnits(unitsFor(x))) +
    row(r.price, (x) => fmtPrice(x.priceUsd)) +
    row(r.mcap, (x) => fmtUsd(x.marketCapUsd ?? x.fdvUsd)) +
    row(r.liquidity, (x) => fmtUsd(x.liquidityUsd)) +
    row(r.volume, (x) => fmtUsd(x.volume24hUsd)) +
    row(r.change, (x) => (x.change24hPct == null ? "—" : x.change24hPct.toFixed(1) + "%")) +
    row(r.poolAge, (x) => fmtAge(x.poolCreatedAt)) +
    row(r.flags, (x) => riskFlags(x).filter((f) => f.cls !== "info").map((f) => esc(f.label)).join("; ") || "—");
}

/* ---------- events ---------- */
const amountInput = document.getElementById("solAmount");
amountInput.addEventListener("input", () => {
  const v = parseFloat(amountInput.value);
  state.solAmount = isFinite(v) && v >= 0 ? v : 0;
  render();
});
document.querySelectorAll("[data-amount]").forEach((b) =>
  b.addEventListener("click", () => {
    amountInput.value = b.dataset.amount;
    state.solAmount = parseFloat(b.dataset.amount);
    render();
  }));
document.querySelectorAll(".modes button").forEach((b) =>
  b.addEventListener("click", () => { state.mode = b.dataset.mode; render(); }));
document.getElementById("langToggle").addEventListener("click", () => {
  state.lang = state.lang === "id" ? "en" : "id"; render();
});
document.getElementById("clearCompare").addEventListener("click", () => {
  state.compare.clear(); renderGrid(); renderCompare();
});

render();
load();
