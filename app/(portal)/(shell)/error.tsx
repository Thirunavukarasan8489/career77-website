"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { MessagePage } from "@/components/ui/message-page";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <MessagePage title="Something went wrong." action={<><Button size="lg" onClick={() => retry()}>Try again</Button><ButtonLink href="/dashboard" size="lg" variant="outline">Go to Home</ButtonLink></>}>It’s our side, not yours. Your saved work is safe.</MessagePage>;
}
