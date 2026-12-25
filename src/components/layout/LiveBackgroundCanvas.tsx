import React, { useEffect, useRef } from "react";
import { LiveBackgroundId } from "../../utils/wallpaperTheme";

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  speed: number;
  hue: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  hue: number;
  phase: number;
}

interface Star {
  x: number;
  y: number;
  z: number;
}

export const LiveBackgroundCanvas: React.FC<{ effectId: LiveBackgroundId }> = ({ effectId }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const pointer = {
      x: w * 0.5,
      y: h * 0.5,
      tx: w * 0.5,
      ty: h * 0.5,
      active: false,
      lastRippleAt: 0,
    };

    const ripples: Ripple[] = [];
    const spawnRipple = (x: number, y: number, big = false) => {
      ripples.push({
        x,
        y,
        r: big ? 6 : 3,
        maxR: big ? 210 : 120 + Math.random() * 55,
        alpha: big ? 0.65 : 0.42,
        speed: big ? 2.6 : 1.7 + Math.random() * 0.8,
        hue: 192 + Math.random() * 28,
      });
      if (ripples.length > 36) ripples.shift();
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.active = true;
      const now = performance.now();
      if (effectId === "water-ripples" && now - pointer.lastRippleAt > 65) {
        pointer.lastRippleAt = now;
        spawnRipple(e.clientX, e.clientY, false);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.active = true;
      if (effectId === "water-ripples") {
        spawnRipple(e.clientX, e.clientY, true);
        setTimeout(() => spawnRipple(e.clientX, e.clientY, false), 110);
      }
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

    // Seed data structures
    const nodeCount = Math.min(75, Math.max(40, Math.floor((w * h) / 18000)));
    const nodes: Particle[] = Array.from({ length: nodeCount }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.65,
      vy: (Math.random() - 0.5) * 0.65,
      size: 1.5 + Math.random() * 2.5,
      hue: Math.random() > 0.5 ? 78 : 196,
      phase: Math.random() * Math.PI * 2,
    }));

    const bubbles: Particle[] = Array.from({ length: 34 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.4,
      vy: -(0.35 + Math.random() * 0.85),
      size: 10 + Math.random() * 34,
      hue: 185 + Math.random() * 90,
      phase: Math.random() * Math.PI * 2,
    }));

    const fireflies: Particle[] = Array.from({ length: 48 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.55,
      vy: (Math.random() - 0.5) * 0.55,
      size: 1.8 + Math.random() * 2.8,
      hue: 52 + Math.random() * 36,
      phase: Math.random() * Math.PI * 2,
    }));

    const stars: Star[] = Array.from({ length: 160 }, () => ({
      x: (Math.random() - 0.5) * w,
      y: (Math.random() - 0.5) * h,
      z: Math.random() * w,
    }));

    const cols = Math.max(24, Math.floor(w / 22));
    const drops = Array.from({ length: cols }, () => Math.random() * (h / 18));
    const glyphs = "01アイウエオカキクケコ∑∆Ωλ";

    const blobs = [
      { bx: 0.25, by: 0.3, r: 260, color: "rgba(244,114,182,0.34)", sp: 0.0005, ph: 0 },
      { bx: 0.72, by: 0.65, r: 300, color: "rgba(56,189,248,0.30)", sp: 0.00042, ph: 1.7 },
      { bx: 0.52, by: 0.25, r: 240, color: "rgba(198,244,50,0.24)", sp: 0.00055, ph: 3.1 },
      { bx: 0.22, by: 0.78, r: 250, color: "rgba(167,139,250,0.28)", sp: 0.00048, ph: 4.5 },
    ];

    let rafId = 0;
    let frame = 0;

    const tick = (t: number) => {
      frame++;
      // Smooth cursor easing
      pointer.x += (pointer.tx - pointer.x) * 0.12;
      pointer.y += (pointer.ty - pointer.y) * 0.12;

      if (effectId === "water-ripples") {
        ctx.fillStyle = "#04131D";
        ctx.fillRect(0, 0, w, h);

        // Soft caustic glow under cursor
        const grad = ctx.createRadialGradient(pointer.x, pointer.y, 10, pointer.x, pointer.y, 260);
        grad.addColorStop(0, "rgba(56,189,248,0.22)");
        grad.addColorStop(0.6, "rgba(14,165,233,0.08)");
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Ambient raindrops
        if (frame % 48 === 0) {
          spawnRipple(Math.random() * w, Math.random() * h, false);
        }

        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += rp.speed;
          rp.alpha *= 0.972;
          if (rp.r >= rp.maxR || rp.alpha < 0.015) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.strokeStyle = `hsla(${rp.hue}, 90%, 70%, ${rp.alpha.toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          if (rp.r > 18) {
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, rp.r * 0.72, 0, Math.PI * 2);
            ctx.strokeStyle = `hsla(${rp.hue + 10}, 95%, 82%, ${(rp.alpha * 0.45).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      } else if (effectId === "constellation") {
        ctx.fillStyle = "#070B14";
        ctx.fillRect(0, 0, w, h);

        for (const p of nodes) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 180 && dist > 1) {
            p.vx += (dx / dist) * 0.02;
            p.vy += (dy / dist) * 0.02;
          }
          p.vx *= 0.99;
          p.vy *= 0.99;
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0 || p.x > w) p.vx *= -1;
          if (p.y < 0 || p.y > h) p.vy *= -1;
        }

        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          const pd = Math.hypot(a.x - pointer.x, a.y - pointer.y);
          if (pd < 190) {
            ctx.strokeStyle = `rgba(198,244,50,${((1 - pd / 190) * 0.48).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 130) {
              ctx.strokeStyle = `rgba(125,211,252,${((1 - d / 130) * 0.22).toFixed(3)})`;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.size, 0, Math.PI * 2);
          ctx.fillStyle = a.hue === 78 ? "rgba(198,244,50,0.85)" : "rgba(56,189,248,0.8)";
          ctx.fill();
        }
      } else if (effectId === "gravity-orbs") {
        ctx.fillStyle = "rgba(9,8,20,0.18)";
        ctx.fillRect(0, 0, w, h);

        for (const p of nodes) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const dist = Math.hypot(dx, dy) + 1;
          const pull = dist < 340 ? 0.14 : 0.025;
          p.vx += (dx / dist) * pull - (dy / dist) * 0.035;
          p.vy += (dy / dist) * pull + (dx / dist) * 0.035;
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.x += p.vx;
          p.y += p.vy;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.15, 0, Math.PI * 2);
          ctx.fillStyle =
            p.hue === 78 ? "rgba(198,244,50,0.82)" : "rgba(168,85,247,0.78)";
          ctx.fill();
        }
      } else if (effectId === "aurora-waves") {
        ctx.fillStyle = "#050A12";
        ctx.fillRect(0, 0, w, h);
        const mx = (pointer.x / Math.max(1, w) - 0.5) * 140;
        const my = (pointer.y / Math.max(1, h) - 0.5) * 90;

        const ribbons = [
          { yBase: 0.34, amp: 65, color: "rgba(16,185,129,0.22)", freq: 0.0045, sp: 0.0008 },
          { yBase: 0.50, amp: 80, color: "rgba(56,189,248,0.20)", freq: 0.0038, sp: 0.00065 },
          { yBase: 0.66, amp: 58, color: "rgba(167,139,250,0.20)", freq: 0.0052, sp: 0.0009 },
        ];
        for (const r of ribbons) {
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 28) {
            const wave =
              Math.sin(x * r.freq + t * r.sp + mx * 0.01) * r.amp +
              Math.cos(x * r.freq * 0.6 - t * r.sp * 0.7) * (r.amp * 0.5);
            const distInfluence = Math.exp(-Math.pow((x - pointer.x) / 280, 2)) * my;
            ctx.lineTo(x, h * r.yBase + wave + distInfluence);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = r.color;
          ctx.fill();
        }
      } else if (effectId === "starfield") {
        ctx.fillStyle = "rgba(4,5,11,0.38)";
        ctx.fillRect(0, 0, w, h);
        const cx = pointer.x * 0.35 + w * 0.325;
        const cy = pointer.y * 0.35 + h * 0.325;

        for (const s of stars) {
          s.z -= 4.2;
          if (s.z <= 1) {
            s.x = (Math.random() - 0.5) * w;
            s.y = (Math.random() - 0.5) * h;
            s.z = w;
          }
          const k = 320 / s.z;
          const px = s.x * k + cx;
          const py = s.y * k + cy;
          const sz = Math.max(0.6, (1 - s.z / w) * 3.1);
          if (px >= -20 && px <= w + 20 && py >= -20 && py <= h + 20) {
            ctx.beginPath();
            ctx.arc(px, py, sz, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(226,232,240,${Math.min(1, (1 - s.z / w) * 1.2).toFixed(3)})`;
            ctx.fill();
          }
        }
      } else if (effectId === "neon-grid") {
        ctx.fillStyle = "#070B0C";
        ctx.fillRect(0, 0, w, h);
        const step = 44;
        const spot = ctx.createRadialGradient(pointer.x, pointer.y, 10, pointer.x, pointer.y, 320);
        spot.addColorStop(0, "rgba(198,244,50,0.20)");
        spot.addColorStop(1, "transparent");
        ctx.fillStyle = spot;
        ctx.fillRect(0, 0, w, h);

        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += step) {
          const glow = Math.max(0.05, 0.38 - Math.abs(x - pointer.x) / 520);
          ctx.strokeStyle = `rgba(198,244,50,${glow.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        const offsetY = (t * 0.025) % step;
        for (let y = offsetY; y <= h; y += step) {
          const glow = Math.max(0.05, 0.38 - Math.abs(y - pointer.y) / 480);
          ctx.strokeStyle = `rgba(198,244,50,${glow.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (effectId === "bubbles") {
        ctx.fillStyle = "#06131C";
        ctx.fillRect(0, 0, w, h);

        for (const b of bubbles) {
          const dx = b.x - pointer.x;
          const dy = b.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 140 && dist > 1) {
            b.vx += (dx / dist) * 0.16;
            b.vy += (dy / dist) * 0.08;
          }
          b.vx *= 0.96;
          b.x += b.vx + Math.sin(t * 0.001 + b.phase) * 0.35;
          b.y += b.vy;
          if (b.y < -b.size - 20) {
            b.y = h + b.size;
            b.x = Math.random() * w;
            b.vy = -(0.35 + Math.random() * 0.85);
          }
          const rg = ctx.createRadialGradient(
            b.x - b.size * 0.3,
            b.y - b.size * 0.3,
            b.size * 0.1,
            b.x,
            b.y,
            b.size
          );
          rg.addColorStop(0, `hsla(${b.hue}, 90%, 92%, 0.35)`);
          rg.addColorStop(0.75, `hsla(${b.hue}, 80%, 65%, 0.08)`);
          rg.addColorStop(1, `hsla(${b.hue}, 90%, 75%, 0.28)`);
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
          ctx.fillStyle = rg;
          ctx.fill();
        }
      } else if (effectId === "fireflies") {
        ctx.fillStyle = "#090F0B";
        ctx.fillRect(0, 0, w, h);

        for (const f of fireflies) {
          const dx = pointer.x - f.x;
          const dy = pointer.y - f.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 260 && dist > 18) {
            f.vx += (dx / dist) * 0.025;
            f.vy += (dy / dist) * 0.025;
          }
          f.vx += (Math.random() - 0.5) * 0.05;
          f.vy += (Math.random() - 0.5) * 0.05;
          f.vx *= 0.97;
          f.vy *= 0.97;
          f.x = (f.x + f.vx + w) % w;
          f.y = (f.y + f.vy + h) % h;

          const pulse = 0.45 + 0.55 * Math.sin(t * 0.004 + f.phase);
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size * 7);
          g.addColorStop(0, `hsla(${f.hue}, 95%, 68%, ${(pulse * 0.85).toFixed(3)})`);
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.size * 7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (effectId === "matrix-rain") {
        ctx.fillStyle = "rgba(4,10,6,0.12)";
        ctx.fillRect(0, 0, w, h);
        ctx.font = "14px ui-monospace, SFMono-Regular, monospace";
        const colW = w / drops.length;
        for (let i = 0; i < drops.length; i++) {
          const x = i * colW;
          const y = drops[i] * 18;
          const nearCursor = Math.hypot(x - pointer.x, y - pointer.y) < 160;
          const char = glyphs[Math.floor(Math.random() * glyphs.length)];
          ctx.fillStyle = nearCursor ? "rgba(198,244,50,0.95)" : "rgba(16,185,129,0.55)";
          ctx.fillText(char, x, y);
          if (y > h && Math.random() > 0.975) drops[i] = 0;
          drops[i] += nearCursor ? 1.1 : 0.65;
        }
      } else if (effectId === "magnetic-dots") {
        ctx.fillStyle = "#0A0C0F";
        ctx.fillRect(0, 0, w, h);
        const gap = 34;
        for (let x = gap * 0.5; x < w; x += gap) {
          for (let y = gap * 0.5; y < h; y += gap) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const dist = Math.hypot(dx, dy);
            const influence = Math.max(0, 1 - dist / 190);
            const ox = influence > 0 ? (dx / (dist + 1)) * influence * 10 : 0;
            const oy = influence > 0 ? (dy / (dist + 1)) * influence * 10 : 0;
            const r = 1.4 + influence * 3.8;
            ctx.beginPath();
            ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
            ctx.fillStyle =
              influence > 0.08
                ? `rgba(198,244,50,${(0.28 + influence * 0.72).toFixed(3)})`
                : "rgba(255,255,255,0.16)";
            ctx.fill();
          }
        }
      } else if (effectId === "liquid-blobs") {
        ctx.fillStyle = "#0D0916";
        ctx.fillRect(0, 0, w, h);
        for (const bl of blobs) {
          let cx = bl.bx * w + Math.sin(t * bl.sp + bl.ph) * 90;
          let cy = bl.by * h + Math.cos(t * bl.sp * 0.9 + bl.ph) * 70;
          const dx = cx - pointer.x;
          const dy = cy - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 280 && dist > 1) {
            cx += (dx / dist) * (1 - dist / 280) * 65;
            cy += (dy / dist) * (1 - dist / 280) * 65;
          }
          const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, bl.r);
          g.addColorStop(0, bl.color);
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, bl.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (effectId === "hex-pulse") {
        ctx.fillStyle = "#080B12";
        ctx.fillRect(0, 0, w, h);
        const r = 30;
        const dxStep = r * 1.5;
        const dyStep = r * Math.sqrt(3);
        ctx.lineWidth = 1;
        for (let col = 0; col * dxStep < w + r; col++) {
          for (let row = 0; row * dyStep < h + r; row++) {
            const cx = col * dxStep;
            const cy = row * dyStep + (col % 2 === 1 ? dyStep / 2 : 0);
            const dist = Math.hypot(cx - pointer.x, cy - pointer.y);
            const glow = Math.max(0, 1 - dist / 200);
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
              const a = (Math.PI / 3) * k;
              const vx = cx + (r - 2) * Math.cos(a);
              const vy = cy + (r - 2) * Math.sin(a);
              if (k === 0) ctx.moveTo(vx, vy);
              else ctx.lineTo(vx, vy);
            }
            ctx.closePath();
            ctx.strokeStyle =
              glow > 0.05
                ? `rgba(56,189,248,${(0.12 + glow * 0.65).toFixed(3)})`
                : "rgba(255,255,255,0.055)";
            ctx.stroke();
            if (glow > 0.15) {
              ctx.fillStyle = `rgba(56,189,248,${(glow * 0.16).toFixed(3)})`;
              ctx.fill();
            }
          }
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [effectId]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none"
    />
  );
};
