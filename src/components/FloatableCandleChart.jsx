import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { getSnapshot, subscribe } from '../data/marketDataSource';

// ============================================================================
//  FloatableCandleChart — crisp HTML5 <canvas> candlestick chart
// ============================================================================
//  · Drag / touch-slide horizontally → pan back through the 120 candles.
//  · Mouse wheel / pinch-to-zoom → 15..90 visible candles (default 32).
//  · "Live ▸" floating button appears when panned back — snaps smoothly home.
//  · Dynamic Y-axis auto-scaling, 12% top/bottom padding (expanded by the
//    open trade's TP/SL lines when a dot is expanded).
//  · Glowing entry dots for every active trade on this symbol — tap one to
//    reveal dashed TP/SL lines + a compact floating info card; tap the same
//    dot again or empty chart space to hide them.
// ============================================================================

const GUTTER = 68; // right-side price axis width
const AXIS_H = 22; // bottom time axis height
const PAD_TOP = 10;

const UP = '#00C875';
const DOWN = '#FF3B5C';
const GOLD = '#F5B700';
const TXT2 = '#9CA3AF';
const MUTED = '#6B7280';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad2 = (n) => String(n).padStart(2, '0');
const fmtTime = (t) => {
  const d = new Date(t);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};

function niceStep(x) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1e-12))));
  const n = x / p;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return m * p;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export default function FloatableCandleChart({
  symbolId,
  meta,
  trades = [],
  expandedId = null,
  onToggle = () => {},
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const viewRef = useRef({ offset: 0, count: 32 }); // offset = candles scrolled back
  const dataRef = useRef(null);
  const metaRef = useRef(meta);
  const tradesRef = useRef(trades);
  const expandedRef = useRef(expandedId);
  const onToggleRef = useRef(onToggle);
  const hitsRef = useRef([]); // entry-dot hit targets of the last draw
  const rafRef = useRef(0);
  const snapRafRef = useRef(0);
  const sizeRef = useRef({ w: 0, h: 0 });
  const pointersRef = useRef(new Map());
  const dragRef = useRef(null);
  const pinchRef = useRef(null);
  const [live, setLive] = useState(true);

  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);
  useEffect(() => {
    tradesRef.current = trades;
  }, [trades]);
  useEffect(() => {
    expandedRef.current = expandedId;
  }, [expandedId]);
  useEffect(() => {
    onToggleRef.current = onToggle;
  });

  // ------------------------------------------------------------------ draw --
  const draw = useCallback(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const snap = dataRef.current;
    const m = metaRef.current;
    if (!wrap || !canvas || !snap || !m) return;

    const W = wrap.clientWidth;
    const H = wrap.clientHeight;
    if (W < 20 || H < 20) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    sizeRef.current = { w: W, h: H };

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const dec = m.decimals;
    const candles = snap.candles;
    const total = candles.length;

    // -- view window (float offset → sub-pixel smooth panning) --
    const v = viewRef.current;
    v.count = clamp(v.count, 15, 90);
    v.offset = clamp(v.offset, 0, Math.max(0, total - v.count));
    const start = total - v.offset - v.count; // float candle index at left edge
    const i0 = Math.max(0, Math.floor(start));
    const i1 = Math.min(total - 1, Math.ceil(start + v.count));

    const plotW = W - GUTTER;
    const plotH = H - AXIS_H;
    const slot = plotW / v.count;
    const bw = Math.max(2, slot * 0.62);
    const xOf = (i) => (i - start) * slot + slot / 2;

    // -- Y range from visible candles (+ expanded trade TP/SL) --
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = i0; i <= i1; i++) {
      const c = candles[i];
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
    }
    const expTrade = tradesRef.current.find(
      (t) => t.id === expandedRef.current
    );
    if (expTrade) {
      lo = Math.min(lo, expTrade.tpPrice, expTrade.slPrice);
      hi = Math.max(hi, expTrade.tpPrice, expTrade.slPrice);
    }
    if (!isFinite(lo) || !isFinite(hi) || lo === hi) {
      lo = snap.price * 0.999;
      hi = snap.price * 1.001;
    }
    const padY = (hi - lo) * 0.12; // 12% top/bottom padding
    lo -= padY;
    hi += padY;
    const yOf = (p) => PAD_TOP + ((hi - p) / (hi - lo)) * (plotH - PAD_TOP - 4);

    // -- grid: minor (subtle) then major (dashed) --
    ctx.save();
    const step = niceStep((hi - lo) / 5);
    const minor = step / 2;

    ctx.strokeStyle = '#151D29';
    ctx.lineWidth = 1;
    for (let p = Math.ceil(lo / minor) * minor; p <= hi; p += minor) {
      const y = Math.round(yOf(p)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
    }

    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#1E293B';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = TXT2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) {
      const y = Math.round(yOf(p)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
      ctx.fillText(p.toFixed(dec), plotW + 6, y);
    }

    // vertical dashed time grid + bottom labels
    const k = Math.max(1, Math.ceil(72 / slot));
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = i0; i <= i1; i++) {
      if ((total - 1 - i) % k !== 0) continue;
      const x = xOf(i);
      if (x < 24 || x > plotW - 26) continue;
      const xr = Math.round(x) + 0.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xr, 0);
      ctx.lineTo(xr, plotH);
      ctx.stroke();
      ctx.fillText(fmtTime(candles[i].t), x, plotH + 6);
    }

    // gutter separator
    ctx.setLineDash([]);
    ctx.strokeStyle = '#1F2937';
    ctx.beginPath();
    ctx.moveTo(plotW + 0.5, 0);
    ctx.lineTo(plotW + 0.5, H);
    ctx.stroke();
    ctx.restore();

    // -- candles (clipped to plot area) --
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotW, plotH);
    ctx.clip();
    for (let i = i0; i <= i1; i++) {
      const c = candles[i];
      const color = c.close >= c.open ? UP : DOWN;
      const x = xOf(i);
      const xr = Math.round(x) + 0.5;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xr, yOf(c.high));
      ctx.lineTo(xr, yOf(c.low));
      ctx.stroke();
      const yO = yOf(c.open);
      const yC = yOf(c.close);
      const top = Math.min(yO, yC);
      const h = Math.max(1.4, Math.abs(yC - yO));
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(x - bw / 2),
        Math.round(top),
        Math.max(2, Math.round(bw)),
        Math.round(h)
      );
    }

    // -- expanded trade TP/SL dashed lines + labels --
    if (expTrade) {
      const tpProfit = (expTrade.invested * expTrade.payout) / 100;
      const drawHLine = (price, color) => {
        const y = Math.round(yOf(price)) + 0.5;
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(plotW, y);
        ctx.stroke();
        ctx.restore();
      };
      drawHLine(expTrade.tpPrice, UP);
      drawHLine(expTrade.slPrice, DOWN);

      const lineLabel = (y, text, color, above) => {
        ctx.save();
        ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
        const tw = ctx.measureText(text).width;
        const w = Math.min(tw + 12, plotW - 8);
        const h = 17;
        const yy = clamp(above ? y - h - 3 : y + 3, 2, plotH - h - 2);
        ctx.fillStyle = color;
        roundRectPath(ctx, 6, yy, w, h, 5);
        ctx.fill();
        ctx.fillStyle = '#0B0F14';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 12, yy + h / 2 + 0.5);
        ctx.restore();
      };
      lineLabel(
        yOf(expTrade.tpPrice),
        `▲ TP +${expTrade.payout}% (+₹${tpProfit.toFixed(2)}) @ ${expTrade.tpPrice.toFixed(dec)}`,
        UP,
        true
      );
      lineLabel(
        yOf(expTrade.slPrice),
        `▼ SL -100% (-₹${expTrade.invested.toFixed(2)}) @ ${expTrade.slPrice.toFixed(dec)}`,
        DOWN,
        false
      );
    }
    ctx.restore(); // unclip

    // -- gutter pills --
    const gutterPill = (y, text, bg, fg) => {
      ctx.save();
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      const tw = ctx.measureText(text).width;
      const w = Math.min(GUTTER - 4, tw + 10);
      const h = 16;
      const py = clamp(y - h / 2, 2, H - h - 2);
      ctx.fillStyle = bg;
      roundRectPath(ctx, W - w - 3, py, w, h, 5);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, W - w / 2 - 3, py + h / 2 + 0.5);
      ctx.restore();
    };

    if (expTrade) {
      gutterPill(yOf(expTrade.tpPrice), expTrade.tpPrice.toFixed(dec), UP, '#06281B');
      gutterPill(yOf(expTrade.slPrice), expTrade.slPrice.toFixed(dec), DOWN, '#3A0B14');
    }

    // -- live price line + pill --
    const price = snap.price;
    const pcol = snap.prevPrice != null && price < snap.prevPrice ? DOWN : UP;
    {
      const y = Math.round(yOf(price)) + 0.5;
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = pcol;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
      ctx.restore();
    }
    gutterPill(
      yOf(price),
      price.toFixed(dec),
      pcol,
      pcol === UP ? '#06281B' : '#3A0B14'
    );

    // -- glowing entry dots + labels --
    hitsRef.current = [];
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotW, plotH);
    ctx.clip();
    for (const t of tradesRef.current) {
      // locate the entry candle by timestamp (binary search)
      let idx = -1;
      let a = 0;
      let b = candles.length - 1;
      while (a <= b) {
        const mid = (a + b) >> 1;
        if (candles[mid].t === t.entryTime) {
          idx = mid;
          break;
        }
        if (candles[mid].t < t.entryTime) a = mid + 1;
        else b = mid - 1;
      }
      if (idx < 0) idx = t.entryTime < candles[0].t ? 0 : candles.length - 1;
      if (idx < i0 || idx > i1) continue;

      const cx = xOf(idx);
      const cy = yOf(t.entryPrice);
      const col = t.direction === 'CALL' ? UP : DOWN;
      const activeDot = t.id === expandedRef.current;

      // glow
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = activeDot ? 16 : 9;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, activeDot ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // white core
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, activeDot ? 2.4 : 1.8, 0, Math.PI * 2);
      ctx.fill();

      if (activeDot) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // label chip: "₹100 Call" / "₹50 Put"
      const label = `₹${t.invested} ${t.direction === 'CALL' ? 'Call' : 'Put'}`;
      ctx.save();
      ctx.font = 'bold 9.5px ui-sans-serif, system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      const w = tw + 10;
      const h = 15;
      const lx = clamp(cx, w / 2 + 2, plotW - w / 2 - 2);
      let ly = cy - 24;
      if (ly < 2) ly = cy + 10;
      ly = clamp(ly, 2, plotH - h - 2); // never clipped by plot edges
      ctx.fillStyle = '#1A222E';
      roundRectPath(ctx, lx - w / 2, ly, w, h, 5);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx, ly + h / 2 + 0.5);
      ctx.restore();

      hitsRef.current.push({ id: t.id, x: cx, y: cy, r: 20 });
    }
    ctx.restore();

    // E2E test hook: expose entry-dot positions (canvas-relative px) so
    // automated tests can tap a dot precisely. Harmless in production.
    if (canvas.dataset) {
      canvas.dataset.nzDots = JSON.stringify(hitsRef.current);
    }

    // reflect live/history state (no-op re-render when unchanged)
    const isLive = v.offset < 0.5;
    setLive((prev) => (prev === isLive ? prev : isLive));
  }, []);

  const requestDraw = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      draw();
    });
  }, [draw]);

  // ------------------------------------------------------- data subscribe --
  useEffect(() => {
    dataRef.current = getSnapshot(symbolId);
    viewRef.current.offset = 0; // snap to live when switching symbols
    const unsub = subscribe(symbolId, (snap) => {
      dataRef.current = snap;
      requestDraw();
    });
    requestDraw();
    return unsub;
  }, [symbolId, requestDraw]);

  useEffect(() => {
    requestDraw();
  }, [trades, expandedId, requestDraw]);

  // -------------------------------------------------------- resize watcher --
  useEffect(() => {
    const ro = new ResizeObserver(() => requestDraw());
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [requestDraw]);

  // ------------------------------------------------------ smooth snap-back --
  const cancelSnap = () => {
    if (snapRafRef.current) {
      cancelAnimationFrame(snapRafRef.current);
      snapRafRef.current = 0;
    }
  };
  const snapBack = useCallback(() => {
    cancelSnap();
    const from = viewRef.current.offset;
    if (from <= 0.5) {
      viewRef.current.offset = 0;
      requestDraw();
      return;
    }
    const t0 = performance.now();
    const dur = 320;
    const step = (now) => {
      const kk = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - kk, 3); // easeOutCubic
      viewRef.current.offset = from * (1 - e);
      if (kk >= 1) viewRef.current.offset = 0;
      requestDraw();
      if (kk < 1) snapRafRef.current = requestAnimationFrame(step);
      else snapRafRef.current = 0;
    };
    snapRafRef.current = requestAnimationFrame(step);
  }, [requestDraw]);

  // --------------------------------------------- pan / zoom / tap gestures --
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onDown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      cancelSnap();
      if (pointersRef.current.size === 1) {
        dragRef.current = {
          startX: e.clientX,
          startOffset: viewRef.current.offset,
          moved: false,
        };
        pinchRef.current = null;
      } else if (pointersRef.current.size === 2) {
        const pts = [...pointersRef.current.values()];
        pinchRef.current = {
          dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
          count: viewRef.current.count,
        };
        dragRef.current = null;
      }
    };

    const onMove = (e) => {
      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // pinch-to-zoom
      if (pointersRef.current.size === 2 && pinchRef.current) {
        const pts = [...pointersRef.current.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (d > 10) {
          viewRef.current.count = clamp(
            pinchRef.current.count * (pinchRef.current.dist / d),
            15,
            90
          );
          requestDraw();
        }
        return;
      }

      // horizontal drag pan
      if (dragRef.current) {
        const dx = e.clientX - dragRef.current.startX;
        if (Math.abs(dx) > 4) dragRef.current.moved = true;
        const slot =
          (sizeRef.current.w - GUTTER) / viewRef.current.count;
        const total = dataRef.current ? dataRef.current.candles.length : 0;
        viewRef.current.offset = clamp(
          dragRef.current.startOffset + dx / slot,
          0,
          Math.max(0, total - viewRef.current.count)
        );
        requestDraw();
      }
    };

    const onUp = (e) => {
      const hadDrag = dragRef.current && dragRef.current.moved;
      pointersRef.current.delete(e.pointerId);
      if (pointersRef.current.size < 2) pinchRef.current = null;
      dragRef.current = null;
      if (e.type === 'pointercancel' || hadDrag) return;
      if (pointersRef.current.size > 0) return;

      // tap → hit-test entry dots (toggle TP/SL), else collapse
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      let best = null;
      let bd = 22 * 22;
      for (const h of hitsRef.current) {
        const d = (h.x - x) * (h.x - x) + (h.y - y) * (h.y - y);
        if (d < bd) {
          bd = d;
          best = h;
        }
      }
      onToggleRef.current(best ? best.id : null);
    };

    const onWheel = (e) => {
      e.preventDefault();
      const snap = dataRef.current;
      if (!snap) return;
      const total = snap.candles.length;
      const rect = canvas.getBoundingClientRect();
      const mx = clamp(e.clientX - rect.left, 0, sizeRef.current.w - GUTTER);
      const v = viewRef.current;
      const plotW = sizeRef.current.w - GUTTER;
      const countOld = Math.round(v.count);
      const countNew = clamp(
        Math.round(countOld * Math.pow(1.12, e.deltaY > 0 ? 1 : -1)),
        15,
        90
      );
      if (countNew === countOld) return;
      const startOld = total - v.offset - countOld;
      const idxAt = startOld + mx / (plotW / countOld); // candle under cursor
      const startNew = idxAt - mx / (plotW / countNew);
      v.count = countNew;
      v.offset = clamp(total - startNew - countNew, 0, total - countNew);
      requestDraw();
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [requestDraw]);

  // -------------------------------------------------------------- render --
  const expTrade = trades.find((t) => t.id === expandedId) || null;
  const pnl = expTrade && expTrade.livePnL != null ? expTrade.livePnL : null;

  return (
    <div ref={wrapRef} className="absolute inset-0 select-none">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ touchAction: 'none', cursor: 'crosshair' }}
      />

      {/* compact floating info card for the expanded trade */}
      {expTrade && meta && (
        <div className="absolute top-2 left-2 z-10 w-[176px] rounded-xl border border-nz-border bg-nz-panel/95 backdrop-blur-sm px-3 py-2.5 text-[11px] anim-pop">
          <div className="flex items-center justify-between">
            <span className="font-mono text-nz-textSecondary">#{expTrade.id}</span>
            <span
              className={`text-[8.5px] font-extrabold px-1.5 py-0.5 rounded border ${
                expTrade.direction === 'CALL'
                  ? 'text-nz-up border-nz-up/40 bg-nz-up/10'
                  : 'text-nz-down border-nz-down/40 bg-nz-down/10'
              }`}
            >
              {expTrade.direction}
            </span>
          </div>
          <div className="mt-1.5 flex justify-between">
            <span className="text-nz-textMuted">Entry</span>
            <span className="font-semibold tabular-nums">
              {expTrade.entryPrice.toFixed(meta.decimals)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-nz-textMuted">Live P&amp;L</span>
            <span
              className={`font-bold tabular-nums ${
                pnl == null ? 'text-nz-textMuted' : pnl >= 0 ? 'text-nz-up' : 'text-nz-down'
              }`}
            >
              {pnl == null
                ? '…'
                : `${pnl >= 0 ? '+' : '−'}₹${Math.abs(pnl).toFixed(2)}`}
            </span>
          </div>
          <div className="mt-1 pt-1 border-t border-nz-border text-center text-[9px] text-nz-textMuted">
            Tap dot again to hide
          </div>
        </div>
      )}

      {/* floating "Live ▸" snap-back button */}
      {!live && (
        <button
          onClick={snapBack}
          className="absolute bottom-7 right-[80px] z-10 flex items-center gap-0.5 rounded-full border border-nz-gold/50 bg-nz-elevated/95 px-3 py-1.5 text-[11px] font-bold text-nz-gold shadow-lg anim-pop active:scale-95 transition-transform"
        >
          Live <span className="text-nz-gold">▸</span>
        </button>
      )}
    </div>
  );
}
