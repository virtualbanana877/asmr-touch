import type { MetadataRoute } from "next";

// ホーム画面に追加したときの、アプリとしての名前・色・アイコン
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ぷちぷちASMR",
    short_name: "ぷちぷち",
    description: "触って、鳴らして、育てる。20種類のASMRオブジェクトで遊ぶ小さなアプリ。",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#10243a",
    theme_color: "#10243a",
    lang: "ja",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
