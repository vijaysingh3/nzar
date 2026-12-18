// ============================================================================
//  NZR · Demo Market Data Source
// ============================================================================
//  100% client-side simulated price feed. Every UI component talks to this
//  module ONLY through the public API below — never to its internals:
//
//    SYMBOLS          → static metadata for the 9 supported assets
//    getSymbolMeta()  → metadata lookup for a single symbol
//    getSnapshot()    → { candles[], price, prevPrice, changePct }
//    subscribe()      → per-symbol ticks   (charts & sparklines)
//    subscribeAll()   → all snapshots per tick (global NzarContext)
//
//  Tick engine: 900 ms per tick. Every 6 ticks the live candle is committed
//  to history and a fresh live candle starts (so each candle lives 5.4 s).
//  Each symbol is initialized with 120 simulated historical OHLC candles.
//
//  ---------------------------------------------------------------------------
//  >>> SWAPPING IN A REAL BINANCE WEBSOCKET LATER (zero UI changes) <<<
//  ---------------------------------------------------------------------------
//  Keep the candle shape { t, open, high, low, close } and the snapshot fields
//  identical, and simply replace the engine at the bottom of this file:
//
//    const streams = SYMBOLS.filter((s) => s.category === 'Crypto')
//      .map((s) => `${s.id.toLowerCase()}@kline_1m`)
//      .join('/');
//    const ws = new WebSocket(
//      `wss://stream.binance.com:9443/stream?streams=${streams}`
//    );
//    ws.onmessage = (msg) => {
//      const { stream, data } = JSON.parse(msg.data);
//      const k = data.k;                                     // Binance kline
//      const st = state[stream.split('@')[0].toUpperCase()]; // map to state
//      if (!st) return;
//      mergeLiveKline(st, {
//        t: k.t, open: +k.o, high: +k.h, low: +k.l, close: +k.c,
//      });
//      emit(st); // notify per-symbol + global subscribers, exactly like demo
//    };
//
//  Charts, context, screens and the Flash Trade TP/SL engine all keep working
//  untouched because they only consume the public API above.
// ============================================================================

export const SYMBOLS = [
  { id: 'XAUUSD',   symbol: 'XAU/USD',   name: 'Gold',      category: 'Gold',   basePrice: 2384.40, decimals: 2, payout: 85, color: '#F5B700', tag: 'Au',    isDefault: true },
  { id: 'BTCUSDT',  symbol: 'BTC/USDT',  name: 'Bitcoin',   category: 'Crypto', basePrice: 96420.00, decimals: 2, payout: 85, color: '#F7931A', tag: 'BTC' },
  { id: 'ETHUSDT',  symbol: 'ETH/USDT',  name: 'Ethereum',  category: 'Crypto', basePrice: 3340.50,  decimals: 2, payout: 85, color: '#627EEA', tag: 'ETH' },
  { id: 'SOLUSDT',  symbol: 'SOL/USDT',  name: 'Solana',    category: 'Crypto', basePrice: 214.80,   decimals: 2, payout: 85, color: '#9945FF', tag: 'SOL' },
  { id: 'BNBUSDT',  symbol: 'BNB/USDT',  name: 'BNB',       category: 'Crypto', basePrice: 695.40,   decimals: 2, payout: 85, color: '#F0B90B', tag: 'BNB' },
  { id: 'XRPUSDT',  symbol: 'XRP/USDT',  name: 'XRP',       category: 'Crypto', basePrice: 2.4200,   decimals: 4, payout: 85, color: '#25A8E0', tag: 'XRP' },
  { id: 'DOGEUSDT', symbol: 'DOGE/USDT', name: 'Dogecoin',  category: 'Crypto', basePrice: 0.3850,   decimals: 4, payout: 85, color: '#C2A633', tag: 'DOGE' },
  { id: 'ADAUSDT',  symbol: 'ADA/USDT',  name: 'Cardano',   category: 'Crypto', basePrice: 0.9640,   decimals: 4, payout: 85, color: '#3468D1', tag: 'ADA' },
  { id: 'AVAXUSDT', symbol: 'AVAX/USDT', name: 'Avalanche', category: 'Crypto', basePrice: 42.75,    decimals: 2, payout: 85, color: '#E84142', tag: 'AVAX' },
];

export const DEFAULT_SYMBOL = 'XAUUSD';

export const CANDLE_HISTORY = 120;   // simulated historical candles per symbol
export const TICK_MS = 900;          // one simulated price tick every 900 ms
export const TICKS_PER_CANDLE = 6;   // a new candle starts every 6 ticks
export const CANDLE_MS = TICK_MS * TICKS_PER_CANDLE;

const state = {};          // id → { meta, candles, live, prevPrice, tickCount, subs }
const allSubs = new Set(); // global (all-symbols) subscribers
let engineTimer = null;

// ---------------------------------------------------------------------------
//  State bootstrap
// ---------------------------------------------------------------------------
function ensureState(id) {
  if (state[id]) return state[id];
  const meta = SYMBOLS.find((s) => s.id === id);
  if (!meta) throw new Error(`[nzar] Unknown symbol id: ${id}`);

  const now = Date.now();
  const t0 = now - CANDLE_HISTORY * CANDLE_MS;

  // Random-walk BACKWARDS from basePrice so the live feed always boots at the
  // exact spec'd default price (XAU/USD → 2384.40, BTC/USDT → 96420.00, ...).
  const candles = new Array(CANDLE_HISTORY);
  let close = meta.basePrice;
  for (let i = CANDLE_HISTORY - 1; i >= 0; i--) {
    const vol = meta.basePrice * 0.0011; // ~0.11% body volatility per candle
    const open = close + (Math.random() - 0.5) * 2 * vol;
    const high = Math.max(open, close) + Math.random() * vol * 0.55;
    const low = Math.min(open, close) - Math.random() * vol * 0.55;
    candles[i] = { t: t0 + i * CANDLE_MS, open, high, low, close };
    close = open;
  }

  const last = candles[CANDLE_HISTORY - 1];
  const live = {
    t: last.t + CANDLE_MS,
    open: last.close,
    high: last.close,
    low: last.close,
    close: last.close,
  };

  state[id] = { meta, candles, live, prevPrice: null, tickCount: 0, subs: new Set() };
  return state[id];
}

// ---------------------------------------------------------------------------
//  Snapshots
// ---------------------------------------------------------------------------
function snapshotOf(st) {
  const candles = st.candles.concat([st.live]); // 120 history + 1 live
  const price = st.live.close;
  const first = st.candles[0];
  return {
    id: st.meta.id,
    meta: st.meta,
    candles,
    price,
    prevPrice: st.prevPrice,
    changePct: ((price - first.open) / first.open) * 100,
  };
}

// ---------------------------------------------------------------------------
//  Simulated tick engine (replace with Binance WebSocket — see header)
// ---------------------------------------------------------------------------
function tickSymbol(st) {
  const { meta, live } = st;
  const vol = meta.basePrice * 0.00042; // per-tick volatility
  st.prevPrice = live.close;
  const next = live.close + (Math.random() - 0.5) * 2 * vol;
  live.close = Math.max(next, meta.basePrice * 0.05);
  live.high = Math.max(live.high, live.close);
  live.low = Math.min(live.low, live.close);

  st.tickCount += 1;
  if (st.tickCount % TICKS_PER_CANDLE === 0) {
    // Commit the live candle to history and start a fresh one.
    st.candles.push({ ...live });
    if (st.candles.length > CANDLE_HISTORY) st.candles.shift();
    st.live = {
      t: live.t + CANDLE_MS,
      open: live.close,
      high: live.close,
      low: live.close,
      close: live.close,
    };
  }
}

function emitTick() {
  const snaps = {};
  for (const id in state) snaps[id] = snapshotOf(state[id]);
  allSubs.forEach((cb) => cb(snaps));
  for (const id in state) {
    const snap = snaps[id];
    state[id].subs.forEach((cb) => cb(snap));
  }
}

function ensureEngine() {
  if (engineTimer) return;
  engineTimer = setInterval(() => {
    for (const id in state) tickSymbol(state[id]);
    emitTick();
  }, TICK_MS);
}

// ---------------------------------------------------------------------------
//  Public API (UI components use ONLY these)
// ---------------------------------------------------------------------------
export function getSymbolMeta(id) {
  return SYMBOLS.find((s) => s.id === id) || null;
}

export function getSnapshot(id) {
  const st = ensureState(id);
  return snapshotOf(st);
}

/** Subscribe to ticks of a single symbol. Returns an unsubscribe function. */
export function subscribe(id, cb) {
  const st = ensureState(id);
  st.subs.add(cb);
  ensureEngine();
  return () => st.subs.delete(cb);
}

/**
 * Subscribe to a map of ALL symbol snapshots on every tick.
 * Used by NzarContext for live prices + the Flash Trade TP/SL engine.
 */
export function subscribeAll(cb) {
  SYMBOLS.forEach((s) => ensureState(s.id));
  allSubs.add(cb);
  ensureEngine();
  return () => allSubs.delete(cb);
}

const marketDataSource = {
  SYMBOLS,
  DEFAULT_SYMBOL,
  CANDLE_HISTORY,
  TICK_MS,
  TICKS_PER_CANDLE,
  getSymbolMeta,
  getSnapshot,
  subscribe,
  subscribeAll,
};

export default marketDataSource;
