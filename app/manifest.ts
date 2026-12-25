import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Boomerang",
    short_name: "Boomerang",
    description: "Say any habit. When you drift, it brings you back.",
    id: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#8fd0f5",
    theme_color: "#8fd0f5",
    icons: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
  };
}
