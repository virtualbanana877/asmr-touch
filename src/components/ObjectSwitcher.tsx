"use client";

import { useEffect, useState } from "react";
import { UNLOCKS, type ObjectId } from "@/lib/game";

const OBJECTS = UNLOCKS.filter((u) => u.kind === "object");

type Props = { level: number; current: ObjectId; onSelect: (id: ObjectId) => void };

const arrow =
  "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-shade text-xl text-foam focus-visible:outline-2 focus-visible:outline-film-lemon";

export default function ObjectSwitcher({ level, current, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const unlocked = OBJECTS.filter((o) => o.level <= level);
  const idx = Math.max(0, unlocked.findIndex((o) => o.id === current));
  const cur = OBJECTS.find((o) => o.id === current);

  /** 解放済みのオブジェクトを、順番に切り替える（端までいくとぐるっと一周する） */
  const step = (d: number) => {
    if (unlocked.length === 0) return;
    onSelect(unlocked[(idx + d + unlocked.length) % unlocked.length].id as ObjectId);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <nav aria-label="さわるもの" className="flex items-center gap-2 px-5 pb-2">
        <button type="button" aria-label="前のオブジェクト" onClick={() => step(-1)} className={arrow}>
          ‹
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-w-0 flex-1 rounded-full bg-shade px-4 py-2 text-center focus-visible:outline-2 focus-visible:outline-film-lemon"
        >
          <span className="font-bold text-film-cyan">{cur?.name}</span>
          <span className="ml-2 text-xs text-white/50">
            {unlocked.length} / {OBJECTS.length} ・ 一覧
          </span>
        </button>
        <button type="button" aria-label="次のオブジェクト" onClick={() => step(1)} className={arrow}>
          ›
        </button>
      </nav>

      {open && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/55"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="さわるものをえらぶ"
            className="max-h-[75dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-night p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">さわるもの</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full bg-shade px-4 py-1.5 text-sm text-foam focus-visible:outline-2 focus-visible:outline-film-lemon"
              >
                とじる
              </button>
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-3">
              {OBJECTS.map((o) => {
                const unlockedIt = o.level <= level;
                const active = o.id === current;
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      disabled={!unlockedIt}
                      aria-pressed={active}
                      onClick={() => {
                        onSelect(o.id as ObjectId);
                        setOpen(false);
                      }}
                      className={`h-full w-full rounded-2xl p-4 text-left focus-visible:outline-2 focus-visible:outline-film-lemon ${
                        active
                          ? "bg-film-cyan text-night"
                          : unlockedIt
                            ? "bg-shade text-foam"
                            : "bg-white/5 text-white/35"
                      }`}
                    >
                      <p className="font-bold">{unlockedIt ? o.name : "？？？"}</p>
                      <p className="mt-1 text-xs opacity-80">
                        {unlockedIt ? o.desc : `Lv.${o.level} で解放`}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
