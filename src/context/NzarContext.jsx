// ============================================================================
//  NZR · Global App Context
// ============================================================================
//  Owns: demo balance, active flash trades, closed history, wallet
//  transactions, favorites, stats — with localStorage persistence.
//
//  Flash Trade engine (NO time duration — pure price-action targets):
//    · Entry deducts `invested` from demoBalance.
//    · Demo target offset = 0.08% of entry price (visible & quickly testable).
//        CALL → tp = entry × 1.0008   sl = entry × 0.9992
//        PUT  → tp = entry × 0.9992   sl = entry × 1.0008
//    · On EVERY market tick each active trade is evaluated:
//        price hits tpPrice → auto-close "TP HIT"  → credit invested × 1.85
//        price hits slPrice → auto-close "SL HIT"  → credit ₹0
//    · Floating P&L interpolates linearly between SL (-100%) and TP (+85%).
//    · Instant Cashout closes immediately at live P&L (invested + livePnL).
// ============================================================================
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_SYMBOL,
  getSnapshot,
  getSymbolMeta,
  subscribeAll,
} from '../data/marketDataSource';

const STORAGE_KEY = 'nzar_state_v1';
const TARGET_OFFSET_PCT = 0.0008; // 0.08% of entry price (demo)

const initialState = {
  demoBalance: 50000,
  activeTrades: [],
  closedTrades: [],
  walletTx: [],
  favorites: ['XAUUSD', 'BTCUSDT'],
  seq: 10240,
};

const round2 = (v) => Math.round(v * 100) / 100;
let txSeq = 0;
const mkTx = (type, amount, note, ref) => ({
  id: `TX-${Date.now().toString(36)}-${(txSeq += 1)}`,
  type,
  amount: round2(amount),
  note,
  ref: ref || null,
  at: Date.now(),
});

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        ...initialState,
        ...p,
        demoBalance: typeof p.demoBalance === 'number' ? p.demoBalance : 50000,
      };
    }
  } catch (e) {
    /* corrupted storage → fresh start */
  }
  return { ...initialState };
}

function persistState(s) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        demoBalance: s.demoBalance,
        activeTrades: s.activeTrades,
        closedTrades: s.closedTrades,
        walletTx: s.walletTx,
        favorites: s.favorites,
        seq: s.seq,
      })
    );
  } catch (e) {
    /* storage full / private mode — demo keeps running in memory */
  }
}

/** Progress 0..1 between SL and TP used for the animated bar (clamped). */
export function tradeProgress(t, price) {
  if (t.direction === 'CALL') {
    const span = t.tpPrice - t.slPrice;
    return Math.max(0, Math.min(1, (price - t.slPrice) / span));
  }
  const span = t.slPrice - t.tpPrice;
  return Math.max(0, Math.min(1, (t.slPrice - price) / span));
}

/** Floating P&L interpolated linearly between SL (-100%) and TP (+85%). */
export function tradeLivePnL(t, price) {
  const p = tradeProgress(t, price);
  return t.invested * (-1 + (1 + t.payout / 100) * p);
}

export const fmtINR = (v, dec = 2) =>
  Number(v).toLocaleString('en-IN', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });

export const fmtWhen = (ts) =>
  new Date(ts).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

const NzarCtx = createContext(null);
export const useNzar = () => useContext(NzarCtx);

export function NzarProvider({ children }) {
  const [tab, setTab] = useState('trade');
  const [selectedSymbol, setSelectedSymbol] = useState(DEFAULT_SYMBOL);
  const [state, setState] = useState(loadPersisted);
  const [prices, setPrices] = useState({});
  const [comingSoon, setComingSoon] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);

  const stateRef = useRef(state);
  const pricesRef = useRef(prices);
  const toastTimer = useRef(0);

  // Keep refs in sync with the latest render (mirror refs for tick callbacks
  // that must never read stale state).
  stateRef.current = state;
  pricesRef.current = prices;

  const showToast = useCallback((msg) => {
    setToastMsg({ msg, key: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // ---- localStorage persistence (only on persisted slices) ---------------
  useEffect(() => {
    persistState(state);
  }, [state]);

  // ---- Market engine + live prices + TP/SL auto-close ---------------------
  useEffect(() => {
    const unsub = subscribeAll((snaps) => {
      setPrices(snaps);
      evaluateTrades(snaps);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const evaluateTrades = (snaps) => {
    const cur = stateRef.current;
    if (!cur.activeTrades.length) return;

    let anyClose = false;
    let anyTP = false;
    for (const t of cur.activeTrades) {
      const p = snaps[t.symbolId] && snaps[t.symbolId].price;
      if (p == null) continue;
      let hit = null;
      if (t.direction === 'CALL') {
        if (p >= t.tpPrice) hit = 'TP';
        else if (p <= t.slPrice) hit = 'SL';
      } else {
        if (p <= t.tpPrice) hit = 'TP';
        else if (p >= t.slPrice) hit = 'SL';
      }
      if (hit) {
        anyClose = true;
        if (hit === 'TP') anyTP = true;
      }
    }
    if (!anyClose) return;

    // Functional setState → race-safe against trades placed mid-tick.
    setState((s) => {
      let credit = 0;
      const newTx = [];
      const newlyClosed = [];
      const stillActive = [];
      for (const at of s.activeTrades) {
        const p = snaps[at.symbolId] && snaps[at.symbolId].price;
        let hit = null;
        if (p != null) {
          if (at.direction === 'CALL') {
            if (p >= at.tpPrice) hit = 'TP';
            else if (p <= at.slPrice) hit = 'SL';
          } else {
            if (p <= at.tpPrice) hit = 'TP';
            else if (p >= at.slPrice) hit = 'SL';
          }
        }
        if (!hit) {
          stillActive.push(at);
        } else if (hit === 'TP') {
          const win = round2(at.invested * (1 + at.payout / 100));
          credit += win;
          newTx.push(mkTx('tp_credit', win, `TP HIT · ${at.symbol} ${at.direction}`, at.id));
          newlyClosed.push({
            ...at,
            closePrice: p,
            closeReason: 'TP_HIT',
            pnl: round2(win - at.invested),
            closedAt: Date.now(),
          });
        } else {
          newTx.push(mkTx('sl_hit', 0, `SL HIT · ${at.symbol} ${at.direction}`, at.id));
          newlyClosed.push({
            ...at,
            closePrice: p,
            closeReason: 'SL_HIT',
            pnl: -at.invested,
            closedAt: Date.now(),
          });
        }
      }
      return {
        ...s,
        activeTrades: stillActive,
        closedTrades: [...newlyClosed, ...s.closedTrades],
        demoBalance: round2(s.demoBalance + credit),
        walletTx: [...newTx, ...s.walletTx],
      };
    });

    if (anyTP) showToast('🎯 TP HIT! Profit credited to demo balance');
    else showToast('⛔ SL HIT — trade closed at -100%');
  };

  // ---- Actions -------------------------------------------------------------
  const placeTrade = useCallback(
    (symbolId, direction, invested) => {
      const meta = getSymbolMeta(symbolId);
      const snap = getSnapshot(symbolId);
      if (!meta || !snap) return;
      const amt = Math.round(Number(invested));
      if (!Number.isFinite(amt) || amt < 10 || amt > 500) {
        showToast('Investment must be between ₹10 and ₹500');
        return;
      }
      if (amt > stateRef.current.demoBalance) {
        showToast('Insufficient demo balance — top up from Wallet');
        return;
      }
      const price = snap.price;
      const off = price * TARGET_OFFSET_PCT;
      const seq = stateRef.current.seq + 1;
      const trade = {
        id: `NZ-${seq}`,
        symbolId,
        symbol: meta.symbol,
        name: meta.name,
        decimals: meta.decimals,
        direction, // 'CALL' | 'PUT'
        invested: amt,
        payout: meta.payout,
        entryPrice: price,
        tpPrice: direction === 'CALL' ? price + off : price - off,
        slPrice: direction === 'CALL' ? price - off : price + off,
        entryTime: snap.candles[snap.candles.length - 1].t,
        openedAt: Date.now(),
      };
      setState((s) => ({
        ...s,
        seq,
        demoBalance: round2(s.demoBalance - amt),
        activeTrades: [trade, ...s.activeTrades],
        walletTx: [
          mkTx('entry', -amt, `Trade Entry · ${meta.symbol} ${direction}`, trade.id),
          ...s.walletTx,
        ],
      }));
      showToast(
        `${direction === 'CALL' ? '▲ Call' : '▼ Put'} placed · ₹${amt} on ${meta.symbol}`
      );
    },
    [showToast]
  );

  const cashout = useCallback(
    (tradeId) => {
      const t = stateRef.current.activeTrades.find((x) => x.id === tradeId);
      if (!t) return;
      const snap = pricesRef.current[t.symbolId];
      const p = snap && snap.price;
      if (p == null) return;
      const pnl = round2(tradeLivePnL(t, p));
      const credit = round2(t.invested + pnl);
      setState((s) => ({
        ...s,
        activeTrades: s.activeTrades.filter((x) => x.id !== tradeId),
        closedTrades: [
          { ...t, closePrice: p, closeReason: 'CASHOUT', pnl, closedAt: Date.now() },
          ...s.closedTrades,
        ],
        demoBalance: round2(s.demoBalance + credit),
        walletTx: [
          mkTx('cashout', credit, `Instant Cashout · ${t.symbol}`, t.id),
          ...s.walletTx,
        ],
      }));
      showToast(`⚡ Cashout complete · ₹${fmtINR(credit)} credited`);
    },
    [showToast]
  );

  const deposit = useCallback(
    (amount, method) => {
      const amt = Math.round(Number(amount));
      if (!Number.isFinite(amt) || amt <= 0) return;
      setState((s) => ({
        ...s,
        demoBalance: round2(s.demoBalance + amt),
        walletTx: [mkTx('deposit', amt, `Deposit via ${method}`), ...s.walletTx],
      }));
      showToast(`✅ ₹${fmtINR(amt, 0)} added via ${method} (demo)`);
    },
    [showToast]
  );

  const withdraw = useCallback(
    (amount) => {
      const amt = Math.round(Number(amount));
      if (!Number.isFinite(amt) || amt <= 0) return;
      if (amt > stateRef.current.demoBalance) {
        showToast('Withdrawal exceeds demo balance');
        return;
      }
      setState((s) => ({
        ...s,
        demoBalance: round2(s.demoBalance - amt),
        walletTx: [mkTx('withdraw', -amt, 'Withdrawal to bank'), ...s.walletTx],
      }));
      showToast(`↗ ₹${fmtINR(amt, 0)} withdrawn from demo balance`);
    },
    [showToast]
  );

  const topUp = useCallback(() => {
    setState((s) => ({
      ...s,
      demoBalance: round2(s.demoBalance + 50000),
      walletTx: [mkTx('bonus', 50000, 'Demo top-up +₹50,000'), ...s.walletTx],
    }));
    showToast('🎁 +₹50,000 demo funds added');
  }, [showToast]);

  const resetAll = useCallback(() => {
    setState({ ...initialState, seq: 10240, favorites: [...initialState.favorites] });
    showToast('♻ Demo data reset — balance restored to ₹50,000');
  }, [showToast]);

  const toggleFavorite = useCallback((symbolId) => {
    setState((s) => ({
      ...s,
      favorites: s.favorites.includes(symbolId)
        ? s.favorites.filter((x) => x !== symbolId)
        : [...s.favorites, symbolId],
    }));
  }, []);

  // ---- Derived data --------------------------------------------------------
  const activeTradesLive = useMemo(
    () =>
      state.activeTrades.map((t) => {
        const snap = prices[t.symbolId];
        const p = snap ? snap.price : null;
        return {
          ...t,
          livePrice: p,
          livePnL: p != null ? tradeLivePnL(t, p) : null,
          progress: p != null ? tradeProgress(t, p) : 0.5,
        };
      }),
    [state.activeTrades, prices]
  );

  const stats = useMemo(() => {
    const total = state.closedTrades.length + state.activeTrades.length;
    const closed = state.closedTrades;
    const wins = closed.filter((t) => t.closeReason === 'TP_HIT').length;
    const winRate = closed.length ? Math.round((wins / closed.length) * 100) : 0;
    const rank =
      total >= 100
        ? 'Diamond'
        : total >= 50
        ? 'Platinum'
        : total >= 25
        ? 'Gold'
        : total >= 10
        ? 'Silver'
        : 'Rookie';
    return { total, winRate, rank };
  }, [state.closedTrades, state.activeTrades]);

  const value = useMemo(
    () => ({
      tab,
      setTab,
      selectedSymbol,
      setSelectedSymbol,
      demoBalance: state.demoBalance,
      activeTrades: activeTradesLive,
      closedTrades: state.closedTrades,
      walletTx: state.walletTx,
      favorites: state.favorites,
      prices,
      stats,
      comingSoon,
      setComingSoon,
      toastMsg,
      showToast,
      placeTrade,
      cashout,
      deposit,
      withdraw,
      topUp,
      resetAll,
      toggleFavorite,
    }),
    [
      tab,
      selectedSymbol,
      state,
      activeTradesLive,
      prices,
      stats,
      comingSoon,
      toastMsg,
      showToast,
      placeTrade,
      cashout,
      deposit,
      withdraw,
      topUp,
      resetAll,
      toggleFavorite,
    ]
  );

  return <NzarCtx.Provider value={value}>{children}</NzarCtx.Provider>;
}
