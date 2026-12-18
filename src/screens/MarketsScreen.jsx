import React, { useMemo, useState } from 'react';
import { Search, Star } from 'lucide-react';
import { SYMBOLS } from '../data/marketDataSource';
import { useNzar } from '../context/NzarContext';
import Sparkline from '../components/Sparkline';

const CATS = ['All', 'Gold', 'Crypto'];

export default function MarketsScreen() {
  const {
    prices,
    favorites,
    toggleFavorite,
    setSelectedSymbol,
    setTab,
    setComingSoon,
  } = useNzar();

  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SYMBOLS.filter((s) => {
      const inCat = cat === 'All' || s.category === cat;
      const inQuery =
        !q ||
        s.symbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q);
      return inCat && inQuery;
    });
  }, [query, cat]);

  const pick = (id) => {
    setSelectedSymbol(id);
    setTab('trade');
  };

  return (
    <div className="p-4 space-y-3">
      <div className="px-0.5">
        <h1 className="text-[19px] font-extrabold tracking-tight">Markets</h1>
        <p className="text-[11px] text-nz-textMuted">
          {SYMBOLS.length} assets · simulated live feed · payout 85%
        </p>
      </div>

      {/* search */}
      <div className="flex items-center gap-2 rounded-xl bg-nz-panel border border-nz-border px-3 h-10">
        <Search size={15} className="text-nz-textMuted shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search assets (BTC, Gold, SOL…)"
          className="flex-1 bg-transparent outline-none text-[13px] placeholder:text-nz-textMuted"
        />
      </div>

      {/* category chips */}
      <div className="flex gap-1.5">
        {CATS.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-bold border transition ${
              cat === c
                ? 'bg-nz-gold/15 border-nz-gold/50 text-nz-gold'
                : 'bg-nz-elevated border-nz-border text-nz-textSecondary'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* mode sub-tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-nz-panel border border-nz-border p-1">
        <button className="py-1.5 rounded-lg bg-nz-gold/15 border border-nz-gold/40 text-nz-gold text-[10.5px] font-bold">
          ⚡ Flash Trade 85%
        </button>
        <button
          onClick={() => setComingSoon(true)}
          className="py-1.5 rounded-lg text-nz-textMuted text-[10.5px] font-bold"
        >
          🔒 Leverage · Coming Soon
        </button>
      </div>

      {/* asset list */}
      <div className="rounded-2xl border border-nz-border bg-nz-panel overflow-hidden">
        {list.length === 0 && (
          <div className="p-6 text-center text-[12px] text-nz-textMuted">
            No assets match “{query}”
          </div>
        )}
        {list.map((s, idx) => {
          const sp = prices[s.id];
          const chg = sp ? sp.changePct : 0;
          const fav = favorites.includes(s.id);
          return (
            <button
              key={s.id}
              onClick={() => pick(s.id)}
              className={`w-full flex items-center gap-2.5 p-3 active:bg-nz-elevated/60 transition text-left ${
                idx > 0 ? 'border-t border-nz-border/60' : ''
              }`}
            >
              {/* favorite star */}
              <span
                role="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(s.id);
                }}
                className={`shrink-0 ${fav ? 'text-nz-gold' : 'text-[#3A4351]'} hover:opacity-80`}
                aria-label={fav ? 'Remove favorite' : 'Add favorite'}
              >
                <Star size={16} fill={fav ? 'currentColor' : 'none'} />
              </span>

              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-extrabold text-[#0B0F14] shrink-0"
                style={{ background: s.color }}
              >
                {s.tag}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-bold leading-tight">
                  {s.symbol}
                </div>
                <div className="text-[10.5px] text-nz-textMuted">{s.name}</div>
              </div>

              <Sparkline symbolId={s.id} width={56} height={26} />

              <div className="w-[76px] text-right shrink-0">
                <div className="text-[13px] font-semibold tabular-nums">
                  {sp ? sp.price.toFixed(s.decimals) : '—'}
                </div>
                <div
                  className={`text-[10px] font-semibold tabular-nums ${
                    chg >= 0 ? 'text-nz-up' : 'text-nz-down'
                  }`}
                >
                  {sp ? `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%` : ''}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-[10px] text-nz-textMuted text-center pb-1">
        Prices are 100% simulated for demo purposes. Tap any asset to trade it.
      </p>
    </div>
  );
}
