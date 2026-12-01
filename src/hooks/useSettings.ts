"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_SETTINGS,
  getSettings,
  subscribeSettings,
  updateSettings,
  type Settings,
} from "@/lib/settings";

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  // 保存済みの設定はマウント後に読む（SSRとのhydration不一致を避ける）
  useEffect(() => {
    setSettings({ ...getSettings() });
    return subscribeSettings(() => setSettings({ ...getSettings() }));
  }, []);

  return { settings, update: updateSettings };
}
