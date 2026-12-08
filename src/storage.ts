import { emptyBoard, validateBoard, type BoardState } from "./model";

const STORAGE_KEY = "personal-task-board";

export interface LoadedBoard {
  state: BoardState;
  warning: string | null;
  writable: boolean;
}

export function loadBoard(storage: Storage): LoadedBoard {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { state: emptyBoard(), warning: null, writable: true };
    try {
      return { state: validateBoard(JSON.parse(raw)), warning: null, writable: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown data error.";
      return {
        state: emptyBoard(),
        warning: `Saved board data could not be loaded (${message}). It has not been overwritten; export is available for this session.`,
        writable: false,
      };
    }
  } catch {
    return {
      state: emptyBoard(),
      warning: "Browser storage is unavailable. Changes will stay in memory for this session; export a backup before closing.",
      writable: false,
    };
  }
}

export function loadBrowserBoard(): LoadedBoard {
  try {
    return loadBoard(window.localStorage);
  } catch {
    return {
      state: emptyBoard(),
      warning: "Browser storage is unavailable. Changes will stay in memory for this session; export a backup before closing.",
      writable: false,
    };
  }
}

export function saveBoard(storage: Storage, state: BoardState): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}
