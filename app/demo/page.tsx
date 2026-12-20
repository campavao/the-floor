"use client";
import { useSearchParams } from "next/navigation";
import { CategoryId } from "../data";
import Round from "../projector/round";
import { Suspense, useEffect, useState } from "react";
import { PROJECTOR_MESSAGE_TYPE } from "../presenter/page";

export function Demo() {
  const searchParams = useSearchParams();
  const category = searchParams.get("category") as CategoryId | undefined;
  const [cancelled, setCancelled] = useState(false);

  useEffect(() => {
    const channel = new BroadcastChannel("the-floor-projector");
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === PROJECTOR_MESSAGE_TYPE.CANCEL_ROUND) {
        setCancelled(true);
        window.close();
      }
    };

    channel.addEventListener("message", onMessage);
    return () => {
      channel.removeEventListener("message", onMessage);
      channel.close();
    };
  }, []);

  if (!category) {
    return <div>No category provided</div>;
  }

  if (cancelled) {
    return null;
  }

  return (
    <Round
      category={category}
      challenger={{
        person: "Challenger",
        category,
        hasPlayed: true,
        isStillInTheGame: true,
      }}
      defender={{
        person: "Defender",
        category,
        hasPlayed: true,
        isStillInTheGame: true,
      }}
      onFinish={() => window.close()}
    />
  );
}

export default function DemoPage({ params }: { params: Promise<any> }) {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <Demo />
    </Suspense>
  );
}
