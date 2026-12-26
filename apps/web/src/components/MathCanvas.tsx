import { useEffect, useRef } from 'react';

interface Curve {
  fn: (x: number, t: number) => number;
  opacity: number;
  width: number;
  accent: boolean;
}

const CURVES: Curve[] = [
  { fn: (x, t) => Math.sin(x * 1.35 + t) * 0.24 + 0.12, opacity: 0.55, width: 2, accent: true },
  { fn: (x, t) => Math.cos(x * 0.9 - t * 0.7) * 0.18 - 0.16, opacity: 0.32, width: 1.5, accent: false },
  { fn: (x, t) => Math.sin(x * 2.1 + t * 1.3) * 0.08 + 0.42, opacity: 0.22, width: 1.2, accent: false },
];

export function MathCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let pointerX = 0;
    let pointerY = 0;
    let raf = 0;
    const start = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      const t = reducedMotion ? 0 : (now - start) / 2200;
      const styles = getComputedStyle(document.documentElement);
      const accent = styles.getPropertyValue('--accent').trim() || '#3B5BDB';
      const accent2 = styles.getPropertyValue('--accent-2').trim() || '#06B6D4';
      const grid = styles.getPropertyValue('--grid').trim() || 'rgba(59,91,219,0.08)';

      ctx.clearRect(0, 0, width, height);

      // 坐标网格
      ctx.strokeStyle = grid;
      ctx.lineWidth = 1;
      const step = 44;
      for (let x = (pointerX * 0.25) % step; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = (pointerY * 0.25) % step; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 中轴
      const midY = height * 0.56 + pointerY * 0.35;
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      for (const curve of CURVES) {
        ctx.beginPath();
        ctx.strokeStyle = curve.accent ? accent : accent2;
        ctx.globalAlpha = curve.opacity;
        ctx.lineWidth = curve.width;
        for (let px = 0; px <= width; px += 4) {
          const x = ((px - width * 0.5) / Math.max(width * 0.22, 120)) + pointerX * 0.0012;
          const y = midY - curve.fn(x, t) * height * 0.6;
          if (px === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.stroke();
      }

      // 曲线上的节点
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = accent;
      const nodeX = width * 0.74 + pointerX * 0.4;
      const nodeY = midY - CURVES[0].fn(((nodeX - width * 0.5) / Math.max(width * 0.22, 120)) + pointerX * 0.0012, t) * height * 0.6;
      ctx.beginPath();
      ctx.arc(nodeX, nodeY, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      if (!reducedMotion) raf = requestAnimationFrame(draw);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX - width / 2;
      pointerY = e.clientY - height / 2;
    };

    const onResize = () => {
      resize();
      if (reducedMotion) draw(performance.now());
    };

    resize();
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-80"
    />
  );
}
