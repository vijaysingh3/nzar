import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  CheckCircle2,
  ChevronDown,
  Info,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { SYMBOLS, getSymbolMeta } from '../data/marketDataSource';
import { useNzar } from '../context/NzarContext';
import FloatableCandleChart from '../components/FloatableCandleChart';

const CHIPS = [10, 20, 50, 100, 200, 500];
const clampInvest = (v) => Math.max(10, Math.min(500, v));

export default function TradeScreen() {
  const {
    demoBalance,
    prices,
    activeTrades,
    selectedSymbol,
    setSelectedSymbol,
    placeTrade,
    setComingSoon,
    showToast,
  } = useNzar();

  const [invest, setInvest] = useState(100);
  const [expandedId, setExpandedId] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const meta = getSymbolMeta(selectedSymbol);
  const snap = prices[selectedSymbol];
  const dec = meta.decimals;
  const price = snap ? snap.price : meta.basePrice;
  const changePct = snap ? snap.changePct : 0;
  const tickingUp = snap ? snap.price >= (snap.prevPrice ?? snap.price) : true;
  const off = price * 0.0008;
  const tpPrev = price + off;
  const slPrev = price - off;

  const chartTrades = activeTrades.filter((t) => t.symbolId === selectedSymbol);
  const handleToggleDot = (id) =>
    setExpandedId((prev) => (id == null ? null : prev === id ? null : id));

  const chipCls = (active) =>
    `py-1.5 rounded-lg text-[11.5px] font-bold tabular-nums border transition ${
      active
        ? 'bg-nz-gold/15 border-nz-gold/50 text-nz-gold'
        : 'bg-nz-elevated border-nz-border text-nz-textSecondary'
    }`;

  return (
    <div className="p-4 space-y-3">
      {/* ---------------- header: Nzar + bell ---------------- */}
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-nz-gold to-[#B8860B] flex items-center justify-center text-[#0B0F14] font-black text-lg shadow-[0_4px_14px_-4px_rgba(245,183,0,0.55)]">
            N
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[17px] font-extrabold tracking-tight">
                Nzar
              </span>
              <span className="text-[8.5px] font-bold text-nz-gold bg-nz-gold/10 border border-nz-gold/30 rounded px-1 py-px">
                DEMO
              </span>
            </div>
            <span className="text-[10px] text-nz-textMuted">
              Flash Trade Simulator
            </span>
          </div>
        </div>
        <button
          onClick={() => showToast('🔔 No new notifications')}
          className="relative w-9 h-9 rounded-xl bg-nz-panel border border-nz-border flex items-center justify-center text-nz-textSecondary active:scale-95 transition"
          aria-label="Notifications"
        >
          <Bell size={17} />
          <span className="absolute top-2 right-2.5 w-1.5 h-1.5 rounded-full bg-nz-down" />
        </button>
      </div>

      {/* ---------------- asset selector card ---------------- */}
      <div className="rounded-2xl border border-nz-border bg-nz-panel p-3">
        <button
          onClick={() => setPickerOpen(true)}
          aria-label="Select asset"
          className="w-full flex items-center gap-3 active:opacity-80 transition"
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-[11px] font-extrabold text-[#0B0F14] shrink-0"
            style={{ background: meta.color }}
          >
            {meta.tag}
          </div>
          <div className="flex-1 text-left min-w-0">
            <div className="text-[15px] font-bold leading-tight">
              {meta.symbol}{' '}
              <span className="text-nz-textMuted text-[11px] font-medium">
                · {meta.name}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[13px] font-semibold tabular-nums ${
                  tickingUp ? 'text-nz-up' : 'text-nz-down'
                }`}
              >
                {price.toFixed(dec)}
              </span>
              <span
                className={`text-[10px] tabular-nums ${
                  changePct >= 0 ? 'text-nz-up' : 'text-nz-down'
                }`}
              >
                ({changePct >= 0 ? '+' : ''}
                {changePct.toFixed(2)}%)
              </span>
            </div>
          </div>
          <ChevronDown size={18} className="text-nz-textMuted" />
        </button>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex-1 rounded-xl bg-nz-elevated border border-nz-border px-3 py-1.5">
            <div className="text-[9px] text-nz-textMuted font-semibold uppercase tracking-wider">
              Demo Account
            </div>
            <div className="text-[13px] font-bold tabular-nums">
              ₹{demoBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* mode switcher */}
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-nz-elevated border border-nz-border p-1">
          <button className="py-1.5 rounded-lg bg-nz-gold/15 border border-nz-gold/40 text-nz-gold text-[10.5px] font-bold flex items-center justify-center gap-1">
            ⚡ Flash Trade
          </button>
          <button
            onClick={() => setComingSoon(true)}
            className="py-1.5 rounded-lg text-nz-textMuted text-[10.5px] font-bold flex items-center justify-center gap-1"
          >
            🔒 Leverage Mode
          </button>
        </div>
      </div>

      {/* ---------------- floatable candlestick chart ---------------- */}
      <div className="rounded-2xl border border-nz-border bg-nz-panel overflow-hidden">
        <div className="relative h-[44vh] min-h-[270px] max-h-[430px]">
          <FloatableCandleChart
            symbolId={selectedSymbol}
            meta={meta}
            trades={chartTrades}
            expandedId={expandedId}
            onToggle={handleToggleDot}
          />
        </div>
        <div className="flex items-center justify-center gap-1.5 h-7 border-t border-nz-border bg-nz-nav text-nz-textMuted text-[10px]">
          <Info size={11} />
          Tap dot to view TP/SL lines · drag to pan · pinch / scroll to zoom
        </div>
      </div>

      {/* ---------------- investment ---------------- */}
      <div className="rounded-2xl border border-nz-border bg-nz-panel p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-bold">Investment</span>
          <span className="text-[10px] text-nz-textMuted">
            Min ₹10 · Max ₹500
          </span>
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <button
            onClick={() => setInvest((v) => clampInvest(v - 10))}
            className="w-11 h-11 rounded-xl bg-nz-elevated border border-nz-border flex items-center justify-center text-nz-textSecondary active:scale-95 transition"
            aria-label="Decrease investment"
          >
            <Minus size={18} />
          </button>
          <div className="flex-1 h-11 rounded-xl bg-nz-elevated border border-nz-border flex items-center justify-center">
            <span className="text-[18px] font-extrabold tabular-nums">
              ₹{invest}
            </span>
          </div>
          <button
            onClick={() => setInvest((v) => clampInvest(v + 10))}
            className="w-11 h-11 rounded-xl bg-nz-elevated border border-nz-border flex items-center justify-center text-nz-textSecondary active:scale-95 transition"
            aria-label="Increase investment"
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="mt-2.5 grid grid-cols-6 gap-1.5">
          {CHIPS.map((v) => (
            <button
              key={v}
              onClick={() => setInvest(v)}
              className={chipCls(invest === v)}
            >
              ₹{v}
            </button>
          ))}
        </div>
      </div>

      {/* ---------------- auto targets ---------------- */}
      <div className="rounded-2xl border border-nz-border bg-nz-panel p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-bold flex items-center gap-1.5">
            ⚡ Auto Targets
          </span>
          <span className="text-[9.5px] text-nz-textMuted font-semibold">
            TP +85% | SL -100% • No Time Limit
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-nz-up/10 border border-nz-up/30 px-3 py-2">
            <div className="text-[9px] font-bold text-nz-up">
              ▲ TAKE PROFIT +85%
            </div>
            <div className="text-[12.5px] font-bold tabular-nums text-nz-up">
              +₹{(invest * 0.85).toFixed(2)} @ ≈{tpPrev.toFixed(dec)}
            </div>
          </div>
          <div className="rounded-xl bg-nz-down/10 border border-nz-down/30 px-3 py-2">
            <div className="text-[9px] font-bold text-nz-down">
              ▼ STOP LOSS -100%
            </div>
            <div className="text-[12.5px] font-bold tabular-nums text-nz-down">
              −₹{invest.toFixed(2)} @ ≈{slPrev.toFixed(dec)}
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- CALL / PUT ---------------- */}
      <div className="flex gap-2.5 pb-1">
        <button
          onClick={() => placeTrade(selectedSymbol, 'CALL', invest)}
          className="flex-1 rounded-xl bg-nz-up py-3 flex flex-col items-center text-[#03130A] active:scale-[0.98] transition shadow-[0_6px_20px_-6px_rgba(0,200,117,0.45)]"
        >
          <span className="flex items-center gap-1 text-[15px] font-extrabold">
            <ArrowUp size={17} strokeWidth={3} /> CALL
          </span>
          <span className="text-[9.5px] font-bold opacity-65">UP (Buy)</span>
        </button>
        <button
          onClick={() => placeTrade(selectedSymbol, 'PUT', invest)}
          className="flex-1 rounded-xl bg-nz-down py-3 flex flex-col items-center text-[#2A060D] active:scale-[0.98] transition shadow-[0_6px_20px_-6px_rgba(255,59,92,0.45)]"
        >
          <span className="flex items-center gap-1 text-[15px] font-extrabold">
            <ArrowDown size={17} strokeWidth={3} /> PUT
          </span>
          <span className="text-[9.5px] font-bold opacity-65">DOWN (Sell)</span>
        </button>
      </div>

      {/* ---------------- asset picker bottom sheet ---------------- */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 anim-fade" onClick={() => setPickerOpen(false)}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" />
          <div
            className="absolute bottom-0 inset-x-0 mx-auto w-full max-w-[430px] bg-nz-panel border-t border-nz-border rounded-t-2xl anim-sheet max-h-[70vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 pb-2">
              <span className="text-[15px] font-bold">Select Asset</span>
              <button
                onClick={() => setPickerOpen(false)}
                className="w-8 h-8 rounded-lg bg-nz-elevated border border-nz-border flex items-center justify-center text-nz-textSecondary"
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <div className="overflow-y-auto no-scrollbar px-3 pb-4">
              {SYMBOLS.map((s) => {
                const sp = prices[s.id];
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      setSelectedSymbol(s.id);
                      setPickerOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-xl mb-1 border transition ${
                      s.id === selectedSymbol
                        ? 'bg-nz-elevated border-nz-gold/40'
                        : 'bg-transparent border-transparent'
                    }`}
                  >
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-extrabold text-[#0B0F14] shrink-0"
                      style={{ background: s.color }}
                    >
                      {s.tag}
                    </div>
                    <div className="flex-1 text-left min-w-0">
                      <div className="text-[13.5px] font-bold">{s.symbol}</div>
                      <div className="text-[10.5px] text-nz-textMuted">
                        {s.name} · Payout {s.payout}%
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[13px] font-semibold tabular-nums">
                        {sp ? sp.price.toFixed(s.decimals) : '—'}
                      </div>
                      <div
                        className={`text-[10px] tabular-nums ${
                          sp && sp.changePct >= 0 ? 'text-nz-up' : 'text-nz-down'
                        }`}
                      >
                        {sp
                          ? `${sp.changePct >= 0 ? '+' : ''}${sp.changePct.toFixed(2)}%`
                          : ''}
                      </div>
                    </div>
                    {s.id === selectedSymbol && (
                      <CheckCircle2 size={16} className="text-nz-gold" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
