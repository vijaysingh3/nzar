# Nzar — Demo Flash Trade Web App ⚡

A mobile-first, dark-mode **demo trading simulator** built with React 18 + Vite + Tailwind CSS.
100% client-side mock data — no backend, no real money, everything simulated.

> **Disclaimer:** Nzar is a demo/simulation. All prices, balances and payouts are simulated.

## Quick Start

```bash
npm install
npm run dev      # local dev server (http://localhost:5173)
npm run build    # production build → dist/ (ready for Vercel)
npm run preview  # preview the production build locally
```

## Deploy to Vercel

The repo already includes `vercel.json` (SPA fallback rewrite). Just:

```bash
npm run build
# then deploy via Vercel CLI / Git integration — framework preset: Vite
```

## What's Inside

| Tab | Features |
|---|---|
| **Trade** | Asset picker (9 symbols), demo balance, Flash/Leverage mode switcher, interactive candlestick chart (pan / zoom / TP-SL reveal), investment chips ₹10–₹500, auto-targets preview, CALL / PUT buttons |
| **Markets** | Search, Gold/Crypto category chips, favorites ⭐, live sparklines, live prices & % change |
| **Orders** | Active trades with live P&L + animated SL→TP progress bar, Instant Cashout, Closed History with TP HIT / SL HIT / CASHOUT badges, order details bottom sheet |
| **Wallet** | Demo balance, Deposit (UPI / Net Banking / Instant Transfer presets ₹100–₹10,000), Withdraw, Reset +₹50k, transaction history |
| **Profile** | User card, Total Trades / Win Rate / Rank stats, menu, Reset Demo Data with confirmation |

## Flash Trade Logic (no timers!)

- Investment: min **₹10**, max **₹500** (chips + ₹10 stepping).
- On entry, `invested` is deducted from the demo balance (default **₹50,000**).
- Demo target offset: **0.08%** of entry price (visible & quickly testable):
  - `CALL → tp = entry × 1.0008, sl = entry × 0.9992`
  - `PUT  → tp = entry × 0.9992, sl = entry × 1.0008`
- Every tick (900 ms) each active trade is evaluated:
  - hits **tpPrice** → auto-close **TP HIT**, credits `invested × 1.85`
  - hits **slPrice** → auto-close **SL HIT**, credits ₹0
- Floating P&L interpolates linearly between SL (−100%) and TP (+85%).
- **Instant Cashout** closes immediately at live P&L (`invested + livePnL`).

## Chart

Pure HTML5 `<canvas>` (no chart libs):

- 120 historical candles + live candle per symbol, new candle every 6 ticks.
- Drag / touch-slide to pan, wheel / pinch to zoom (15–90 visible candles).
- Auto-scaling Y axis with 12% padding, dashed grid, 68px price gutter, time labels.
- Floating **"Live ▸"** button to snap back to the latest candle.
- Glowing entry dots (₹100 Call / ₹50 Put) — tap to reveal dashed TP/SL lines
  and a floating info card; tap again (or empty space) to hide.

## Data Architecture

```
src/
├── data/marketDataSource.js   ← ALL price-feed logic lives here
├── context/NzarContext.jsx    ← app state, localStorage, TP/SL engine, wallet
├── components/
│   ├── FloatableCandleChart.jsx
│   ├── Sparkline.jsx
│   └── BottomNav.jsx
├── screens/
│   ├── TradeScreen.jsx
│   ├── MarketsScreen.jsx
│   ├── OrdersScreen.jsx
│   ├── WalletScreen.jsx
│   └── ProfileScreen.jsx
├── App.jsx
├── main.jsx
└── index.css
```

### Swapping in a real Binance WebSocket

UI components only consume `subscribe()` / `subscribeAll()` / `getSnapshot()`
from `src/data/marketDataSource.js`. The file header documents exactly how to
replace the simulated tick engine with a `wss://stream.binance.com/9443/...`
kline stream — keeping the `{ t, open, high, low, close }` candle shape means
**zero changes** to charts, context or screens.

## Persistence

Demo balance, active trades, closed history, wallet transactions and favorites
are persisted in `localStorage` (key `nzar_state_v1`). "Reset Demo Data" in
Profile restores the fresh ₹50,000 state.

## Stack

- React 18 + Vite 5
- Tailwind CSS 3 (custom `nz-*` design tokens)
- lucide-react icons
- Zero backend — static SPA
