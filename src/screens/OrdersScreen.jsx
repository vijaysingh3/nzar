import React, { useState } from 'react';
import { Clock, Zap } from 'lucide-react';
import { fmtINR, fmtWhen, useNzar } from '../context/NzarContext';

const BADGES = {
  TP_HIT: {
    label: 'TP HIT',
    cls: 'text-nz-up border-nz-up/40 bg-nz-up/10',
  },
  SL_HIT: {
    label: 'SL HIT',
    cls: 'text-nz-down border-nz-down/40 bg-nz-down/10',
  },
  CASHOUT: {
    label: 'CASHOUT',
    cls: 'text-nz-gold border-nz-gold/40 bg-nz-gold/10',
  },
};

export default function OrdersScreen() {
  const { activeTrades, closedTrades, cashout } = useNzar();
  const [tab, setTab] = useState('active'); // 'active' | 'closed'
  const [sheetId, setSheetId] = useState(null);

  const sheetTrade =
    [...activeTrades, ...closedTrades].find((t) => t.id === sheetId) || null;

  const tabBtn = (id, label, count) => (
    <button
      key={id}
      onClick={() => setTab(id)}
      className={`flex-1 py-2 rounded-lg text-[11.5px] font-bold transition ${
        tab === id
          ? 'bg-nz-elevated border border-nz-gold/40 text-nz-gold'
          : 'text-nz-textMuted'
      }`}
    >
      {label} ({count})
    </button>
  );

  return (
    <div className="p-4 space-y-3">
      <div className="px-0.5">
        <h1 className="text-[19px] font-extrabold tracking-tight">Orders</h1>
        <p className="text-[11px] text-nz-textMuted">
          Flash trades · auto TP +85% / SL -100% · no time limit
        </p>
      </div>

      {/* tabs */}
      <div className="flex gap-1.5 rounded-xl bg-nz-panel border border-nz-border p-1">
        {tabBtn('active', 'Active', activeTrades.length)}
        {tabBtn('closed', 'Closed History', closedTrades.length)}
      </div>

      {/* active cards */}
      {tab === 'active' && (
        <div className="space-y-2.5">
          {activeTrades.length === 0 && (
            <div className="rounded-2xl border border-nz-border bg-nz-panel p-8 text-center">
              <div className="text-[13px] font-semibold text-nz-textSecondary">
                No active trades
              </div>
              <div className="mt-1 text-[11px] text-nz-textMuted">
                Place a Flash Trade from the Trade tab — TP & SL are set
                automatically.
              </div>
            </div>
          )}
          {activeTrades.map((t) => {
            const pnl = t.livePnL ?? 0;
            const prog = t.progress ?? 0.5;
            const livePct = t.livePrice != null ? (pnl / t.invested) * 100 : 0;
            return (
              <div
                key={t.id}
                onClick={() => setSheetId(t.id)}
                className="rounded-2xl border border-nz-border bg-nz-panel p-3.5 active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-nz-textSecondary">
                        #{t.id}
                      </span>
                      <span
                        className={`text-[8.5px] font-extrabold px-1.5 py-0.5 rounded border ${
                          t.direction === 'CALL'
                            ? 'text-nz-up border-nz-up/40 bg-nz-up/10'
                            : 'text-nz-down border-nz-down/40 bg-nz-down/10'
                        }`}
                      >
                        {t.direction === 'CALL' ? '▲ CALL' : '▼ PUT'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[13.5px] font-bold">
                      {t.symbol}
                    </div>
                    <div className="text-[10px] text-nz-textMuted flex items-center gap-1">
                      <Clock size={10} /> {fmtWhen(t.openedAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-[15px] font-extrabold tabular-nums ${
                        pnl >= 0 ? 'text-nz-up' : 'text-nz-down'
                      }`}
                    >
                      {pnl >= 0 ? '+' : '−'}₹{fmtINR(Math.abs(pnl))}
                    </div>
                    <div className="text-[9.5px] text-nz-textMuted tabular-nums">
                      {livePct >= 0 ? '+' : ''}
                      {livePct.toFixed(1)}% · ₹{t.invested}
                    </div>
                  </div>
                </div>

                {/* animated SL → TP progress bar */}
                <div className="mt-3">
                  <div className="relative h-1.5 rounded-full bg-gradient-to-r from-nz-down/70 via-[#3D4654] to-nz-up/70">
                    <div
                      className="absolute top-1/2 w-3 h-3 rounded-full bg-white border-2 border-nz-bg shadow transition-all duration-700 ease-linear"
                      style={{
                        left: `${clampPct(prog * 100)}%`,
                        transform: 'translate(-50%, -50%)',
                      }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[8.5px] font-bold">
                    <span className="text-nz-down">SL −100%</span>
                    <span className="text-nz-textMuted tabular-nums">
                      {Math.round(prog * 100)}%
                    </span>
                    <span className="text-nz-up">TP +85%</span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <ValueCell label="Entry" value={t.entryPrice.toFixed(t.decimals)} />
                  <ValueCell
                    label="TP"
                    value={t.tpPrice.toFixed(t.decimals)}
                    color="text-nz-up"
                  />
                  <ValueCell
                    label="SL"
                    value={t.slPrice.toFixed(t.decimals)}
                    color="text-nz-down"
                  />
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    cashout(t.id);
                  }}
                  className="mt-3 w-full py-2.5 rounded-xl border border-nz-gold/50 bg-nz-gold/10 text-nz-gold text-[11.5px] font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <Zap size={13} /> Instant Cashout · ₹
                  {fmtINR(t.invested + (t.livePnL ?? 0))}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* closed cards */}
      {tab === 'closed' && (
        <div className="space-y-2.5">
          {closedTrades.length === 0 && (
            <div className="rounded-2xl border border-nz-border bg-nz-panel p-8 text-center">
              <div className="text-[13px] font-semibold text-nz-textSecondary">
                No closed trades yet
              </div>
              <div className="mt-1 text-[11px] text-nz-textMuted">
                Closed trades appear here with TP HIT / SL HIT / CASHOUT badges.
              </div>
            </div>
          )}
          {closedTrades.map((t) => {
            const badge = BADGES[t.closeReason] || BADGES.CASHOUT;
            return (
              <div
                key={t.id}
                onClick={() => setSheetId(t.id)}
                className="rounded-2xl border border-nz-border bg-nz-panel p-3.5 active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-nz-textSecondary">
                        #{t.id}
                      </span>
                      <span
                        className={`text-[8.5px] font-extrabold px-1.5 py-0.5 rounded border ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[13.5px] font-bold">
                      {t.symbol}
                      <span className="text-[11px] text-nz-textMuted font-medium">
                        {' '}
                        · {t.direction === 'CALL' ? '▲ Call' : '▼ Put'}
                      </span>
                    </div>
                    <div className="text-[10px] text-nz-textMuted flex items-center gap-1">
                      <Clock size={10} /> {fmtWhen(t.closedAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-[15px] font-extrabold tabular-nums ${
                        t.pnl >= 0 ? 'text-nz-up' : 'text-nz-down'
                      }`}
                    >
                      {t.pnl >= 0 ? '+' : '−'}₹{fmtINR(Math.abs(t.pnl))}
                    </div>
                    <div className="text-[9.5px] text-nz-textMuted">
                      invested ₹{t.invested}
                    </div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <ValueCell label="Entry" value={t.entryPrice.toFixed(t.decimals)} />
                  <ValueCell label="Close" value={t.closePrice.toFixed(t.decimals)} />
                  <ValueCell
                    label="Payout"
                    value={`₹${fmtINR(t.invested + t.pnl)}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ---------------- order details bottom sheet ---------------- */}
      {sheetTrade && (
        <div
          className="fixed inset-0 z-50 anim-fade"
          onClick={() => setSheetId(null)}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" />
          <div
            className="absolute bottom-0 inset-x-0 mx-auto w-full max-w-[430px] bg-nz-panel border-t border-nz-border rounded-t-2xl anim-sheet px-5 pb-6 pt-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-nz-border mx-auto mb-4" />
            <OrderSheet trade={sheetTrade} onCashout={cashout} />
          </div>
        </div>
      )}
    </div>
  );
}

function clampPct(v) {
  return Math.max(2, Math.min(98, v));
}

function ValueCell({ label, value, color = 'text-nz-textPrimary' }) {
  return (
    <div className="rounded-lg bg-nz-elevated border border-nz-border py-1.5">
      <div className="text-[8.5px] text-nz-textMuted font-bold uppercase tracking-wider">
        {label}
      </div>
      <div className={`text-[11.5px] font-bold tabular-nums ${color}`}>
        {value}
      </div>
    </div>
  );
}

function OrderSheet({ trade: t, onCashout }) {
  const badge = BADGES[t.closeReason];
  const isOpen = !t.closeReason;
  const pnl = isOpen ? t.livePnL : t.pnl;
  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[15px] font-bold">
            {t.symbol}{' '}
            <span className="text-[11px] text-nz-textMuted">· Order Details</span>
          </div>
          <div className="font-mono text-[11px] text-nz-textSecondary">#{t.id}</div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span
            className={`text-[9px] font-extrabold px-2 py-1 rounded border ${
              t.direction === 'CALL'
                ? 'text-nz-up border-nz-up/40 bg-nz-up/10'
                : 'text-nz-down border-nz-down/40 bg-nz-down/10'
            }`}
          >
            {t.direction === 'CALL' ? '▲ CALL / UP' : '▼ PUT / DOWN'}
          </span>
          {badge && (
            <span
              className={`text-[9px] font-extrabold px-2 py-1 rounded border ${badge.cls}`}
            >
              {badge.label}
            </span>
          )}
          {isOpen && (
            <span className="text-[9px] font-extrabold px-2 py-1 rounded border border-nz-gold/40 bg-nz-gold/10 text-nz-gold">
              LIVE
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
        <SheetRow label="Invested" value={`₹${fmtINR(t.invested)}`} />
        <SheetRow label="Payout Rate" value={`${t.payout}%`} />
        <SheetRow label="Entry Price" value={t.entryPrice.toFixed(t.decimals)} />
        <SheetRow
          label="Entry Time"
          value={fmtWhen(t.openedAt)}
        />
        <SheetRow
          label="TP Price"
          value={t.tpPrice.toFixed(t.decimals)}
          color="text-nz-up"
        />
        <SheetRow
          label="SL Price"
          value={t.slPrice.toFixed(t.decimals)}
          color="text-nz-down"
        />
        {isOpen ? (
          <>
            <SheetRow
              label="Live Price"
              value={t.livePrice != null ? t.livePrice.toFixed(t.decimals) : '—'}
            />
            <SheetRow
              label="Live P&L"
              value={
                pnl == null
                  ? '…'
                  : `${pnl >= 0 ? '+' : '−'}₹${fmtINR(Math.abs(pnl))}`
              }
              color={pnl != null && pnl >= 0 ? 'text-nz-up' : 'text-nz-down'}
            />
          </>
        ) : (
          <>
            <SheetRow label="Close Price" value={t.closePrice.toFixed(t.decimals)} />
            <SheetRow
              label="Final P&L"
              value={`${pnl >= 0 ? '+' : '−'}₹${fmtINR(Math.abs(pnl))}`}
              color={pnl >= 0 ? 'text-nz-up' : 'text-nz-down'}
            />
            <SheetRow label="Closed" value={fmtWhen(t.closedAt)} />
          </>
        )}
      </div>

      {isOpen && (
        <button
          onClick={() => onCashout(t.id)}
          className="mt-5 w-full py-3 rounded-xl border border-nz-gold/50 bg-nz-gold/10 text-nz-gold text-[12.5px] font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
        >
          <Zap size={14} /> Instant Cashout · ₹
          {fmtINR(t.invested + (t.livePnL ?? 0))}
        </button>
      )}
    </div>
  );
}

function SheetRow({ label, value, color = 'text-nz-textPrimary' }) {
  return (
    <div className="flex items-center justify-between border-b border-nz-border/60 pb-2">
      <span className="text-[11px] text-nz-textMuted">{label}</span>
      <span className={`text-[12px] font-bold tabular-nums ${color}`}>
        {value}
      </span>
    </div>
  );
}
