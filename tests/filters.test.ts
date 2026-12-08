import { describe, expect, it } from "vitest";
import { filterTasks } from "../src/filters";
import { type Task } from "../src/model";

const makeTask = (id: string, title: string, description: string, hashtags: string[]): Task => ({
  id, title, description, hashtags, dueDate: null, status: "todo", order: 0,
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
  completedAt: null, comments: [],
});

describe("task filtering", () => {
  it("combines text and multiple hashtag filters with AND without reordering input", () => {
    const tasks = [
      makeTask("1", "Plan trip", "Book the train", ["travel", "personal"]),
      makeTask("2", "Plan sprint", "Review issues", ["work", "personal"]),
      makeTask("3", "Trip photos", "Sort later", ["travel", "personal"]),
    ];
    const result = filterTasks(tasks, { search: "PLAN", hashtags: new Set(["personal", "travel"]) });
    expect(result.map((task) => task.id)).toEqual(["1"]);
    expect(tasks.map((task) => task.id)).toEqual(["1", "2", "3"]);
  });
});
