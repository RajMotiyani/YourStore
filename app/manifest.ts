import type { MetadataRoute } from "next";

/** Lets shop owners "Add to Home screen" and get a DukaanBot app icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DukaanBot",
    short_name: "DukaanBot",
    description: "Your shop on WhatsApp, open 24 hours.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#24206b",
    theme_color: "#24206b",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
