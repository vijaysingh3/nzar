import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  Gift,
  History,
  Landmark,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { fmtINR, fmtWhen, useNzar } from '../context/NzarContext';

const PRESETS = [100, 500, 1000, 2000, 5000, 10000];

const METHODS = [
  { id: 'UPI', Icon: Smartphone, sub: 'Instant · UPI ID' },
  { id: 'Net Banking', Icon: Landmark, sub: 'All major banks' },
  { id: 'Instant Transfer', Icon: Zap, sub: 'Card / wallet' },
];

const TX_META = {
  deposit: { Icon: ArrowDownCircle, color: 'text-nz-up' },
  withdraw: { Icon: ArrowUpCircle, color: 'text-nz-down' },
  entry: { Icon: Zap, color: 'text-nz-textSecondary' },
  tp_credit: { Icon: TrendingUp, color: 'text-nz-up' },
  sl_hit: { Icon: TrendingDown, color: 'text-nz-down' },
  cashout: { Icon: Banknote, color: 'text-nz-gold' },
  bonus: { Icon: Gift, color: 'text-nz-gold' },
};

export default function WalletScreen() {
  const { demoBalance, walletTx, deposit, withdraw, topUp } = useNzar();
  const [panel, setPanel] = useState(null); // 'deposit' | 'withdraw' | null
  const [amount, setAmount] = useState(500);
  const [method, setMethod] = useState('UPI');

  const txList = walletTx.slice(0, 30);

  return (
    <div className="p-4 space-y-3">
      <div className="px-0.5">
        <h1 className="text-[19px] font-extrabold tracking-tight">Wallet</h1>
        <p className="text-[11px] text-nz-textMuted">
          Simulated funds · no real money involved
        </p>
      </div>

      {/* balance card */}
      <div className="rounded-2xl border border-nz-border bg-gradient-to-br from-nz-panel to-[#151E2B] p-4">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] text-nz-textMuted font-semibold uppercase tracking-wider">
            Demo Balance
          </span>
          <span className="text-[8.5px] font-bold text-nz-gold bg-nz-gold/10 border border-nz-gold/30 rounded px-1.5 py-px">
            ₹ DEMO
          </span>
        </div>
        <div className="mt-1 text-[27px] font-extrabold tabular-nums leading-tight">
          ₹{fmtINR(demoBalance)}
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-1.5">
          <button
            onClick={() => {
              setPanel(panel === 'deposit' ? null : 'deposit');
              setAmount(500);
            }}
            className={`py-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1 active:scale-95 transition ${
              panel === 'deposit'
                ? 'bg-nz-up/15 border-nz-up/50 text-nz-up'
                : 'bg-nz-elevated border-nz-border text-nz-textSecondary'
            }`}
          >
            <ArrowDownCircle size={13} /> Deposit
          </button>
          <button
            onClick={() => {
              setPanel(panel === 'withdraw' ? null : 'withdraw');
              setAmount(500);
            }}
            className={`py-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1 active:scale-95 transition ${
              panel === 'withdraw'
                ? 'bg-nz-down/15 border-nz-down/50 text-nz-down'
                : 'bg-nz-elevated border-nz-border text-nz-textSecondary'
            }`}
          >
            <ArrowUpCircle size={13} /> Withdraw
          </button>
          <button
            onClick={topUp}
            className="py-2 rounded-xl text-[11px] font-bold border bg-nz-elevated border-nz-border text-nz-gold flex items-center justify-center gap-1 active:scale-95 transition"
          >
            <Gift size={13} /> Reset (+₹50k)
          </button>
        </div>
      </div>

      {/* deposit panel */}
      {panel === 'deposit' && (
        <div className="rounded-2xl border border-nz-border bg-nz-panel p-3.5 anim-pop">
          <div className="text-[12px] font-bold">Deposit Amount</div>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 h-11 rounded-xl bg-nz-elevated border border-nz-border flex items-center justify-center">
              <span className="text-[17px] font-extrabold tabular-nums">
                ₹{amount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-6 gap-1.5">
            {PRESETS.map((v) => (
              <button
                key={v}
                onClick={() => setAmount(v)}
                className={`py-1.5 rounded-lg text-[10.5px] font-bold tabular-nums border ${
                  amount === v
                    ? 'bg-nz-gold/15 border-nz-gold/50 text-nz-gold'
                    : 'bg-nz-elevated border-nz-border text-nz-textSecondary'
                }`}
              >
                {v >= 1000 ? `${v / 1000}k` : v}
              </button>
            ))}
          </div>

          <div className="mt-3 text-[12px] font-bold">Payment Method</div>
          <div className="mt-2 space-y-1.5">
            {METHODS.map(({ id, Icon, sub }) => (
              <button
                key={id}
                onClick={() => setMethod(id)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-xl border transition ${
                  method === id
                    ? 'bg-nz-gold/10 border-nz-gold/50'
                    : 'bg-nz-elevated border-nz-border'
                }`}
              >
                <Icon
                  size={17}
                  className={method === id ? 'text-nz-gold' : 'text-nz-textMuted'}
                />
                <span className="flex-1 text-left text-[12.5px] font-bold">
                  {id}
                </span>
                <span className="text-[10px] text-nz-textMuted">{sub}</span>
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              deposit(amount, method);
              setPanel(null);
            }}
            className="mt-3 w-full py-3 rounded-xl bg-nz-gold text-[#0B0F14] text-[13px] font-extrabold active:scale-[0.98] transition shadow-[0_6px_20px_-6px_rgba(245,183,0,0.5)]"
          >
            DEPOSIT NOW (Demo)
          </button>
        </div>
      )}

      {/* withdraw panel */}
      {panel === 'withdraw' && (
        <div className="rounded-2xl border border-nz-border bg-nz-panel p-3.5 anim-pop">
          <div className="text-[12px] font-bold">Withdraw Amount</div>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 h-11 rounded-xl bg-nz-elevated border border-nz-border flex items-center justify-center">
              <span className="text-[17px] font-extrabold tabular-nums">
                ₹{amount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-6 gap-1.5">
            {PRESETS.map((v) => (
              <button
                key={v}
                onClick={() => setAmount(v)}
                className={`py-1.5 rounded-lg text-[10.5px] font-bold tabular-nums border ${
                  amount === v
                    ? 'bg-nz-down/15 border-nz-down/50 text-nz-down'
                    : 'bg-nz-elevated border-nz-border text-nz-textSecondary'
                }`}
              >
                {v >= 1000 ? `${v / 1000}k` : v}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-[10px] text-nz-textMuted">
            Simulated withdrawal — instantly deducted from your demo balance.
          </p>
          <button
            onClick={() => {
              withdraw(amount);
              setPanel(null);
            }}
            className="mt-2.5 w-full py-3 rounded-xl border border-nz-down/50 bg-nz-down/10 text-nz-down text-[13px] font-extrabold active:scale-[0.98] transition"
          >
            WITHDRAW NOW (Demo)
          </button>
        </div>
      )}

      {/* recent transactions */}
      <div className="rounded-2xl border border-nz-border bg-nz-panel overflow-hidden">
        <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
          <History size={14} className="text-nz-textMuted" />
          <span className="text-[12.5px] font-bold">Recent Transactions</span>
        </div>
        {txList.length === 0 && (
          <div className="px-4 pb-5 text-center text-[11.5px] text-nz-textMuted">
            No transactions yet — deposits, trades and cashouts appear here.
          </div>
        )}
        {txList.map((tx, i) => {
          const M = TX_META[tx.type] || TX_META.entry;
          return (
            <div
              key={tx.id}
              className={`flex items-center gap-3 px-4 py-2.5 ${
                i > 0 ? 'border-t border-nz-border/60' : ''
              }`}
            >
              <M.Icon size={17} className={M.color} />
              <div className="flex-1 min-w-0">
                <div className="text-[12px] font-semibold truncate">{tx.note}</div>
                <div className="text-[9.5px] text-nz-textMuted">
                  {fmtWhen(tx.at)}
                </div>
              </div>
              <span
                className={`text-[12px] font-bold tabular-nums ${
                  tx.amount > 0
                    ? 'text-nz-up'
                    : tx.amount < 0
                    ? 'text-nz-down'
                    : 'text-nz-textMuted'
                }`}
              >
                {tx.amount > 0 ? '+' : tx.amount < 0 ? '−' : ''}
                {tx.amount === 0
                  ? '₹0.00'
                  : `₹${fmtINR(Math.abs(tx.amount))}`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
