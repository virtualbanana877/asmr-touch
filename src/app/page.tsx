"use client";

import Link from "next/link";
import { useCallback, useState, type ComponentType } from "react";
import BrushStage from "@/components/BrushStage";
import BubbleStage from "@/components/BubbleStage";
import CrumpleStage from "@/components/CrumpleStage";
import CrystalStage from "@/components/CrystalStage";
import CutStage from "@/components/CutStage";
import FoamStage from "@/components/FoamStage";
import HUD from "@/components/HUD";
import JellyStage from "@/components/JellyStage";
import KeysStage from "@/components/KeysStage";
import MarbleStage from "@/components/MarbleStage";
import MemFoamStage from "@/components/MemFoamStage";
import ObjectSwitcher from "@/components/ObjectSwitcher";
import PagesStage from "@/components/PagesStage";
import PushPopStage from "@/components/PushPopStage";
import SandStage from "@/components/SandStage";
import ScratchStage from "@/components/ScratchStage";
import SlimeStage from "@/components/SlimeStage";
import SqueezeStage from "@/components/SqueezeStage";
import type { StageProps } from "@/components/stage";
import WaterStage from "@/components/WaterStage";
import WoodSoupStage from "@/components/WoodSoupStage";
import ZipStage from "@/components/ZipStage";
import WrapStage from "@/components/WrapStage";
import { useGame, type TouchMode } from "@/hooks/useGame";
import { playLevelUp, playSecret, setPan } from "@/lib/audio";
import { asEffect, COMBO_WINDOW_MS, titleAt, xpToNext, type ObjectId } from "@/lib/game";

const STAGES: Record<ObjectId, ComponentType<StageProps>> = {
  bubble: BubbleStage,
  jelly: JellyStage,
  sand: SandStage,
  wrap: WrapStage,
  slime: SlimeStage,
  water: WaterStage,
  pushpop: PushPopStage,
  marble: MarbleStage,
  keys: KeysStage,
  squeeze: SqueezeStage,
  brush: BrushStage,
  cut: CutStage,
  crumple: CrumpleStage,
  scratch: ScratchStage,
  foam: FoamStage,
  woodsoup: WoodSoupStage,
  zip: ZipStage,
  pages: PagesStage,
  memfoam: MemFoamStage,
  crystal: CrystalStage,
};

const HINTS: Record<ObjectId, string> = {
  bubble: "タップして割る。たまに光る泡が出るかも",
  jelly: "長押しでつぶして、離すとぷるん",
  sand: "指でなぞると砂が流れる。出した量だけ経験値が入る",
  wrap: "なぞって、ぷちぷちを全部つぶす",
  slime: "つかんでひっぱる。離すとぷるんと戻る",
  water: "触れると波紋。なぞると連なる",
  pushpop: "押しこんでぽこっ。なぞると一気に押せる。もう一度で戻る",
  marble: "タップでビー玉を落とす",
  keys: "キーを打つ。PCなら実際のキーボードでも鳴る",
  squeeze: "長押しで握りこむ。ロウがパキパキ割れて、中身が出てくる",
  brush: "指でなでるとブラシの音。左右の位置で聞こえ方が変わる（イヤホン推奨）",
  cut: "なぞって削る。タップで切りこみ。素材も選べる",
  crumple: "なぞって、くしゃくしゃに握りつぶす。素材も選べる",
  scratch: "指で絵を描く。道具によってカリカリの音が変わる",
  foam: "指でなぞって泡を消す。時間がたつと、また生えてくる",
  woodsoup: "木のスプーンで、木のボールをかき混ぜる",
  zip: "ジッパーのつまみをひっぱる。テープはなぞってはがす",
  pages: "左右にスワイプ、または左右をタップでページをめくる",
  memfoam: "指で押しこむと、ゆっくり沈んで、ゆっくり戻る",
  crystal: "飴の殻をタップして割って、中の果物もつぶす。果物も選べる",
};

export default function Home() {
  const { save, ready, combo, notice, touch, discover } = useGame();
  const [object, setObject] = useState<ObjectId>("bubble");

  const handleTouch = useCallback(
    (mode: TouchMode, amount?: number) => {
      const r = touch(mode, amount);
      if (r.leveledUp) setTimeout(playLevelUp, 120);
      else if (r.secret) setTimeout(playSecret, 120);
      return r;
    },
    [touch],
  );

  const handleDiscover = useCallback(
    (id: string) => {
      const r = discover(id);
      if (r) setTimeout(r.leveledUp ? playLevelUp : playSecret, 150);
    },
    [discover],
  );

  const Stage = STAGES[object];

  // 指の左右の位置を、音の左右の定位にする（イヤホンだと触った方から聞こえる）
  const updatePan = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPan(((e.clientX - r.left) / Math.max(r.width, 1)) * 1.7 - 0.85);
  };

  return (
    <main className="mx-auto flex h-dvh max-w-md flex-col">
      {combo >= 15 && <div className={combo >= 30 ? "zone-glow strong" : "zone-glow"} aria-hidden />}

      {/* レベルアップなどのお知らせ。上に出して、下の切り替えボタンをさえぎらない。触っても素通りする */}
      {notice && (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-50 mx-auto max-w-md px-5">
          <div role="status" className="toast-in rounded-2xl bg-shade/95 px-4 py-3 text-foam shadow-lg">
            <p className="font-bold">{notice.title}</p>
            {notice.body && <p className="mt-1 text-sm text-film-cyan">{notice.body}</p>}
          </div>
        </div>
      )}

      <HUD
        level={save.level}
        title={titleAt(save.level)}
        xp={save.xp}
        need={xpToNext(save.level)}
        combo={combo}
        windowMs={COMBO_WINDOW_MS}
      />

      <div
        className="flex min-h-0 flex-1 flex-col"
        onPointerDownCapture={updatePan}
        onPointerMoveCapture={updatePan}
      >
        {ready ? (
          <Stage
            key={object}
            onTouch={handleTouch}
            onDiscover={handleDiscover}
            effect={asEffect(save.effect)}
          />
        ) : (
          <div className="flex-1" />
        )}
      </div>

      <p className="px-5 pb-2 text-center text-sm text-white/50">{HINTS[object]}</p>
      <ObjectSwitcher level={save.level} current={object} onSelect={setObject} />

      <footer className="relative flex items-center justify-between px-5 pb-5 pt-2 text-sm text-white/70">
        <p>{save.totalPops} 回さわった</p>
        <div className="flex gap-2">
          <Link href="/settings" className="rounded-full bg-shade px-4 py-2 text-foam">
            設定
          </Link>
          <Link href="/collection" className="rounded-full bg-shade px-4 py-2 text-foam">
            コレクション
          </Link>
        </div>
      </footer>
    </main>
  );
}
