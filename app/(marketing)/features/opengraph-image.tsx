import { ogImage, ogSize } from "@/lib/og";

export const alt = "Career77 features";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage("Everything a coach does.", "Seven tools that get smarter together");
}
