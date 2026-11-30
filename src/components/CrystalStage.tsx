"use client";

import { useEffect, useRef, useState } from "react";
import { rand, useParticles } from "@/hooks/useParticles";
import { playCandyBreak, playCandyCrack, playGolden, playJuice } from "@/lib/audio";
import ChipBar from "./ChipBar";
import type { StageProps } from "./stage";

type Kind = "strawberry" | "grape" | "mandarin";
const KINDS = [
  { id: "strawberry", label: "いちご" },
  { id: "grape", label: "ぶどう" },
  { id: "mandarin", label: "みかん" },
] as const;

// core: 果物の見た目 / juice: 果汁の色 / rate: 音の高さ
const FRUITS: Record<Kind, { core: string; juice: string; rate: number }> = {
  strawberry: {
    core:
      "radial-gradient(circle at 32% 26%, rgba(255,255,255,0.55) 0 8%, transparent 18%), radial-gradient(rgba(255,230,160,0.8) 1.2px, transparent 1.8px) 0 0 / 10px 10px, radial-gradient(circle at 50% 55%, #ff6b7d, #d92c4a)",
    juice: "#ff5470",
    rate: 1,
  },
  grape: {
    core:
      "radial-gradient(circle at 32% 26%, rgba(255,255,255,0.7) 0 9%, transparent 20%), radial-gradient(circle at 50% 55%, #b9e08a, #7fb856)",
    juice: "#a8d878",
    rate: 1.15,
  },
  mandarin: {
    core:
      "radial-gradient(circle at 32% 26%, rgba(255,255,255,0.55) 0 8%, transparent 18%), repeating-conic-gradient(from 0deg, rgba(255,255,255,0.12) 0 12deg, transparent 12deg 30deg), radial-gradient(circle at 50% 55%, #ffb347, #f08a1c)",
    juice: "#ffae3a",
    rate: 0.9,
  },
};

const COUNT = 4; // 串にさす果物の数
const SHELL = "rgba(255, 226, 170, 0.9)"; // 飴のかけらの色

/** 殻のひび割れ（0〜100の座標のSVGパス） */
const makeCracks = (): string[] =>
  Array.from({ length: 4 }, () => {
    let x = 50 + rand(-22, 22);
    let y = 50 + rand(-22, 22);
    let a = rand(0, Math.PI * 2);
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let i = 0; i < 3; i++) {
      a += rand(-0.7, 0.7);
      const len = rand(10, 18);
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return d;
  });

/**
 * 果物ひとつぶん。stage:
 * 0=飴の殻 / 1=ひびが入った / 2=殻がとれて果物 / 3=1回つぶれた / 4=はじけて消えた
 */
function Fruit({ kind, stage, onHit }: { kind: Kind; stage: number; onHit: (el: HTMLElement) => void }) {
  const [cracks] = useState(makeCracks);
  const f = FRUITS[kind];
  return (
    <div
      role="button"
      tabIndex={stage >= 4 ? -1 : 0}
      aria-label={stage < 2 ? "飴をまとった果物を割る" : "果物をつぶす"}
      className="fruit"
      style={{ pointerEvents: stage >= 4 ? "none" : "auto" }}
      onPointerDown={(e) => {
        e.preventDefault();
        onHit(e.currentTarget);
      }}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onHit(e.currentTarget);
        }
      }}
    >
      <div
        className="fruit-core"
        style={{
          background: f.core,
          transform: stage >= 4 ? "scale(1.4)" : stage === 3 ? "scale(1.12, 0.86)" : "none",
          opacity: stage >= 4 ? 0 : 1,
        }}
      />
      {stage === 3 && (
        <div
          className="fruit-juice"
          style={{ background: `radial-gradient(circle at 50% 60%, ${f.juice}cc, transparent 70%)` }}
        />
      )}
      {stage < 2 && (
        <div className="fruit-shell">
          {stage === 1 && (
            <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
              {cracks.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke="rgba(255,255,255,0.95)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
            </svg>
          )}
        </div>
      )}
    </div>
  );
}

export default function CrystalStage({ onTouch, onDiscover, effect }: StageProps) {
  const { containerRef, canvasRef, sparkle, chips, splash } = useParticles(effect);
  const [kind, setKind] = useState<Kind>("strawberry");
  const kindRef = useRef<Kind>("strawberry");
  const [stages, setStages] = useState<number[]>(() => Array(COUNT).fill(0));
  const stagesRef = useRef<number[]>(Array(COUNT).fill(0));
  const [round, setRound] = useState(0); // 新しい串に替わるたびに増える
  const locked = useRef(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const newSkewer = () => {
    stagesRef.current = Array(COUNT).fill(0);
    setStages([...stagesRef.current]);
    setRound((r) => r + 1);
    locked.current = false;
  };

  const choose = (id: string) => {
    clearTimeout(resetTimer.current);
    kindRef.current = id as Kind;
    setKind(id as Kind);
    newSkewer(); // 果物を替えたら、新しい串にする
  };

  const hit = (i: number, el: HTMLElement) => {
    const st = stagesRef.current;
    const s = st[i];
    if (locked.current || s >= 4) return;
    const { rate, juice } = FRUITS[kindRef.current];
    const box = containerRef.current!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2 - box.left;
    const y = r.top + r.height / 2 - box.top;

    onTouch("tap"); // 割るのも、つぶすのも、1回ごとに経験値
    if (s === 0) {
      playCandyCrack(rate); // ひびが入る
    } else if (s === 1) {
      playCandyBreak(rate); // 殻がパリッと割れる
      chips(x, y, 10, SHELL);
      sparkle(x, y, 4);
    } else if (s === 2) {
      playJuice(false, rate); // 1回目：ぷちゅっ
      splash(x, y, 6, juice);
    } else {
      playJuice(true, rate); // 2回目：じゅわっとはじける
      splash(x, y, 16, juice);
    }

    st[i] = s + 1;
    setStages([...st]);

    // 串の果物を全部楽しんだら、ごほうび。新しい串に替わる
    if (st.every((v) => v >= 4)) {
      locked.current = true;
      playGolden();
      onTouch("hold", 8);
      onDiscover("crystal");
      resetTimer.current = setTimeout(newSkewer, 800);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative flex-1 touch-none select-none overflow-hidden"
      role="application"
      aria-label="クリスタルフルーツ"
    >
      <div className="skewer" style={{ top: 58, bottom: 20 }} aria-hidden />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 pt-12">
        {stages.map((s, i) => (
          <Fruit key={`${round}-${i}`} kind={kind} stage={s} onHit={(el) => hit(i, el)} />
        ))}
      </div>
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <ChipBar items={KINDS} value={kind} onSelect={choose} />
    </div>
  );
}
