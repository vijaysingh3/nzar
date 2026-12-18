import React, { useEffect, useRef } from 'react';
import { getSnapshot, subscribe } from '../data/marketDataSource';

/**
 * Mini live sparkline (last ~40 closes) drawn on a crisp <canvas>.
 * Green when trending up, red when trending down.
 */
export default function Sparkline({ symbolId, width = 56, height = 26 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const draw = (snap) => {
      ctx.clearRect(0, 0, width, height);
      const pts = snap.candles.slice(-40).map((c) => c.close);
      if (pts.length < 2) return;
      let lo = Infinity;
      let hi = -Infinity;
      for (const v of pts) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      if (hi === lo) hi = lo + 1e-9;
      const up = pts[pts.length - 1] >= pts[0];
      const color = up ? '#00C875' : '#FF3B5C';

      const xs = pts.map(
        (v, i) => 1 + (i / (pts.length - 1)) * (width - 2)
      );
      const ys = pts.map((v) => 3 + ((hi - v) / (hi - lo)) * (height - 6));

      // subtle area fill
      ctx.beginPath();
      ctx.moveTo(xs[0], height);
      xs.forEach((x, i) => ctx.lineTo(x, ys[i]));
      ctx.lineTo(xs[xs.length - 1], height);
      ctx.closePath();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 1;

      // line
      ctx.beginPath();
      xs.forEach((x, i) => (i ? ctx.lineTo(x, ys[i]) : ctx.moveTo(x, ys[i])));
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.stroke();
    };

    draw(getSnapshot(symbolId));
    const unsub = subscribe(symbolId, draw);
    return unsub;
  }, [symbolId, width, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
