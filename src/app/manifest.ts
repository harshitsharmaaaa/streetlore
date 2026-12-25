import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StreetLore — Every street has a story",
    short_name: "StreetLore",
    description:
      "A multilingual, evidence-backed memory layer for cities. Record oral histories, connect them to places, and ask what a street was like decades ago.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f3ea",
    theme_color: "#4f46e5",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
