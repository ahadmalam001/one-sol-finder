# One SOL Finder — Satu SOL Bisa Beli Apa?

> **Data only, not financial advice. Not a buy/sell recommendation.**
> Long-tail tokens are very risky and can go to zero.

One SOL Finder answers one simple question for people new to crypto:
**"What can I buy with my SOL?"** Enter a SOL amount (default 1) and see
Solana long-tail tokens you could afford — how many units, at what price,
with what liquidity, and with transparent risk flags. No wallet connect,
no transactions, no buy/sell advice: read data and calculate only.

Bahasa Indonesia + simple English UI (toggle in the top-right corner).

## Features

- SOL amount input (default 1, quick picks 0.5 / 1 / 5 / 10) + live SOL price.
- Three lists: **Trending today**, **New in 24h**, **Most liquid**
  (trending + new pools sorted by pool liquidity).
- Per token: units obtainable for your SOL amount, price, market cap
  (FDV when market cap is unavailable, labelled as such), pool liquidity,
  24h volume, 24h change, pool age, mint address, and links to Solana
  Explorer and GeckoTerminal.
- Transparent risk flags (plain rules, no mystery score):
  liquidity < $10k, 24h move > +500% or < −50%, pool younger than 24h,
  and — when token-info data is available — active mint/freeze authority
  and top-10 holder concentration > 40%. When that data is not available
  the card says so instead of guessing.
- Compare up to 3 tokens side by side.
- Disclaimer at the top and bottom; CoinGecko attribution in the footer
  and on every token card.

## Setup

No build step, no dependencies. Serve the folder with any static server:

```bash
cd one-sol-finder
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` directly via `file://` also works for the sample
fallback, but a local server is recommended so `sample-data.json` loads.

### Optional: API key

The app works **keyless** against CoinGecko's public endpoints. If you
have a CoinGecko API plan and want higher limits or the token-info layer
(GT Score, mint/freeze authority, holder distribution), copy
`.env.example` to `.env` and put your key there for your own server-side
proxy. **Never put a real key in browser code or commit it to git** —
`.env` is git-ignored. This prototype ships no key and needs none.

## How CoinGecko API is used

All market data comes from the CoinGecko API:

| Endpoint | Used for |
|---|---|
| `GET /api/v3/simple/price?ids=solana&vs_currencies=usd` | SOL/USD price, the basis of every "units obtainable" calculation |
| `GET /api/v3/onchain/networks/solana/trending_pools?include=base_token` | "Trending today" list: price, market cap/FDV, liquidity (`reserve_in_usd`), 24h volume, 24h change, pool creation time, token name/symbol |
| `GET /api/v3/onchain/networks/solana/new_pools?include=base_token` | "New in 24h" list, same fields |
| `GET /api/v3/onchain/networks/solana/tokens/{address}/info` (optional, key/plan permitting) | Mint/freeze authority, top-10 holder concentration, GT Score for the risk-flag layer |

"Most liquid" is derived client-side by sorting the trending + new pools
by `reserve_in_usd`. Units obtainable = `SOL amount × SOL price ÷ token price`.

**Fallback:** public endpoints can rate-limit (HTTP 429) or be unreachable.
If the live fetch fails, the app loads the bundled `sample-data.json` —
a snapshot derived from CoinGecko API data captured on **2026-12-13**
(trending + new Solana pools, plus token-info risk fields where they were
captured) — and labels it clearly as **SAMPLE** with its date in the UI.
Sample numbers are never presented as live.

**Attribution:** Market data by [CoinGecko](https://www.coingecko.com) —
shown in the footer and on every token card, per CoinGecko attribution
requirements.

## How Solana is used

- Every pool and token comes from the CoinGecko Onchain API network
  `solana`; the Solana mint address and pool address are the identity of
  each row and are shown on the card.
- Each card links out to the token on
  [Solana Explorer](https://explorer.solana.com) and the pool on
  GeckoTerminal.
- There is deliberately **no wallet connect, no signing, and no
  transaction** — this is a read-only consumer calculator over Solana
  onchain data, which keeps it safe for first-time users (nothing to
  approve, no seed phrase ever requested).

## Files

- `index.html` — page structure, disclaimer, controls
- `style.css` — styling (responsive, mobile-first grid)
- `app.js` — data loading (live → sample fallback), calculations, risk
  flags, compare, ID/EN i18n
- `sample-data.json` — bundled labelled sample snapshot (2026-12-13)
- `.env.example` — optional key placeholder (no real key)

## Disclaimer

Data only, not financial advice. Not a buy/sell recommendation. Figures
are calculations from CoinGecko data at fetch time (or from the dated
sample snapshot when labelled SAMPLE); actual swap outcomes differ due to
slippage, fees, and price movement. Long-tail tokens are extremely risky
and can lose all value.

## Screenshots

![Desktop](screenshot-desktop.png)

![Mobile](screenshot-mobile.png)

Built during the Long Tail CoinGecko hackathon (December 2026) as a new,
separate Consumer Apps project.
