export type Settings = {
  volume: number; // 0〜1
  muted: boolean;
  stereo: boolean; // 指の位置で音を左右に振る
  reduce: boolean; // 演出をひかえめにする
};

export const DEFAULT_SETTINGS: Settings = { volume: 0.7, muted: false, stereo: true, reduce: false };

const KEY = "asmr-touch:settings";

let current: Settings = DEFAULT_SETTINGS;
let loaded = false;
const listeners = new Set<() => void>();

function read(): Settings {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<Settings>;
    return {
      volume:
        typeof p.volume === "number" && Number.isFinite(p.volume)
          ? Math.min(1, Math.max(0, p.volume))
          : DEFAULT_SETTINGS.volume,
      muted: typeof p.muted === "boolean" ? p.muted : DEFAULT_SETTINGS.muted,
      stereo: typeof p.stereo === "boolean" ? p.stereo : DEFAULT_SETTINGS.stereo,
      reduce: typeof p.reduce === "boolean" ? p.reduce : DEFAULT_SETTINGS.reduce,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** いまの設定。初めて呼ばれたときに、保存してあった設定を読みこむ */
export function getSettings(): Settings {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    current = read();
  }
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  current = { ...getSettings(), ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // 保存できなくても、この場では反映する
  }
  listeners.forEach((fn) => fn());
}

export function subscribeSettings(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
