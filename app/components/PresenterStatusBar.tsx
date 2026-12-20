"use client";

import FloorButton from "./FloorButton";
import {
  POPUP_BLOCKED_NOTICE,
  projectorButtonLabel,
  projectorStatusLabel,
  type PresenterPhase,
} from "../hostUx";

export default function PresenterStatusBar({
  phase,
  projectorConnected,
  popupBlocked = false,
  onOpenProjector,
}: {
  phase: PresenterPhase;
  projectorConnected: boolean;
  popupBlocked?: boolean;
  onOpenProjector: () => void;
}) {
  return (
    <div
      className="w-full border-b-2 border-[#00d4ff]/40 bg-black/70 px-4 py-3 md:px-8"
      style={{ boxShadow: "0 0 16px rgba(0, 212, 255, 0.12)" }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-white">
            Phase: <span className="font-semibold">{phase}</span>
          </span>
          <span className="text-white/40">·</span>
          <span
            className={`inline-flex items-center gap-2 font-semibold ${
              projectorConnected ? "text-[#00d4ff]" : "text-yellow-200"
            }`}
          >
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                projectorConnected ? "bg-[#00d4ff]" : "bg-yellow-400"
              }`}
              aria-hidden="true"
            />
            {projectorStatusLabel(projectorConnected)}
          </span>
        </div>
        <FloorButton
          variant="rectangular"
          className="font-semibold text-sm"
          onClick={onOpenProjector}
        >
          {projectorButtonLabel(projectorConnected)}
        </FloorButton>
      </div>
      {popupBlocked && (
        <p className="mx-auto mt-2 max-w-7xl text-sm text-yellow-200">
          {POPUP_BLOCKED_NOTICE}
        </p>
      )}
    </div>
  );
}
