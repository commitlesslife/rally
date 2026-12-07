import type { MetadataRoute } from "next";

/** Lets people "Add to Home Screen" so Rally opens like an app (no app store). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rally: group plans nobody sits out",
    short_name: "Rally",
    description: "Make a mixtape of plans with your friends. Everyone adds what they're into; Rally finds Hyderabad plans nobody has to sit out.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#15111e",
    theme_color: "#15111e",
    categories: ["lifestyle", "social", "travel"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
