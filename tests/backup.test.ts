import { describe, expect, it } from "vitest";
import { parseBackup } from "../src/backup";
import { emptyBoard } from "../src/model";

describe("backup validation", () => {
  it("accepts a supported empty backup", () => {
    expect(parseBackup(JSON.stringify(emptyBoard()))).toEqual(emptyBoard());
  });

  it("defaults the description visibility setting for older backups", () => {
    const olderBackup = { schemaVersion: 1, tasks: [], settings: { hideCompleted: false } };
    expect(parseBackup(JSON.stringify(olderBackup)).settings.hideDescriptions).toBe(false);
  });

  it("rejects malformed, unsupported, or invalid task data", () => {
    expect(() => parseBackup("{")).toThrow("valid JSON");
    expect(() => parseBackup(JSON.stringify({ schemaVersion: 2, tasks: [], settings: { hideCompleted: false } }))).toThrow("supported");
    expect(() => parseBackup(JSON.stringify({
      schemaVersion: 1,
      settings: { hideCompleted: false },
      tasks: [{ id: "1", title: " ", hashtags: [] }],
    }))).toThrow("invalid fields");
  });

  it("rejects invalid local dates", () => {
    const task = {
      id: "same", title: "Task", description: "", hashtags: [], dueDate: "2026-02-30", status: "todo", order: 0,
      createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", completedAt: null, comments: [],
    };
    expect(() => parseBackup(JSON.stringify({ schemaVersion: 1, settings: { hideCompleted: false }, tasks: [task] }))).toThrow("invalid fields");
  });

  it("rejects duplicate task IDs", () => {
    const task = {
      id: "same", title: "Task", description: "", hashtags: [], dueDate: null, status: "todo", order: 0,
      createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", completedAt: null, comments: [],
    };
    expect(() => parseBackup(JSON.stringify({ schemaVersion: 1, settings: { hideCompleted: false }, tasks: [task, task] }))).toThrow("invalid fields");
  });
});
