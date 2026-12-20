import { describe, expect, it } from "vitest";

import type { FloorData } from "../app/data";
import {
  getAdjacentIndices,
  getHighlightedCategoriesForSelection,
  resolveFloorClick,
} from "../app/floorBoard";

const piece = (
  person: string,
  category: string,
  hasPlayed = false
): FloorData => ({
  person,
  category,
  hasPlayed,
  isStillInTheGame: true,
});

/** 4-wide board:
 *  A B C D
 *  E F G H
 *  I J K L
 */
const board: FloorData[] = [
  piece("A", "Apps"),
  piece("B", "Books"),
  piece("C", "Dogs"),
  piece("D", "Math"),
  piece("E", "Movies"),
  piece("F", "States"),
  piece("G", "Sports"),
  piece("H", "Horses"),
  piece("I", "Fridge"),
  piece("J", "Garage"),
  piece("K", "Laundry"),
  piece("L", "Holidays"),
];

describe("floor board neighbors", () => {
  it("does not wrap around the left or right edge", () => {
    expect(getAdjacentIndices(0, board.length)).toEqual([4, 1]);
    expect(getAdjacentIndices(3, board.length)).toEqual([7, 2]);
    expect(getAdjacentIndices(4, board.length)).toEqual([0, 8, 5]);
  });

  it("highlights only opposing neighbors of the selected tile", () => {
    expect(getHighlightedCategoriesForSelection(board[5], board).sort()).toEqual(
      ["Books", "Garage", "Movies", "Sports"].sort()
    );
  });

  it("lets a player challenge from every tile they already own", () => {
    const owned: FloorData[] = [
      piece("A", "Apps"),
      piece("A", "Books"),
      piece("C", "Dogs"),
      piece("D", "Math"),
    ];

    expect(
      getHighlightedCategoriesForSelection(owned[1], owned).sort()
    ).toEqual(["Dogs"].sort());
  });
});

describe("floor clicks", () => {
  it("selects a player when nobody is selected", () => {
    expect(resolveFloorClick(board[5], undefined, board)).toEqual({
      type: "select",
      piece: board[5],
    });
  });

  it("starts a duel when a highlighted neighbor is clicked", () => {
    expect(resolveFloorClick(board[1], board[5], board)).toEqual({
      type: "challenge",
      round: {
        category: "Books",
        challenger: board[5],
        defender: board[1],
      },
    });
  });

  it("ignores clicks on the selected tile or a non-neighbor", () => {
    expect(resolveFloorClick(board[5], board[5], board)).toEqual({
      type: "ignore",
    });
    expect(resolveFloorClick(board[0], board[5], board)).toEqual({
      type: "ignore",
    });
  });
});
