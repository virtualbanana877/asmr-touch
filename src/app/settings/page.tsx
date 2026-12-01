"use client";

import Link from "next/link";
import { useGame } from "@/hooks/useGame";
import { useSettings } from "@/hooks/useSettings";
import { playPop } from "@/lib/audio";

function Toggle({
  label,
  desc,
  on,
  onChange,
}: {
  label: string;
  desc: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-start justify-between gap-4 rounded-2xl bg-shade p-4 text-left focus-visible:outline-2 focus-visible:outline-film-lemon"
    >
      <span>
        <span className="block font-bold">{label}</span>
        <span className="mt-1 block text-sm text-white/60">{desc}</span>
      </span>
      <span
        aria-hidden
        className={`relative mt-1 h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-film-cyan" : "bg-white/20"}`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${on ? "translate-x-5" : ""}`}
        />
      </span>
    </button>
  );
}

export default function SettingsPage() {
  useGame(); // テーマを反映するため
  const { settings, update } = useSettings();

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 py-6">
      <Link href="/" className="text-sm text-white/70">
        ← 触りにいく
      </Link>
      <h1 className="mt-4 text-2xl font-bold">設定</h1>

      <section className="mt-6">
        <h2 className="text-lg font-bold">音</h2>
        <div className="mt-3 rounded-2xl bg-shade p-4">
          <label className="flex items-baseline justify-between font-bold" htmlFor="volume">
            音量
            <span className="text-sm font-normal text-white/60">{Math.round(settings.volume * 100)}%</span>
          </label>
          <input
            id="volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => update({ volume: Number(e.target.value) })}
            // 手を離したときに、いまの音量で1回鳴らす
            onPointerUp={() => playPop("soft", 1)}
            onKeyUp={() => playPop("soft", 1)}
            className="mt-3 w-full accent-[#8fe3e0]"
          />
        </div>
        <div className="mt-3">
          <Toggle
            label="ミュート"
            desc="すべての音を止めます"
            on={settings.muted}
            onChange={(v) => update({ muted: v })}
          />
        </div>
        <div className="mt-3">
          <Toggle
            label="音を左右に振る"
            desc="触った位置に合わせて、音が左右から聞こえます。イヤホン向けです"
            on={settings.stereo}
            onChange={(v) => update({ stereo: v })}
          />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold">見た目</h2>
        <div className="mt-3">
          <Toggle
            label="演出をひかえめにする"
            desc="しぶきを減らし、画面のゆらぎや光る演出を止めます"
            on={settings.reduce}
            onChange={(v) => update({ reduce: v })}
          />
        </div>
      </section>
    </main>
  );
}
