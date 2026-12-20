"use client";

import { useEffect, useState } from "react";
import {
  PRESENCE_CHANNEL,
  PRESENCE_MESSAGE_TYPE,
  PROJECTOR_HEARTBEAT_MS,
  PROJECTOR_PRESENCE_TIMEOUT_MS,
  isProjectorConnected,
} from "../hostUx";

/** Projector window: announce that the audience screen is open. */
export function useProjectorHeartbeat() {
  useEffect(() => {
    const channel = new BroadcastChannel(PRESENCE_CHANNEL);

    const beat = () => {
      channel.postMessage({
        type: PRESENCE_MESSAGE_TYPE.HEARTBEAT,
        t: Date.now(),
      });
    };

    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === PRESENCE_MESSAGE_TYPE.PING) {
        beat();
      }
    };

    const bye = () => {
      channel.postMessage({ type: PRESENCE_MESSAGE_TYPE.BYE });
    };

    beat();
    const interval = window.setInterval(beat, PROJECTOR_HEARTBEAT_MS);
    channel.addEventListener("message", onMessage);
    window.addEventListener("pagehide", bye);

    return () => {
      bye();
      window.clearInterval(interval);
      channel.removeEventListener("message", onMessage);
      channel.close();
      window.removeEventListener("pagehide", bye);
    };
  }, []);
}

/** Presenter window: watch the audience-screen heartbeat. */
export function useProjectorPresence() {
  const [lastSeenAt, setLastSeenAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const channel = new BroadcastChannel(PRESENCE_CHANNEL);

    const onMessage = (event: MessageEvent) => {
      const type = event.data?.type;
      if (type === PRESENCE_MESSAGE_TYPE.HEARTBEAT) {
        setLastSeenAt(Date.now());
      }
      if (type === PRESENCE_MESSAGE_TYPE.BYE) {
        setLastSeenAt(null);
      }
    };

    channel.addEventListener("message", onMessage);
    channel.postMessage({ type: PRESENCE_MESSAGE_TYPE.PING });

    const tick = window.setInterval(() => {
      setNow(Date.now());
    }, 500);

    return () => {
      window.clearInterval(tick);
      channel.removeEventListener("message", onMessage);
      channel.close();
    };
  }, []);

  return isProjectorConnected(lastSeenAt, now, PROJECTOR_PRESENCE_TIMEOUT_MS);
}
