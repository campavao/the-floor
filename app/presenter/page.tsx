"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CategoryId, FloorData, GameDetails } from "../data";
import {
  categoryDisplayName,
  listSelectableCategories,
  resolveCategory,
  type ResolvedExample,
} from "../categories/registry";
import { useCommunityCategories } from "../categories/useCommunityCategories";
import { REVEAL_STATE, RoundDisplay } from "../projector/round";
import FloorButton from "../components/FloorButton";
import FloorPageLayout from "../components/FloorPageLayout";
import PresenterMiniBoard from "../components/PresenterMiniBoard";
import PresenterStatusBar from "../components/PresenterStatusBar";
import { useLocalStorage } from "usehooks-ts";
import Link from "next/link";
import { resolveFloorClick, type FloorRound } from "../floorBoard";
import {
  decideProjectorOpenAction,
  getPresenterPhase,
  isStoredObject,
  pendingDuelBannerText,
  postDuelBannerText,
  shouldAcceptRoundExample,
  shouldClearPostDuelWinner,
  shouldResetEndGameConfirm,
} from "../hostUx";
import { useProjectorPresence } from "../hooks/useProjectorPresence";

export enum PROJECTOR_MESSAGE_TYPE {
  RANDOMIZER = "RANDOMIZER",
  GO_BACK_TO_FLOOR = "GO_BACK_TO_FLOOR",
  RESTART = "RESTART",
  START_ROUND = "START_ROUND",
  FINISH_ROUND = "FINISH_ROUND",
  PASS_ROUND = "PASS_ROUND",
  REVEAL_ROUND = "REVEAL_ROUND",
  CANCEL_ROUND = "CANCEL_ROUND",
  REQUEST_ROUND_STATE = "REQUEST_ROUND_STATE",
}

export enum PRESENTER_MESSAGE_TYPE {
  SET_CURRENT_ROUND_EXAMPLE = "SET_CURRENT_ROUND_EXAMPLE",
  END_ROUND = "END_ROUND",
}

export default function PresenterPage({
  params,
  searchParams,
}: {
  params: Promise<any>;
  searchParams: Promise<any>;
}) {
  const [projectorWindow, setProjectorWindow] = useState<Window | null>(null);
  const [roundDetails, setRoundDetails] = useState<{
    category: CategoryId;
    challenger: FloorData;
    defender: FloorData;
    exampleIndex: number;
    roundState: REVEAL_STATE;
    example: ResolvedExample;
  }>();
  const [gameDetails, setGameDetails] = useState<GameDetails | undefined>(
    undefined
  );
  const [mounted, setMounted] = useState(false);
  const [liveGameDetails, setLiveGameDetails] = useLocalStorage<
    GameDetails | undefined
  >("the-floor-data", undefined, { initializeWithValue: false });
  const [selectedFloorPiece, setSelectedFloorPiece, removeSelectedFloorPiece] =
    useLocalStorage<FloorData | undefined>(
      "the-floor-selected-floor-piece",
      undefined,
      { initializeWithValue: false }
    );
  const [projectorRound, setProjectorRound, removeProjectorRound] =
    useLocalStorage<FloorRound | undefined>("the-floor-round", undefined, {
      initializeWithValue: false,
    });
  const [hasResumedLiveGame, setHasResumedLiveGame] = useState(false);
  const [postDuelWinner, setPostDuelWinner] = useState<string | null>(null);
  const [confirmEndGame, setConfirmEndGame] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const awaitingWinnerSelectRef = useRef(false);
  const projectorConnected = useProjectorPresence();

  // Game setup state
  const [searchQuery, setSearchQuery] = useState("");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerCategory, setNewPlayerCategory] = useState<
    CategoryId | undefined
  >(undefined);
  const [editPlayerName, setEditPlayerName] = useState("");
  const [editPlayerCategory, setEditPlayerCategory] = useState<
    CategoryId | undefined
  >(undefined);

  const [demoDetails, setDemoDetails] = useState<{
    category: CategoryId;
  }>();

  const [debugExamples, setDebugExamples] = useState<ResolvedExample[]>();

  const inPlay = useMemo(
    () => [
      ...(liveGameDetails?.data?.map((piece) => piece.category) ?? []),
      roundDetails?.category,
    ],
    [liveGameDetails, roundDetails?.category]
  );
  const { categories: communityCategories } = useCommunityCategories(inPlay);

  const desktopPlayWarning = (
    <div
      className="w-full bg-yellow-500/10 border-2 border-yellow-400/80 rounded-lg p-4 text-yellow-100 lg:hidden"
      style={{ boxShadow: "0 0 20px rgba(234, 179, 8, 0.15)" }}
    >
      <p className="font-bold">Desktop required to play.</p>
      <p className="text-sm text-yellow-100/90 mt-1">
        The presenter opens a separate projector window and uses multiple
        windows/pop-ups, so gameplay isn’t supported on mobile.
      </p>
    </div>
  );

  const examples = useMemo(() => {
    if (roundDetails?.category == null) {
      return [];
    }

    if (debugExamples) {
      return debugExamples;
    }

    return resolveCategory(roundDetails.category, communityCategories)?.examples ?? [];
  }, [roundDetails?.category, debugExamples, communityCategories]);

  const channel = new BroadcastChannel("the-floor-projector");

  const readWindowHref = (target: Window | null) => {
    if (!target || target.closed) return null;
    try {
      return target.location.href;
    } catch {
      return null;
    }
  };

  const openProjector = () => {
    const savedHandleOpen = !!projectorWindow && !projectorWindow.closed;
    if (savedHandleOpen && projectorWindow) {
      projectorWindow.focus();
      setPopupBlocked(false);
      return;
    }

    // Empty URL looks up the named window without navigating it. A later
    // window.open("/projector", "projector") would reload an in-progress duel.
    const probed = window.open("", "projector");
    const action = decideProjectorOpenAction({
      popupBlocked: !probed,
      savedHandleOpen: false,
      probeHref: readWindowHref(probed),
    });

    if (action === "blocked" || !probed) {
      setPopupBlocked(true);
      return;
    }

    if (action === "focus") {
      probed.focus();
      setProjectorWindow(probed);
      setPopupBlocked(false);
      return;
    }

    // The empty-URL probe creates a blank tab when no projector exists.
    // Close it so the real open can use popup window features.
    if (!probed.closed) {
      probed.close();
    }

    const newWindow = window.open("/projector", "projector", "fullscreen=yes");
    if (!newWindow) {
      setPopupBlocked(true);
      return;
    }

    newWindow.focus();
    setProjectorWindow(newWindow);
    setPopupBlocked(false);
  };

  const triggerStartDemoRound = () => {
    const newWindow = window.open(
      `/demo?category=${encodeURIComponent(demoDetails?.category ?? "")}`,
      "debug",
      "fullscreen=yes"
    );

    setDemoDetails(undefined);

    if (!newWindow) {
      setPopupBlocked(true);
      return;
    }

    if (projectorWindow && projectorWindow !== newWindow) {
      projectorWindow.close();
    }

    setProjectorWindow(newWindow);
    setPopupBlocked(false);
  };

  const triggerRandomizer = () => {
    channel.postMessage({ type: PROJECTOR_MESSAGE_TYPE.RANDOMIZER });
  };

  const triggerGoBackToFloor = () => {
    channel.postMessage({ type: PROJECTOR_MESSAGE_TYPE.GO_BACK_TO_FLOOR });
    removeSelectedFloorPiece();
    setPostDuelWinner(null);
  };

  const triggerCancelRound = () => {
    channel.postMessage({ type: PROJECTOR_MESSAGE_TYPE.CANCEL_ROUND });
    removeProjectorRound();
    setRoundDetails(undefined);
  };

  const handleMiniBoardSelect = (piece: FloorData) => {
    if (!liveGameDetails) return;

    const result = resolveFloorClick(
      piece,
      selectedFloorPiece,
      liveGameDetails.data
    );

    if (result.type === "select") {
      setSelectedFloorPiece(result.piece);
      setPostDuelWinner(null);
      return;
    }

    if (result.type === "challenge") {
      setProjectorRound(result.round);
      setPostDuelWinner(null);
    }
  };

  const handleEndGame = () => {
    triggerRestart();
    setLiveGameDetails(undefined);
    removeSelectedFloorPiece();
    removeProjectorRound();
    setHasResumedLiveGame(false);
    setPostDuelWinner(null);
    awaitingWinnerSelectRef.current = false;
    setConfirmEndGame(false);
    setRoundDetails(undefined);
  };

  const triggerStartRound = () => {
    channel.postMessage({ type: PROJECTOR_MESSAGE_TYPE.START_ROUND });
  };

  const triggerFinishRound = (forceWin?: "challenger" | "defender") => {
    channel.postMessage({
      type: PROJECTOR_MESSAGE_TYPE.FINISH_ROUND,
      forceWin,
    });

    setRoundDetails(undefined);
    if (forceWin === "challenger") {
      awaitingWinnerSelectRef.current = true;
      setPostDuelWinner(roundDetails?.challenger.person ?? null);
    } else if (forceWin === "defender") {
      awaitingWinnerSelectRef.current = true;
      setPostDuelWinner(roundDetails?.defender.person ?? null);
    }
  };

  const triggerPassRound = () => {
    channel.postMessage({ type: PROJECTOR_MESSAGE_TYPE.PASS_ROUND });
  };

  const triggerRevealRound = () => {
    channel.postMessage({ type: PROJECTOR_MESSAGE_TYPE.REVEAL_ROUND });
  };

  const triggerRestart = () => {
    channel.postMessage({ type: PROJECTOR_MESSAGE_TYPE.RESTART });
  };

  const presenterPhase = getPresenterPhase({
    roundActive: !!roundDetails || !!projectorRound,
    liveGameActive: !!liveGameDetails,
  });

  const presenterStatusBar = (
    <PresenterStatusBar
      phase={presenterPhase}
      projectorConnected={projectorConnected}
      popupBlocked={popupBlocked}
      onOpenProjector={openProjector}
    />
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const channel = new BroadcastChannel("the-floor-presenter");
    channel.addEventListener("message", (event) => {
      switch (event.data.type) {
        case PRESENTER_MESSAGE_TYPE.SET_CURRENT_ROUND_EXAMPLE: {
          const hasLiveGame = isStoredObject(
            window.localStorage.getItem("the-floor-data")
          );
          const hasStoredRound = isStoredObject(
            window.localStorage.getItem("the-floor-round")
          );
          if (!shouldAcceptRoundExample({ hasLiveGame, hasStoredRound })) {
            break;
          }
          if (hasLiveGame) {
            setHasResumedLiveGame(true);
          }
          setRoundDetails({
            category: event.data.category,
            challenger: event.data.challenger,
            defender: event.data.defender,
            exampleIndex: event.data.selectedExampleIndex,
            roundState: event.data.state,
            example: event.data.example,
          });
          break;
        }
        case PRESENTER_MESSAGE_TYPE.END_ROUND:
          setRoundDetails(undefined);
          if (typeof event.data.winner === "string") {
            awaitingWinnerSelectRef.current = true;
            setPostDuelWinner(event.data.winner);
          }
          break;
        default:
          console.warn("Unknown message type", event.data.type);
          break;
      }
    });

    return () => {
      channel.close();
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const projectorChannel = new BroadcastChannel("the-floor-projector");
    projectorChannel.postMessage({
      type: PROJECTOR_MESSAGE_TYPE.REQUEST_ROUND_STATE,
    });
    projectorChannel.close();
  }, [mounted, projectorConnected]);

  useEffect(() => {
    if (
      awaitingWinnerSelectRef.current &&
      selectedFloorPiece?.person === postDuelWinner
    ) {
      awaitingWinnerSelectRef.current = false;
    }

    if (
      shouldClearPostDuelWinner({
        postDuelWinner,
        selectedPerson: selectedFloorPiece?.person ?? null,
        hasProjectorRound: !!projectorRound,
        awaitingWinnerSelect: awaitingWinnerSelectRef.current,
      })
    ) {
      awaitingWinnerSelectRef.current = false;
      setPostDuelWinner(null);
    }
  }, [postDuelWinner, selectedFloorPiece, projectorRound]);

  useEffect(() => {
    if (
      shouldResetEndGameConfirm({
        hasProjectorRound: !!projectorRound,
        hasRoundDetails: !!roundDetails,
      })
    ) {
      setConfirmEndGame(false);
    }
  }, [projectorRound, roundDetails]);

  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      // Only handle keyboard shortcuts when in round mode
      if (!roundDetails) return;

      // Check if we're in a state where buttons are visible
      if (
        roundDetails.roundState === REVEAL_STATE.FINISHED ||
        roundDetails.roundState === REVEAL_STATE.NOT_STARTED
      ) {
        return;
      }

      // Handle "1" key for Pass
      if (event.key === "1") {
        const isDisabled =
          roundDetails.roundState === REVEAL_STATE.PASSED ||
          roundDetails.roundState === REVEAL_STATE.REVEALED;
        if (!isDisabled) {
          triggerPassRound();
        }
      }

      // Handle "2" key for Correct
      if (event.key === "2") {
        const isDisabled =
          roundDetails.roundState === REVEAL_STATE.REVEALED ||
          roundDetails.roundState === REVEAL_STATE.PASSED;
        if (!isDisabled) {
          triggerRevealRound();
        }
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => {
      window.removeEventListener("keydown", handleKeyPress);
    };
  }, [roundDetails]);

  if (!mounted) {
    return (
      <FloorPageLayout>
        {presenterStatusBar}
        <div className="p-8 md:p-20" />
      </FloorPageLayout>
    );
  }

  // GAME SETUP
  if (gameDetails) {
    // Get used categories to prevent duplicates
    const usedCategories = new Set(gameDetails.data.map((p) => p.category));

    // Filter players based on search query. Match on the display name so
    // searching for a community category finds it by what's on screen rather
    // than by its opaque id.
    const filteredPlayers = gameDetails.data.filter((player) => {
      const query = searchQuery.toLowerCase();
      return (
        player.person.toLowerCase().includes(query) ||
        categoryDisplayName(player.category, communityCategories)
          .toLowerCase()
          .includes(query)
      );
    });

    // Get available categories (not used by other players)
    const getAvailableCategories = (currentCategory?: CategoryId) =>
      listSelectableCategories(communityCategories).filter(
        ({ id }) => !usedCategories.has(id) || id === currentCategory
      );

    const handleAddPlayer = () => {
      if (!newPlayerName.trim() || newPlayerCategory === undefined) return;

      // Check if category is already used
      if (usedCategories.has(newPlayerCategory)) {
        alert("This category is already assigned to another player!");
        return;
      }

      const newPlayer: FloorData = {
        person: newPlayerName.trim(),
        category: newPlayerCategory,
        hasPlayed: false,
        isStillInTheGame: true,
      };

      setGameDetails({
        data: [...gameDetails.data, newPlayer],
      });

      setNewPlayerName("");
      setNewPlayerCategory(undefined);
    };

    const handleUpdatePlayer = (index: number) => {
      if (!editPlayerName.trim() || editPlayerCategory === undefined) return;

      // Check if category is already used by another player
      const currentPlayer = gameDetails.data[index];
      if (
        editPlayerCategory !== currentPlayer.category &&
        usedCategories.has(editPlayerCategory)
      ) {
        alert("This category is already assigned to another player!");
        return;
      }

      const updatedData = [...gameDetails.data];
      updatedData[index] = {
        ...updatedData[index],
        person: editPlayerName.trim(),
        category: editPlayerCategory,
      };

      setGameDetails({ data: updatedData });
      setEditingIndex(null);
    };

    const handleDeletePlayer = (index: number) => {
      const updatedData = gameDetails.data.filter((_, i) => i !== index);
      setGameDetails({ data: updatedData });
      if (editingIndex === index) {
        setEditingIndex(null);
      }
    };

    const handleStartEdit = (index: number) => {
      const player = gameDetails.data[index];
      setEditPlayerName(player.person);
      setEditPlayerCategory(player.category);
      setEditingIndex(index);
    };

    const handleCancelEdit = () => {
      setEditingIndex(null);
      setEditPlayerName("");
      setEditPlayerCategory(undefined);
    };

    return (
      <FloorPageLayout>
        {presenterStatusBar}
        <div className="p-8 md:p-20 flex flex-col gap-6 w-full max-w-7xl mx-auto">
          <h3
            className="text-4xl font-bold mb-4 glow-text"
            style={{ color: "#00d4ff" }}
          >
            Game Setup
          </h3>

          {desktopPlayWarning}

          {/* Search Bar */}
          <div className="mb-4">
            <input
              type="text"
              placeholder="Search players or categories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-900 text-white p-3 rounded-md border-2 border-[#00d4ff] focus:outline-none focus:ring-2 focus:ring-[#00d4ff] focus:ring-offset-2 focus:ring-offset-black"
              style={{ boxShadow: "0 0 10px rgba(0, 212, 255, 0.3)" }}
            />
          </div>

          {/* Add New Player Form */}
          <div className="bg-gray-900/50 p-6 rounded-lg border-2 border-[#00d4ff] mb-6">
            <h4
              className="text-2xl font-bold mb-4 glow-text"
              style={{ color: "#00d4ff" }}
            >
              Add New Player
            </h4>
            <div className="flex flex-col md:flex-row gap-4">
              <input
                type="text"
                placeholder="Player name"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                className="flex-1 bg-gray-800 text-white p-3 rounded-md border-2 border-[#00d4ff] focus:outline-none focus:ring-2 focus:ring-[#00d4ff]"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddPlayer();
                }}
              />
              <select
                value={newPlayerCategory || ""}
                onChange={(e) =>
                  setNewPlayerCategory(e.target.value || undefined)
                }
                className="flex-1 bg-gray-800 text-white p-3 rounded-md border-2 border-[#00d4ff] focus:outline-none focus:ring-2 focus:ring-[#00d4ff]"
              >
                <option value="">Select category...</option>
                {getAvailableCategories().map(({ id, name, source }) => (
                  <option key={id} value={id}>
                    {source === "community" ? `${name} (community)` : name}
                  </option>
                ))}
              </select>
              <FloorButton
                variant="rectangular"
                className="font-semibold"
                onClick={handleAddPlayer}
                disabled={
                  !newPlayerName.trim() || newPlayerCategory === undefined
                }
              >
                Add Player
              </FloorButton>
            </div>
          </div>

          {/* Players List */}
          <div className="flex flex-col gap-4 mb-6">
            <h4
              className="text-2xl font-bold glow-text"
              style={{ color: "#00d4ff" }}
            >
              Players ({gameDetails.data.length})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[60vh] overflow-y-auto">
              {filteredPlayers.length === 0 ? (
                <div className="col-span-full text-center text-white/60 py-8">
                  {searchQuery
                    ? "No players found matching your search"
                    : "No players added yet"}
                </div>
              ) : (
                filteredPlayers.map((player, index) => {
                  const actualIndex = gameDetails.data.indexOf(player);
                  const isEditing = editingIndex === actualIndex;

                  return (
                    <div
                      key={actualIndex}
                      className="bg-gray-900/50 p-4 rounded-lg border-2 border-[#00d4ff] flex flex-col gap-3"
                    >
                      {isEditing ? (
                        <>
                          <input
                            type="text"
                            value={editPlayerName}
                            onChange={(e) => setEditPlayerName(e.target.value)}
                            className="bg-gray-800 text-white p-2 rounded-md border border-[#00d4ff] focus:outline-none focus:ring-2 focus:ring-[#00d4ff]"
                            onKeyDown={(e) => {
                              if (e.key === "Enter")
                                handleUpdatePlayer(actualIndex);
                              if (e.key === "Escape") handleCancelEdit();
                            }}
                          />
                          <select
                            value={editPlayerCategory || ""}
                            onChange={(e) =>
                              setEditPlayerCategory(e.target.value || undefined)
                            }
                            className="bg-gray-800 text-white p-2 rounded-md border border-[#00d4ff] focus:outline-none focus:ring-2 focus:ring-[#00d4ff]"
                          >
                            {getAvailableCategories(player.category).map(
                              ({ id, name, source }) => (
                                <option key={id} value={id}>
                                  {source === "community"
                                    ? `${name} (community)`
                                    : name}
                                </option>
                              )
                            )}
                          </select>
                          <div className="flex gap-2">
                            <FloorButton
                              variant="rectangular"
                              className="flex-1 text-sm font-semibold"
                              onClick={() => handleUpdatePlayer(actualIndex)}
                            >
                              Save
                            </FloorButton>
                            <FloorButton
                              variant="rectangular"
                              className="flex-1 text-sm font-semibold"
                              onClick={handleCancelEdit}
                            >
                              Cancel
                            </FloorButton>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex flex-col gap-1">
                            <p className="text-xl font-bold text-white">
                              {player.person}
                            </p>
                            <p
                              className="text-sm font-semibold"
                              style={{ color: "#00d4ff" }}
                            >
                              {categoryDisplayName(
                                player.category,
                                communityCategories
                              )}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <FloorButton
                              variant="rectangular"
                              className="flex-1 text-sm font-semibold"
                              onClick={() => handleStartEdit(actualIndex)}
                            >
                              Edit
                            </FloorButton>
                            <FloorButton
                              variant="rectangular"
                              className="flex-1 text-sm font-semibold"
                              onClick={() => handleDeletePlayer(actualIndex)}
                            >
                              Delete
                            </FloorButton>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-end pt-4 border-t-2 border-[#00d4ff]/30">
            <FloorButton
              variant="rectangular"
              className="font-bold text-lg w-full sm:w-auto"
              onClick={() => setGameDetails(undefined)}
            >
              Cancel
            </FloorButton>
            <FloorButton
              variant="rectangular"
              className="font-bold text-lg w-full sm:w-auto"
              onClick={() => {
                if (gameDetails.data.length === 0) {
                  alert("Please add at least one player to start the game!");
                  return;
                }
                setLiveGameDetails(gameDetails);
                setGameDetails(undefined);
                setHasResumedLiveGame(true);
                openProjector();
              }}
              disabled={gameDetails.data.length === 0}
            >
              Start Game
            </FloorButton>
          </div>
        </div>
      </FloorPageLayout>
    );
  }

  // DEMO SETUP
  if (demoDetails) {
    return (
      <FloorPageLayout>
        {presenterStatusBar}
        <div className="p-8 md:p-20 flex flex-col gap-6">
          <h3
            className="text-4xl font-bold mb-6 glow-text"
            style={{ color: "#00d4ff" }}
          >
            Demo Details
          </h3>
          {desktopPlayWarning}
          <label className="text-xl font-bold flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center mb-4">
            <span className="glow-text" style={{ color: "#00d4ff" }}>
              Category:
            </span>
            <select
              onChange={(e) => setDemoDetails({ category: e.target.value })}
              value={demoDetails?.category}
              className="w-full sm:w-auto bg-gray-900 text-white p-3 rounded-md border-2 border-[#00d4ff] focus:outline-none focus:ring-2 focus:ring-[#00d4ff] focus:ring-offset-2 focus:ring-offset-black"
              style={{ boxShadow: "0 0 10px rgba(0, 212, 255, 0.3)" }}
            >
              {listSelectableCategories(communityCategories).map(
                ({ id, name, source }) => (
                  <option key={id} value={id}>
                    {source === "community" ? `${name} (community)` : name}
                  </option>
                )
              )}
            </select>
          </label>
          <div className="flex flex-col sm:flex-row justify-between gap-4 mt-6">
            <FloorButton
              variant="rectangular"
              className="font-bold text-lg w-full sm:w-auto"
              onClick={() => setDemoDetails(undefined)}
            >
              Cancel
            </FloorButton>
            <FloorButton
              variant="rectangular"
              className="font-bold text-lg w-full sm:w-auto"
              onClick={triggerStartDemoRound}
            >
              Start
            </FloorButton>
          </div>
        </div>
      </FloorPageLayout>
    );
  }

  // ROUND MODE
  if (roundDetails) {
    return (
      <FloorPageLayout>
        {presenterStatusBar}
        <div className="p-8 md:p-20 flex flex-col gap-6">
          <h3
            className="text-4xl font-bold mb-6 glow-text"
            style={{ color: "#00d4ff" }}
          >
            Round Details
          </h3>
          {desktopPlayWarning}
          <div className="flex flex-col sm:flex-row gap-4">
            <FloorButton
              variant="rectangular"
              className="cursor-pointer font-bold text-lg"
              onClick={() => triggerCancelRound()}
            >
              Cancel Duel / Back to Floor
            </FloorButton>
          </div>
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            {roundDetails.roundState === REVEAL_STATE.NOT_STARTED && (
              <FloorButton
                variant="rectangular"
                className="cursor-pointer font-bold text-lg"
                onClick={() => triggerStartRound()}
              >
                Start Round
              </FloorButton>
            )}
            {roundDetails.roundState === REVEAL_STATE.FINISHED && (
              <FloorButton
                variant="rectangular"
                className="cursor-pointer font-bold text-lg"
                onClick={() => triggerFinishRound()}
              >
                Finish Round
              </FloorButton>
            )}
            {roundDetails.roundState !== REVEAL_STATE.FINISHED &&
              roundDetails.roundState !== REVEAL_STATE.NOT_STARTED && (
                <div className="flex flex-col gap-4">
                  <p className="text-xl text-white font-semibold">
                    Use the keyboard to pass or correct the round:
                  </p>
                  <div className="flex flex-col sm:flex-row gap-4">
                    <FloorButton
                      variant="rectangular"
                      className="cursor-pointer font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      onClick={() => triggerPassRound()}
                      disabled={
                        roundDetails.roundState === REVEAL_STATE.PASSED ||
                        roundDetails.roundState === REVEAL_STATE.REVEALED
                      }
                    >
                      Pass{" "}
                      <code className="ml-2 px-2 py-1 bg-black/30 rounded">
                        [1]
                      </code>
                    </FloorButton>
                    <FloorButton
                      variant="rectangular"
                      className="cursor-pointer font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      onClick={() => triggerRevealRound()}
                      disabled={
                        roundDetails.roundState === REVEAL_STATE.REVEALED ||
                        roundDetails.roundState === REVEAL_STATE.PASSED
                      }
                    >
                      Correct{" "}
                      <code className="ml-2 px-2 py-1 bg-black/30 rounded">
                        [2]
                      </code>
                    </FloorButton>
                  </div>
                </div>
              )}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div
              className="flex flex-col gap-4 bg-gray-900/50 p-6 rounded-lg border-2 border-[#00d4ff]"
              style={{ boxShadow: "0 0 20px rgba(0, 212, 255, 0.2)" }}
            >
              <p className="text-xl text-white">
                Current Answer:{" "}
                <span
                  className="font-bold glow-text"
                  style={{ color: "#00d4ff" }}
                >
                  {roundDetails.example?.name}
                </span>
              </p>
              <p className="text-lg text-white">
                Example #:{" "}
                <span className="font-bold" style={{ color: "#00d4ff" }}>
                  {roundDetails.exampleIndex}
                </span>
              </p>
              <p className="text-lg text-white">
                Total # of Examples:{" "}
                <span className="font-bold" style={{ color: "#00d4ff" }}>
                  {examples?.length}
                </span>
              </p>

              <p className="text-lg text-white">
                Alternatives:{" "}
                <span className="font-semibold" style={{ color: "#ff6b35" }}>
                  {roundDetails.example?.alternatives.join(", ")}
                </span>
              </p>

              <div className="flex flex-row gap-3 mt-4">
                <FloorButton
                  variant="rectangular"
                  className="cursor-pointer font-semibold text-sm flex-1"
                  onClick={() => triggerFinishRound("challenger")}
                >
                  Force Win ({roundDetails.challenger.person})
                </FloorButton>

                <FloorButton
                  variant="rectangular"
                  className="cursor-pointer font-semibold text-sm flex-1"
                  onClick={() => triggerFinishRound("defender")}
                >
                  Force Win ({roundDetails.defender.person})
                </FloorButton>
              </div>
            </div>

            {roundDetails.category && (
              <div
                className="text-lg text-white min-h-[240px] max-h-[45vh] bg-gray-900/50 p-6 rounded-lg border-2 border-[#00d4ff]"
                style={{ boxShadow: "0 0 20px rgba(0, 212, 255, 0.2)" }}
              >
                <RoundDisplay
                  examples={examples}
                  selectedExampleIndex={roundDetails.exampleIndex}
                />
              </div>
            )}
          </div>
        </div>
      </FloorPageLayout>
    );
  }

  if (liveGameDetails && !hasResumedLiveGame) {
    const players = liveGameDetails.data;
    return (
      <FloorPageLayout>
        {presenterStatusBar}
        <div className="p-8 md:p-20 flex flex-col gap-6 max-w-3xl mx-auto">
          <h3
            className="text-4xl font-bold mb-2 glow-text"
            style={{ color: "#00d4ff" }}
          >
            Resume Game in Progress?
          </h3>
          <p className="text-white/80">
            We found a saved game with {players.length}{" "}
            {players.length === 1 ? "player" : "players"}
            {players.length > 0 ? ":" : "."}
          </p>
          {players.length > 0 && (
            <ul className="text-white/90 list-disc list-inside">
              {players.map((p, i) => (
                <li key={i}>
                  <span className="font-semibold">{p.person}</span> —{" "}
                  {categoryDisplayName(p.category, communityCategories)}
                </li>
              ))}
            </ul>
          )}
          {desktopPlayWarning}
          <div className="flex flex-col sm:flex-row gap-4 justify-center mt-4">
            <FloorButton
              variant="rectangular"
              className="font-semibold"
              onClick={() => {
                setHasResumedLiveGame(true);
                openProjector();
              }}
            >
              Resume Game
            </FloorButton>
            <FloorButton
              variant="rectangular"
              className="font-semibold"
              onClick={() => {
                triggerRestart();
                setLiveGameDetails(undefined);
                removeSelectedFloorPiece();
                removeProjectorRound();
              }}
            >
              Start New Game
            </FloorButton>
          </div>
        </div>
      </FloorPageLayout>
    );
  }

  if (liveGameDetails) {
    return (
      <FloorPageLayout>
        {presenterStatusBar}
        <div className="p-8 md:p-20 flex flex-col gap-6 w-full max-w-7xl mx-auto">
          <h3
            className="text-4xl font-bold mb-6 glow-text"
            style={{ color: "#00d4ff" }}
          >
            Live Game Details
          </h3>
          {desktopPlayWarning}
          {postDuelWinner && (
            <div
              className="w-full bg-gray-900/50 border-2 border-[#00d4ff] rounded-lg p-4 text-white"
              style={{ boxShadow: "0 0 20px rgba(0, 212, 255, 0.2)" }}
            >
              <p className="font-semibold">{postDuelBannerText(postDuelWinner)}</p>
            </div>
          )}
          {!postDuelWinner && selectedFloorPiece && (
            <div
              className="w-full bg-gray-900/50 border-2 border-[#00d4ff] rounded-lg p-4 text-white"
              style={{ boxShadow: "0 0 20px rgba(0, 212, 255, 0.2)" }}
            >
              <p className="font-semibold">
                {selectedFloorPiece.person} is selected. Click a highlighted
                neighbor to challenge, or click Go Back to Floor.
              </p>
            </div>
          )}
          {projectorRound && !roundDetails && (
            <div
              className="w-full bg-gray-900/50 border-2 border-[#00d4ff] rounded-lg p-4 text-white"
              style={{ boxShadow: "0 0 20px rgba(0, 212, 255, 0.2)" }}
            >
              <p className="font-semibold">
                {pendingDuelBannerText({
                  challengerName: projectorRound.challenger.person,
                  defenderName: projectorRound.defender.person,
                  projectorConnected,
                })}
              </p>
              <div className="mt-4">
                <FloorButton
                  variant="rectangular"
                  className="cursor-pointer font-bold text-lg"
                  onClick={() => triggerCancelRound()}
                >
                  Cancel Duel / Back to Floor
                </FloorButton>
              </div>
            </div>
          )}
          {!projectorConnected && (
            <div
              className="w-full bg-yellow-500/10 border-2 border-yellow-400/80 rounded-lg p-4 text-yellow-100"
              style={{ boxShadow: "0 0 20px rgba(234, 179, 8, 0.15)" }}
            >
              <p className="font-bold">Audience Screen is not open.</p>
              <p className="text-sm text-yellow-100/90 mt-1">
                Open the projector window so the room can see the floor and
                duels. You can still run the game from this Host Controls
                screen.
              </p>
            </div>
          )}
          <PresenterMiniBoard
            pieces={liveGameDetails.data}
            selectedFloorPiece={selectedFloorPiece}
            categoryName={(category) =>
              categoryDisplayName(category, communityCategories)
            }
            disabled={!!projectorRound}
            onSelect={handleMiniBoardSelect}
          />
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <FloorButton
              variant="rectangular"
              className="font-semibold"
              onClick={() => triggerRandomizer()}
            >
              Randomizer
            </FloorButton>
            <FloorButton
              variant="rectangular"
              className="font-semibold"
              onClick={() => triggerGoBackToFloor()}
            >
              Go Back to Floor
            </FloorButton>
            {confirmEndGame ? (
              <>
                <FloorButton
                  variant="rectangular"
                  className="font-semibold"
                  onClick={() => handleEndGame()}
                >
                  Yes, End Game
                </FloorButton>
                <FloorButton
                  variant="rectangular"
                  className="font-semibold"
                  onClick={() => setConfirmEndGame(false)}
                >
                  Keep Playing
                </FloorButton>
              </>
            ) : (
              <FloorButton
                variant="rectangular"
                className="font-semibold"
                onClick={() => setConfirmEndGame(true)}
              >
                End Game
              </FloorButton>
            )}
          </div>
          {confirmEndGame && (
            <p className="text-center text-white/80">
              End this game and clear the saved board?
            </p>
          )}
        </div>
      </FloorPageLayout>
    );
  }

  return (
    <FloorPageLayout>
      {presenterStatusBar}
      <div className="flex flex-col items-center justify-center gap-6 md:gap-8 p-8 md:p-20">
        {desktopPlayWarning}
        {/* Logo-style title */}
        <div className="text-center mb-8">
          <div className="text-5xl sm:text-7xl md:text-9xl font-black metallic-text mb-4">
            THE FLOOR
          </div>
          <div className="text-base sm:text-lg md:text-2xl text-white/80 font-light mt-4">
            Host Controls — play The Floor at home
          </div>
          <p className="text-sm sm:text-base text-white/70 mt-3">
            This window is for the host. The Audience Screen opens separately
            on the TV or projector.
          </p>
        </div>

        {/* Main action button */}
        <div className="mt-8">
          <FloorButton
            variant="square"
            className="font-bold text-xl relative z-10"
            onClick={() => setGameDetails({ data: [] })}
          >
            Start Game
          </FloorButton>
        </div>

        {/* Additional control buttons */}
        <div className="flex flex-col gap-8 mt-8">
          <FloorButton
            variant="rectangular"
            className="font-semibold text-base"
            onClick={() => setDemoDetails({ category: "Apps" })}
          >
            Start Single Round
          </FloorButton>
          <Link
            className="font-semibold text-base text-center"
            href="/categories"
            prefetch={false}
          >
            View available categories
          </Link>
          <Link
            className="font-semibold text-base text-center"
            href="/community"
            prefetch={false}
          >
            Community categories
          </Link>
          <Link
            className="font-semibold text-base text-center"
            href="/about"
            prefetch={false}
          >
            About this game
          </Link>
        </div>
      </div>
    </FloorPageLayout>
  );
}
