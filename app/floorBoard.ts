import type { CategoryId, FloorData } from "./data";

/** The audience board is always four tiles wide. */
export const FLOOR_COLS = 4;

export type FloorRound = {
  category: CategoryId;
  challenger: FloorData;
  defender: FloorData;
};

export type FloorClickResult =
  | { type: "select"; piece: FloorData }
  | { type: "challenge"; round: FloorRound }
  | { type: "ignore" };

export function isSameFloorPiece(
  a: FloorData | undefined,
  b: FloorData | undefined
): boolean {
  return !!a && !!b && a.category === b.category && a.person === b.person;
}

export function getAdjacentIndices(
  selectedIndex: number,
  length: number,
  cols: number = FLOOR_COLS
): number[] {
  if (selectedIndex < 0 || selectedIndex >= length) return [];

  const adjacentIndices: number[] = [];

  if (selectedIndex >= cols) {
    adjacentIndices.push(selectedIndex - cols);
  }

  if (selectedIndex < length - cols) {
    adjacentIndices.push(selectedIndex + cols);
  }

  if (selectedIndex % cols !== 0) {
    adjacentIndices.push(selectedIndex - 1);
  }

  if (selectedIndex % cols !== cols - 1) {
    adjacentIndices.push(selectedIndex + 1);
  }

  return adjacentIndices;
}

/**
 * Categories of neighbouring tiles the selected player can challenge.
 * A player who already owns several tiles can challenge from any of them.
 */
export function getHighlightedFloorPieceCategories(
  selectedIndex: number,
  selectedPerson: string,
  floorPieces: FloorData[]
): string[] {
  if (selectedIndex === -1) return [];

  return getAdjacentIndices(selectedIndex, floorPieces.length)
    .filter((index) => floorPieces[index]?.person !== selectedPerson)
    .map((index) => floorPieces[index])
    .map((piece) => piece?.category);
}

export function getHighlightedCategoriesForSelection(
  selectedFloorPiece: FloorData | undefined,
  floorPieces: FloorData[]
): string[] {
  const selectedIndices =
    floorPieces
      .map((piece, index) =>
        isSameFloorPiece(piece, selectedFloorPiece) ? index : null
      )
      .filter((index) => index != null) ?? [];

  if (selectedIndices.length === 0) return [];

  return selectedIndices
    .flatMap((index) =>
      getHighlightedFloorPieceCategories(
        index,
        selectedFloorPiece?.person ?? "",
        floorPieces
      )
    )
    .filter((category) => category !== selectedFloorPiece?.category);
}

export function isHighlightedNeighbor(
  floorPiece: FloorData,
  selectedFloorPiece: FloorData | undefined,
  highlightedCategories: string[]
): boolean {
  return (
    !!selectedFloorPiece &&
    highlightedCategories.includes(floorPiece.category) &&
    !isSameFloorPiece(floorPiece, selectedFloorPiece)
  );
}

/**
 * Clicking a tile with nobody selected picks that player. After that, only a
 * highlighted neighbour starts a duel -- the same rule the projector uses.
 */
export function resolveFloorClick(
  clicked: FloorData,
  selectedFloorPiece: FloorData | undefined,
  floorPieces: FloorData[]
): FloorClickResult {
  if (selectedFloorPiece == null) {
    return { type: "select", piece: clicked };
  }

  const highlighted = getHighlightedCategoriesForSelection(
    selectedFloorPiece,
    floorPieces
  );

  if (!isHighlightedNeighbor(clicked, selectedFloorPiece, highlighted)) {
    return { type: "ignore" };
  }

  return {
    type: "challenge",
    round: {
      category: clicked.category,
      challenger: selectedFloorPiece,
      defender: clicked,
    },
  };
}
