"use client";

import { useEffect, useRef } from "react";
import { useOnHidden } from "@/hooks/useOnHidden";
import {
  playMemPeel,
  playMemPress,
  playMemRise,
  startMemFoam,
  stopAllStreams,
  type AudioStream,
} from "@/lib/audio";
import type { StageProps } from "./stage";

const GW = 72; // へこみを記録する格子の大きさ
const GH = 50;
const BASE: [number, number, number] = [255, 222, 150];
const SIGMA = 6.5; // 指のへこみの広がり（格子の何マスぶんか）

export default function MemFoamStage({ onTouch, onDiscover }: StageProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const depth = useRef(new Float32Array(GW * GH)); // 0=平ら 1=いちばん深い
  const pad = useRef({ x: 0, y: 0, w: 300, h: 210 });
  const pointer = useRef<{ x: number; y: number; id: number; t: number } | null>(null);
  const press = useRef(0); // 押しこみの深さ（押している間にゆっくり増える）
  const paid = useRef(false);
  const downAt = useRef(0); // 押しはじめた時刻
  const wake = useRef<() => void>(() => {});
  const stream = useRef<AudioStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const lastMove = useRef(0);
  const moved = useRef(0);
  const discoverRef = useRef(onDiscover);
  const onTouchRef = useRef(onTouch);

  useEffect(() => {
    discoverRef.current = onDiscover;
    onTouchRef.current = onTouch;
  });

  /** (x,y)を中心に、へこみをつける */
  const stamp = (x: number, y: number, amount: number) => {
    const { x: px, y: py, w: pw, h: ph } = pad.current;
    const gx = ((x - px) / pw) * GW;
    const gy = ((y - py) / ph) * GH;
    if (gx < -8 || gx > GW + 8 || gy < -8 || gy > GH + 8) return;
    const d = depth.current;
    const R = Math.ceil(SIGMA * 3);
    for (let j = Math.max(0, Math.floor(gy - R)); j <= Math.min(GH - 1, Math.ceil(gy + R)); j++) {
      for (let i = Math.max(0, Math.floor(gx - R)); i <= Math.min(GW - 1, Math.ceil(gx + R)); i++) {
        const d2 = (i - gx) ** 2 + (j - gy) ** 2;
        const target = amount * Math.exp(-d2 / (2 * SIGMA * SIGMA));
        const k = j * GW + i;
        if (target > d[k]) d[k] = target;
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const box = boxRef.current!;
    const ctx = canvas.getContext("2d")!;
    const off = document.createElement("canvas");
    off.width = GW;
    off.height = GH;
    const octx = off.getContext("2d")!;
    const img = octx.createImageData(GW, GH);
    let w = 0;
    let h = 0;
    let last = 0;
    let running = false;
    let raf = 0;
    let dentFound = false;

    const roundPath = (x: number, y: number, ww: number, hh: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + ww, y, x + ww, y + hh, r);
      ctx.arcTo(x + ww, y + hh, x, y + hh, r);
      ctx.arcTo(x, y + hh, x, y, r);
      ctx.arcTo(x, y, x + ww, y, r);
      ctx.closePath();
    };

    const draw = () => {
      const d = depth.current;
      const data = img.data;
      // へこみの斜面の向きで、明るさを変える（左上から光が当たっている）
      for (let j = 0; j < GH; j++) {
        for (let i = 0; i < GW; i++) {
          const k = j * GW + i;
          const dl = d[j * GW + Math.max(0, i - 1)];
          const dr = d[j * GW + Math.min(GW - 1, i + 1)];
          const du = d[Math.max(0, j - 1) * GW + i];
          const dd = d[Math.min(GH - 1, j + 1) * GW + i];
          const s = dr - dl + (dd - du);
          const shade = Math.max(0.55, Math.min(1.25, 1 - d[k] * 0.22 - s * 1.4));
          const o = k * 4;
          data[o] = BASE[0] * shade;
          data[o + 1] = BASE[1] * shade;
          data[o + 2] = BASE[2] * shade;
          data[o + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);

      const { x, y, w: pw, h: ph } = pad.current;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(x + pw / 2, y + ph + 14, pw * 0.48, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      roundPath(x, y, pw, ph, 36);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, x, y, pw, ph);
      const gg = ctx.createLinearGradient(0, y, 0, y + ph);
      gg.addColorStop(0, "rgba(255,255,255,0.22)");
      gg.addColorStop(1, "rgba(0,0,0,0.12)");
      ctx.fillStyle = gg;
      ctx.fillRect(x, y, pw, ph);
      ctx.restore();

      roundPath(x, y, pw, ph, 36);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = box.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pw = Math.min(w - 48, 320);
      const ph = pw * 0.7;
      pad.current = { x: (w - pw) / 2, y: (h - ph) / 2, w: pw, h: ph };
      draw();
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(box);

    const frame = (t: number) => {
      const dt = Math.min((t - last) / 1000, 0.05);
      last = t;
      const d = depth.current;
      const p = pointer.current;

      if (p) {
        // 押している間、ゆっくり深く沈んでいく
        press.current = Math.min(1, press.current + dt / 0.35);
        stamp(p.x, p.y, press.current);
        if (press.current >= 1 && !paid.current) {
          paid.current = true;
          onTouchRef.current("hold", 2); // しっかり押しこんだら経験値
        }
      }

      // ゆっくり元に戻る（深いほど少し速く）
      let sum = 0;
      let covered = 0;
      for (let k = 0; k < d.length; k++) {
        let v = d[k];
        if (v > 0) {
          v -= dt * (0.05 + 0.1 * v);
          if (v < 0) v = 0;
          d[k] = v;
          sum += v;
          if (v > 0.5) covered++;
        }
      }
      if (!dentFound && covered > GW * GH * 0.45) {
        dentFound = true;
        discoverRef.current("dentall");
      }

      draw();
      if (p || sum > 0.5) {
        raf = requestAnimationFrame(frame);
      } else {
        running = false;
        d.fill(0);
        draw();
      }
    };

    wake.current = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(
    () => () => {
      clearInterval(timer.current);
      stream.current?.stop();
      stopAllStreams();
    },
    [],
  );

  const local = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const end = () => {
    if (pointer.current && press.current > 0.15) {
      // 指にはりついていたスクイーズが、はなれる「ぺり…ぺり…ぺちっ」。深く長く押すほど、長くはりつく
      const held = Math.min(performance.now() - downAt.current, 1500) / 1500;
      playMemPeel(Math.min(1, press.current * 0.6 + held * 0.4));
      if (press.current > 0.3) playMemRise(); // そのあと、すう…と戻りはじめる
    }
    pointer.current = null;
    press.current = 0;
    clearInterval(timer.current);
    stream.current?.stop();
    stream.current = null;
    wake.current();
  };

  useOnHidden(end);

  return (
    <div
      ref={boxRef}
      className="relative flex-1 touch-none select-none overflow-hidden"
      role="application"
      aria-label="低反発スクイーズを押しこむ"
      onPointerDown={(e) => {
        if (pointer.current) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = local(e);
        pointer.current = { ...p, id: e.pointerId, t: performance.now() };
        press.current = 0;
        paid.current = false;
        downAt.current = performance.now();
        lastMove.current = performance.now();
        clearInterval(timer.current);
        stream.current?.stop();
        stream.current = startMemFoam();
        stream.current?.set(0.4);
        playMemPress();
        timer.current = setInterval(() => {
          if (performance.now() - lastMove.current > 150) stream.current?.set(0);
        }, 100);
        wake.current();
      }}
      onPointerMove={(e) => {
        const prev = pointer.current;
        if (!prev || e.pointerId !== prev.id) return;
        const p = local(e);
        const now = performance.now();
        const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
        if (dist > 0) {
          // 指が動いたあとにも、へこみが残るように、通った道すじをうめる
          const steps = Math.max(1, Math.ceil(dist / 6));
          for (let i = 1; i <= steps; i++) {
            stamp(prev.x + ((p.x - prev.x) * i) / steps, prev.y + ((p.y - prev.y) * i) / steps, press.current);
          }
          lastMove.current = now;
          const speed = (dist / Math.max(now - prev.t, 1)) * 1000;
          stream.current?.set(Math.min(1, speed / 700 + 0.15));

          // なぞった距離に応じて経験値（100pxごとに+1）
          moved.current += dist;
          const units = Math.floor(moved.current / 100);
          if (units > 0) {
            moved.current -= units * 100;
            onTouch("hold", units);
          }
        }
        pointer.current = { ...p, id: prev.id, t: now };
        wake.current();
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  );
}
