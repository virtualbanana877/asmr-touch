"use client";

import { useEffect, useRef, useState } from "react";
import { useOnHidden } from "@/hooks/useOnHidden";
import { rand, useParticles } from "@/hooks/useParticles";
import { playCrack, playPuni, playWaxBreak, playWaxSnap } from "@/lib/audio";
import type { StageProps } from "./stage";

const STEPS = 12; // 握りこみを12段階に区切り、段階をまたぐたびに「パキッ」
const RECOAT_MS = 4000; // 全部とれたまま触らないと、ロウがまた塗られる
const WAX_COLOR = "#f7c3d9";
const RING_EDGES = [0, 17, 33, 48, 62]; // 球の中心からの距離（球の半径=50）
const RING_SECTORS = [1, 6, 10, 14];

type Status = "solid" | "cracked" | "gone";
type Pt = [number, number];
type Piece = { pts: Pt[]; cx: number; cy: number; fill: string };
type Shard = {
  pts: Pt[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  age: number;
  life: number;
  color: string;
};

const pick = (a: number[]) => a[Math.floor(Math.random() * a.length)];

function makePiece(pts: Pt[]): Piece {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const light = 90 - (cy / 100) * 8 + rand(-2.5, 2.5); // 上のほうがすこし明るい
  return { pts, cx, cy, fill: `hsl(335, 72%, ${light.toFixed(1)}%)` };
}

/** 球をおおうロウの殻を、割れる破片に分ける（同心円と放射状の区切り） */
function makePieces(): Piece[] {
  const list: Piece[] = [];
  const center: Pt[] = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return [50 + Math.cos(a) * RING_EDGES[1], 50 + Math.sin(a) * RING_EDGES[1]];
  });
  list.push(makePiece(center));
  for (let k = 1; k < RING_EDGES.length - 1; k++) {
    const n = RING_SECTORS[k];
    const rin = RING_EDGES[k];
    const rout = RING_EDGES[k + 1];
    const off = rand(0, Math.PI * 2);
    // 区切りの角度。となり合う破片で共有する（最初と最後はずらさない）
    const bounds = Array.from({ length: n + 1 }, (_, s) =>
      s === 0 || s === n ? off + (s / n) * Math.PI * 2 : off + (s / n) * Math.PI * 2 + rand(-0.12, 0.12),
    );
    for (let s = 0; s < n; s++) {
      const a0 = bounds[s];
      const a1 = bounds[s + 1];
      const pts: Pt[] = [];
      for (let u = 0; u <= 3; u++) {
        const a = a0 + ((a1 - a0) * u) / 3;
        pts.push([50 + Math.cos(a) * rout, 50 + Math.sin(a) * rout]);
      }
      for (let u = 3; u >= 0; u--) {
        const a = a0 + ((a1 - a0) * u) / 3;
        pts.push([50 + Math.cos(a) * rin, 50 + Math.sin(a) * rin]);
      }
      list.push(makePiece(pts));
    }
  }
  return list;
}

export default function SqueezeStage({ onTouch, onDiscover, effect }: StageProps) {
  const { containerRef, canvasRef, sparkle, chips } = useParticles(effect);
  const shardRef = useRef<HTMLCanvasElement>(null);
  const ballRef = useRef<HTMLDivElement>(null);
  const pressing = useRef(false);
  const depth = useRef(0); // 0=自然な形 / 1=いっぱいに握った
  const vel = useRef(0);
  const lastStep = useRef(0);
  const wake = useRef<() => void>(() => {});
  const wakeShards = useRef<() => void>(() => {});
  const shards = useRef<Shard[]>([]);
  const total = useRef(0);
  const wiggle = useRef(0);
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const crackRef = useRef<(strong: boolean) => void>(() => {});
  const touchedAt = useRef(0);

  const [pieces] = useState<Piece[]>(makePieces);
  const st = useRef<Status[]>(pieces.map((): Status => "solid"));
  const [status, setStatus] = useState<Status[]>(() => pieces.map((): Status => "solid"));
  const [coat, setCoat] = useState(0);

  /** 割れた破片を、球の位置から落とす */
  const spawnShard = (i: number) => {
    const s = containerRef.current!.getBoundingClientRect();
    const b = ballRef.current!.getBoundingClientRect();
    const sx = (px: number) => b.left - s.left + (px / 100) * b.width;
    const sy = (py: number) => b.top - s.top + (py / 100) * b.height;
    const pc = pieces[i];
    const cx = sx(pc.cx);
    const cy = sy(pc.cy);
    shards.current.push({
      pts: pc.pts.map(([x, y]): Pt => [sx(x) - cx, sy(y) - cy]),
      x: cx,
      y: cy,
      vx: rand(-90, 90),
      vy: rand(-170, -60),
      rot: 0,
      vr: rand(-6, 6),
      age: 0,
      life: rand(0.8, 1.1),
      color: pc.fill,
    });
    chips(cx, cy, 3, WAX_COLOR); // ロウの粉
    wakeShards.current();
  };

  const crack = (strong: boolean) => {
    touchedAt.current = performance.now();
    const cur = st.current;

    if (cur.some((v) => v !== "gone")) {
      playCrack(strong);
      if (strong) {
        const cracked: number[] = [];
        const solid: number[] = [];
        cur.forEach((v, i) => {
          if (v === "cracked") cracked.push(i);
          else if (v === "solid") solid.push(i);
        });
        // ひびの入った破片が、パキッと外れて落ちる
        if (cracked.length > 0 && Math.random() < 0.8) {
          const i = pick(cracked);
          cur[i] = "gone";
          spawnShard(i);
          playWaxSnap();
        }
        // 新しく、ひびが入る
        if (solid.length > 0) cur[pick(solid)] = "cracked";
        setStatus([...cur]);

        if (cur.every((v) => v === "gone")) {
          // 殻が全部とれた
          playWaxBreak();
          const s = containerRef.current!.getBoundingClientRect();
          const b = ballRef.current!.getBoundingClientRect();
          chips(b.left - s.left + b.width / 2, b.top - s.top + b.height / 2, 16, WAX_COLOR);
          onTouch("hold", 10);
          onDiscover("waxbreak");
        }
      }
    } else {
      // 殻がとれたあとの、中のふにゅふにゅ
      playPuni(strong);
      const s = containerRef.current!.getBoundingClientRect();
      const b = ballRef.current!.getBoundingClientRect();
      sparkle(b.left - s.left + rand(0.2, 0.8) * b.width, b.top - s.top + rand(0.15, 0.85) * b.height, 2);
    }

    total.current += 1;
    if (strong && total.current % 2 === 0) onTouch("hold", 1); // 2回に1回、経験値
    if (total.current >= 100) onDiscover("pakipaki");
  };

  useEffect(() => {
    crackRef.current = crack;
  });

  // 握りこみのアニメーション
  useEffect(() => {
    let last = 0;
    let running = false;
    let raf = 0;

    const apply = () => {
      const el = ballRef.current;
      if (el) el.style.transform = `scale(${1 + depth.current * 0.26}, ${1 - depth.current * 0.32})`;
    };

    const frame = (t: number) => {
      const dt = Math.min((t - last) / 1000, 0.033);
      last = t;

      if (pressing.current) {
        depth.current = Math.min(1, depth.current + dt / 0.9); // 約0.9秒で握りきる
        vel.current = 0;
      } else {
        // 離すとバネで戻り、少しふくらんでから落ち着く
        const acc = -170 * depth.current - 11 * vel.current;
        vel.current += acc * dt;
        depth.current += vel.current * dt;
      }
      apply();

      const step = Math.max(0, Math.floor(depth.current * STEPS));
      if (step !== lastStep.current) {
        const diff = step - lastStep.current;
        const n = Math.min(3, Math.abs(diff));
        for (let i = 0; i < n; i++) crackRef.current(diff > 0); // 握る=強く、戻る=やさしく
        lastStep.current = step;
      }

      if (pressing.current || Math.abs(depth.current) > 0.003 || Math.abs(vel.current) > 0.02) {
        raf = requestAnimationFrame(frame);
      } else {
        running = false;
        depth.current = 0;
        lastStep.current = 0;
        apply();
      }
    };

    wake.current = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    return () => cancelAnimationFrame(raf);
  }, []);

  // 落ちていく破片の描画
  useEffect(() => {
    const canvas = shardRef.current!;
    const box = containerRef.current!;
    const ctx = canvas.getContext("2d")!;
    let w = 0;
    let h = 0;
    let last = 0;
    let running = false;
    let raf = 0;

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = box.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(box);

    const frame = (t: number) => {
      const dt = Math.min((t - last) / 1000, 0.05);
      last = t;
      ctx.clearRect(0, 0, w, h);
      const list = shards.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i];
        s.age += dt;
        if (s.age >= s.life) {
          list.splice(i, 1);
          continue;
        }
        s.vy += 900 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vr * dt;
        const k = s.age / s.life;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = 1 - k * k;
        ctx.fillStyle = s.color;
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        s.pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (list.length > 0) {
        raf = requestAnimationFrame(frame);
      } else {
        running = false;
        ctx.clearRect(0, 0, w, h);
      }
    };
    wakeShards.current = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [containerRef]);

  // 殻が全部とれたまま触らないでいると、ロウがまた塗られる
  useEffect(() => {
    const id = setInterval(() => {
      if (
        st.current.every((v) => v === "gone") &&
        !pressing.current &&
        performance.now() - touchedAt.current > RECOAT_MS
      ) {
        st.current = pieces.map((): Status => "solid");
        setStatus([...st.current]);
        setCoat((c) => c + 1);
      }
    }, 500);
    return () => clearInterval(id);
  }, [pieces]);

  const press = (x: number, y: number) => {
    if (pressing.current) return;
    pressing.current = true;
    lastPos.current = { x, y };
    wiggle.current = 0;
    touchedAt.current = performance.now();
    onTouch("tap");
    crack(true);
    wake.current();
  };

  const release = () => {
    if (!pressing.current) return;
    pressing.current = false;
    lastPos.current = null;
    touchedAt.current = performance.now();
    wake.current();
  };

  // 別のタブに移ったら、握るのをやめる
  useOnHidden(release);

  return (
    <div ref={containerRef} className="relative flex-1 touch-none select-none overflow-hidden">
      <div className="absolute inset-0 grid place-items-center">
        <div
          ref={ballRef}
          role="button"
          tabIndex={0}
          aria-label="ロウつきスクイーズを握る"
          className="squeeze"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            press(e.clientX, e.clientY);
          }}
          // 握ったまま動かすと、ひねった分だけパキッと鳴る
          onPointerMove={(e) => {
            const prev = lastPos.current;
            if (!pressing.current || !prev) return;
            wiggle.current += Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
            lastPos.current = { x: e.clientX, y: e.clientY };
            if (wiggle.current >= 40) {
              wiggle.current -= 40;
              crack(true);
            }
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onKeyDown={(e) => {
            if ((e.key === " " || e.key === "Enter") && !e.repeat) {
              e.preventDefault();
              press(0, 0);
            }
          }}
          onKeyUp={release}
        >
          <div className="squeeze-wax" aria-hidden>
            <svg key={coat} viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
              {pieces.map((p, i) =>
                status[i] === "gone" ? null : (
                  <polygon
                    key={i}
                    points={p.pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
                    fill={p.fill}
                    stroke={status[i] === "cracked" ? "rgba(255,255,255,0.95)" : p.fill}
                    strokeWidth={status[i] === "cracked" ? 0.9 : 0.8}
                    strokeLinejoin="round"
                  />
                ),
              )}
            </svg>
          </div>
        </div>
      </div>
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <canvas ref={shardRef} className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  );
}
