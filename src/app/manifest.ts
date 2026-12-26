import type { MetadataRoute } from "next";

/** Lets phones and computers install the site as an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AllianceScope",
    short_name: "AllianceScope",
    description: "Rankings, results and stats for FIRST Robotics Competition and FIRST Tech Challenge teams, in one place.",
    id: "/",
    start_url: "/",
    // Keeps the browser's back and reload buttons, which a site full of links needs.
    display: "minimal-ui",
    background_color: "#0b0d12",
    theme_color: "#0b0d12",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
