import { validateBoard, type BoardState } from "./model";

export const MAX_BACKUP_SIZE = 2 * 1024 * 1024;

export function parseBackup(text: string): BoardState {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_SIZE) {
    throw new Error("This backup is larger than the 2 MB limit.");
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  return validateBoard(value);
}

export function backupFilename(date = new Date()): string {
  const datePart = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  return `personal-task-board-${datePart}.json`;
}
