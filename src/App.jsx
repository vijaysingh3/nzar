import React from 'react';
import { Lock } from 'lucide-react';
import { NzarProvider, useNzar } from './context/NzarContext';
import BottomNav from './components/BottomNav';
import TradeScreen from './screens/TradeScreen';
import MarketsScreen from './screens/MarketsScreen';
import OrdersScreen from './screens/OrdersScreen';
import WalletScreen from './screens/WalletScreen';
import ProfileScreen from './screens/ProfileScreen';

/* Sleek "Leverage Mode — Coming Soon" modal */
function ComingSoonModal({ onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center anim-fade"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        className="relative z-10 w-[86%] max-w-[320px] rounded-2xl border border-nz-border bg-nz-panel p-6 text-center anim-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto w-14 h-14 rounded-2xl bg-nz-elevated border border-nz-gold/40 flex items-center justify-center">
          <Lock className="text-nz-gold" size={26} />
        </div>
        <h3 className="mt-4 text-lg font-extrabold tracking-tight">
          Leverage Mode
        </h3>
        <p className="mt-1 text-[10px] text-nz-gold font-extrabold tracking-[0.18em] uppercase">
          🔒 Coming Soon
        </p>
        <p className="mt-3 text-[12.5px] text-nz-textSecondary leading-relaxed">
          10x–100x leveraged trading with isolated margin, a liquidation engine
          and advanced risk controls — rolling out in the next release. Until
          then, enjoy Flash Trade! ⚡
        </p>
        <button
          onClick={onClose}
          className="mt-5 w-full py-3 rounded-xl bg-nz-gold text-[#0B0F14] text-[13px] font-extrabold active:scale-[0.98] transition shadow-[0_6px_20px_-6px_rgba(245,183,0,0.5)]"
        >
          Got It
        </button>
      </div>
    </div>
  );
}

/* Lightweight toast */
function Toast({ msg }) {
  return (
    <div className="fixed bottom-24 inset-x-0 z-50 flex justify-center pointer-events-none">
      <div
        key={msg.key}
        className="anim-pop max-w-[85%] bg-nz-elevated border border-nz-border rounded-xl px-4 py-2.5 text-[12px] font-semibold text-nz-textPrimary shadow-xl"
      >
        {msg.msg}
      </div>
    </div>
  );
}

function Shell() {
  const { tab, comingSoon, setComingSoon, toastMsg } = useNzar();
  return (
    // Mobile-first: on desktop the app renders inside a centered phone frame.
    <div className="relative max-w-[430px] mx-auto min-h-screen bg-nz-bg shadow-2xl border-x border-nz-border pb-[76px]">
      {tab === 'trade' && <TradeScreen />}
      {tab === 'markets' && <MarketsScreen />}
      {tab === 'orders' && <OrdersScreen />}
      {tab === 'wallet' && <WalletScreen />}
      {tab === 'profile' && <ProfileScreen />}

      <BottomNav />

      {comingSoon && <ComingSoonModal onClose={() => setComingSoon(false)} />}
      {toastMsg && <Toast msg={toastMsg} />}
    </div>
  );
}

export default function App() {
  return (
    <NzarProvider>
      <Shell />
    </NzarProvider>
  );
}
