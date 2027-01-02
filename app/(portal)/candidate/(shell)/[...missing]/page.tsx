import { notFound } from "next/navigation";

/** An unknown address in the portal shows the "not found" page with the portal's menu. */
export default function MissingPage() {
  notFound();
}
