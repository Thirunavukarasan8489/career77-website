import { ogImage, ogSize } from "@/lib/share-image";

export const alt = "Career77 pricing";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage("Pay for practice. Not promises.", "Start free. Every plan includes monthly AI credits");
}
