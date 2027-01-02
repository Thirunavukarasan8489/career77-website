import type { MetadataRoute } from "next";
import { candidatePath } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Career77",
    short_name: "Career77",
    description: "AI interview coach and resume guide",
    start_url: candidatePath("/dashboard"),
    display: "standalone",
    background_color: "#F5F9F8",
    theme_color: "#0F5257",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
