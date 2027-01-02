import { ogImage, ogSize } from "@/lib/share-image";

export const alt = "Career77 AI interview coach";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage("Practise the interview. Own the room.", "AI mock interviews, resume guidance and skill roadmaps");
}
