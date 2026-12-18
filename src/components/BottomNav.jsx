import React from 'react';
import {
  BarChart3,
  CandlestickChart,
  ClipboardList,
  User,
  Wallet,
} from 'lucide-react';
import { useNzar } from '../context/NzarContext';

const ITEMS = [
  { id: 'trade', label: 'Trade', Icon: CandlestickChart },
  { id: 'markets', label: 'Markets', Icon: BarChart3 },
  { id: 'orders', label: 'Orders', Icon: ClipboardList },
  { id: 'wallet', label: 'Wallet', Icon: Wallet },
  { id: 'profile', label: 'Profile', Icon: User },
];

export default function BottomNav() {
  const { tab, setTab, activeTrades } = useNzar();

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40">
      <div className="mx-auto w-full max-w-[430px] bg-nz-nav border-t border-nz-border grid grid-cols-5 h-[62px] pb-[env(safe-area-inset-bottom)]">
        {ITEMS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className="relative flex flex-col items-center justify-center gap-[3px] active:scale-95 transition-transform"
              aria-label={label}
            >
              {active && (
                <span className="absolute top-0 h-[2.5px] w-8 rounded-full bg-nz-gold" />
              )}
              <span className="relative">
                <Icon
                  size={19}
                  strokeWidth={active ? 2.4 : 2}
                  className={active ? 'text-nz-gold' : 'text-nz-textMuted'}
                />
                {id === 'orders' && activeTrades.length > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-[3px] rounded-full bg-nz-gold text-[#0B0F14] text-[9px] font-extrabold flex items-center justify-center">
                    {activeTrades.length}
                  </span>
                )}
              </span>
              <span
                className={`text-[9.5px] font-semibold ${
                  active ? 'text-nz-gold' : 'text-nz-textMuted'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
