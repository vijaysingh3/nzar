import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Info,
  LifeBuoy,
  PieChart,
  Receipt,
  RotateCcw,
  Settings,
  Shield,
} from 'lucide-react';
import { useNzar } from '../context/NzarContext';

export default function ProfileScreen() {
  const { stats, setTab, resetAll, showToast } = useNzar();
  const [confirmReset, setConfirmReset] = useState(false);

  const menu = [
    { id: 'security', Icon: Shield, label: 'Security', action: () => showToast('Security settings are illustrative in this demo build') },
    { id: 'transactions', Icon: Receipt, label: 'Transactions', action: () => setTab('wallet') },
    { id: 'analytics', Icon: PieChart, label: 'Analytics', action: () => showToast('Analytics dashboard coming in the full version') },
    { id: 'support', Icon: LifeBuoy, label: 'Support', action: () => showToast('Support is illustrative in this demo build') },
    { id: 'settings', Icon: Settings, label: 'Settings', action: () => showToast('Settings are illustrative in this demo build') },
    { id: 'about', Icon: Info, label: 'About Nzar', action: () => showToast('Nzar v1.0.0 · Demo Flash Trade simulator') },
  ];

  return (
    <div className="p-4 space-y-3">
      <div className="px-0.5">
        <h1 className="text-[19px] font-extrabold tracking-tight">Profile</h1>
        <p className="text-[11px] text-nz-textMuted">
          Your simulated trading identity
        </p>
      </div>

      {/* user card */}
      <div className="rounded-2xl border border-nz-border bg-gradient-to-br from-nz-panel to-[#161F2C] p-4 flex items-center gap-3.5">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-nz-gold to-[#C98F00] flex items-center justify-center text-[#0B0F14] text-xl font-black shadow-[0_6px_18px_-6px_rgba(245,183,0,0.55)]">
          V
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[16px] font-bold">Vijay</div>
          <div className="text-[11px] text-nz-textSecondary font-mono">
            NZ-2026-8294
          </div>
          <div className="mt-1.5 flex gap-1.5 flex-wrap">
            <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-nz-gold/15 text-nz-gold border border-nz-gold/30">
              DEMO ACCOUNT
            </span>
            <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-nz-elevated text-nz-textMuted border border-nz-border">
              SIMULATED MODE
            </span>
          </div>
        </div>
      </div>

      {/* 3-column stats */}
      <div className="grid grid-cols-3 rounded-2xl border border-nz-border bg-nz-panel divide-x divide-nz-border">
        <div className="py-3.5 text-center">
          <div className="text-[19px] font-extrabold tabular-nums">
            {stats.total}
          </div>
          <div className="text-[9px] text-nz-textMuted font-bold uppercase tracking-wider px-1">
            Total Trades
          </div>
        </div>
        <div className="py-3.5 text-center">
          <div className="text-[19px] font-extrabold tabular-nums text-nz-up">
            {stats.winRate}%
          </div>
          <div className="text-[9px] text-nz-textMuted font-bold uppercase tracking-wider">
            Win Rate %
          </div>
        </div>
        <div className="py-3.5 text-center">
          <div className="text-[19px] font-extrabold text-nz-gold">
            {stats.rank}
          </div>
          <div className="text-[9px] text-nz-textMuted font-bold uppercase tracking-wider">
            Rank
          </div>
        </div>
      </div>

      {/* menu rows */}
      <div className="rounded-2xl border border-nz-border bg-nz-panel divide-y divide-nz-border overflow-hidden">
        {menu.map(({ id, Icon, label, action }) => (
          <button
            key={id}
            onClick={action}
            className="w-full flex items-center gap-3 px-4 py-3.5 active:bg-nz-elevated/60 transition"
          >
            <Icon size={17} className="text-nz-textSecondary" />
            <span className="flex-1 text-left text-[13.5px] font-semibold">
              {label}
            </span>
            <ChevronRight size={15} className="text-nz-textMuted" />
          </button>
        ))}
      </div>

      {/* reset demo data */}
      <button
        onClick={() => setConfirmReset(true)}
        className="w-full py-3 rounded-xl border border-nz-down/60 text-nz-down text-[13px] font-bold flex items-center justify-center gap-2 bg-nz-down/5 active:scale-[0.98] transition"
      >
        <RotateCcw size={15} /> Reset Demo Data
      </button>

      <p className="text-[10px] text-nz-textMuted text-center pb-1">
        Nzar is a 100% simulated demo. No real funds, no real trades.
      </p>

      {/* reset confirmation dialog */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center anim-fade"
          onClick={() => setConfirmReset(false)}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" />
          <div
            className="relative z-10 w-[86%] max-w-[320px] rounded-2xl border border-nz-border bg-nz-panel p-5 anim-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto w-12 h-12 rounded-2xl bg-nz-down/10 border border-nz-down/40 flex items-center justify-center">
              <AlertTriangle className="text-nz-down" size={22} />
            </div>
            <h3 className="mt-3 text-center text-[15px] font-bold">
              Reset Demo Data?
            </h3>
            <p className="mt-1.5 text-center text-[11.5px] text-nz-textSecondary leading-relaxed">
              All active trades, closed history and transactions will be cleared
              and your demo balance resets to ₹50,000.00. This cannot be undone.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setConfirmReset(false)}
                className="flex-1 py-2.5 rounded-xl bg-nz-elevated border border-nz-border text-[12px] font-bold text-nz-textSecondary"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  resetAll();
                  setConfirmReset(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-nz-down text-[#FFF0F3] text-[12px] font-extrabold"
              >
                Reset Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
