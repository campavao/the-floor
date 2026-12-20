"use client";

import classNames from "classnames";
import type { FloorData } from "../data";
import {
  getHighlightedCategoriesForSelection,
  isHighlightedNeighbor,
  isSameFloorPiece,
} from "../floorBoard";

export default function PresenterMiniBoard({
  pieces,
  selectedFloorPiece,
  categoryName,
  disabled = false,
  onSelect,
}: {
  pieces: FloorData[];
  selectedFloorPiece: FloorData | undefined;
  categoryName: (category: FloorData["category"]) => string;
  disabled?: boolean;
  onSelect: (piece: FloorData) => void;
}) {
  const highlightedCategories = getHighlightedCategoriesForSelection(
    selectedFloorPiece,
    pieces
  );

  return (
    <div
      className="w-full bg-gray-900/50 p-4 rounded-lg border-2 border-[#00d4ff]"
      style={{ boxShadow: "0 0 20px rgba(0, 212, 255, 0.2)" }}
    >
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <h4
          className="text-xl font-bold glow-text"
          style={{ color: "#00d4ff" }}
        >
          Floor
        </h4>
        <p className="text-sm text-white/70">
          Click a player to select them, then click a highlighted neighbor to
          challenge. The audience screen stays in sync.
        </p>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {pieces.map((floorPiece, index) => {
          const isSelected = isSameFloorPiece(floorPiece, selectedFloorPiece);
          const isHighlighted =
            !disabled &&
            isHighlightedNeighbor(
              floorPiece,
              selectedFloorPiece,
              highlightedCategories
            );
          const canClick =
            !disabled && (!selectedFloorPiece || isHighlighted);

          return (
            <button
              key={`${floorPiece.category}-${index}`}
              type="button"
              disabled={!canClick}
              onClick={() => onSelect(floorPiece)}
              className={classNames(
                "flex min-h-16 flex-col items-center justify-center border px-1 py-2 text-center font-bold",
                {
                  "bg-blue-100 text-black": isSelected,
                  "bg-blue-400 text-black border-yellow-500 border-2":
                    isHighlighted,
                  "border-white text-white": !isSelected && !isHighlighted,
                  "opacity-60": floorPiece.hasPlayed && !isSelected && !isHighlighted,
                  "cursor-pointer": canClick,
                  "cursor-not-allowed": !canClick,
                }
              )}
            >
              <span className="text-xs sm:text-sm leading-tight">
                {floorPiece.person}
              </span>
              <span className="text-[10px] sm:text-xs font-semibold leading-tight">
                {categoryName(floorPiece.category)}
              </span>
              <span className="mt-1 text-[10px] uppercase tracking-wide opacity-80">
                {floorPiece.hasPlayed ? "Played" : "Ready"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
