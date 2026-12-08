import { describe, expect, it } from "vitest";
import { emptyBoard, type Task } from "../src/model";
import { createTask, moveTask, reorderTask, updateTask } from "../src/tasks";

const task = (id: string, status: Task["status"], order: number): Task => ({
  id, title: id, description: "", hashtags: [], dueDate: null, status, order,
  createdAt: "2026-01-01T10:00:00.000Z", updatedAt: "2026-01-01T10:00:00.000Z",
  completedAt: status === "done" ? "2026-01-01T10:00:00.000Z" : null, comments: [],
});

describe("task operations", () => {
  it("quick-creates at the top and keeps existing todo order", () => {
    const initial = { ...emptyBoard(), tasks: [task("old", "todo", 0)] };
    const next = createTask(initial, "  New  ", "new", "2026-02-01T00:00:00.000Z");
    expect(next.tasks.sort((a, b) => a.order - b.order).map((item) => item.id)).toEqual(["new", "old"]);
    expect(next.tasks.find((item) => item.id === "new")?.title).toBe("New");
  });

  it("sets and clears completion timestamps when moving across Done", () => {
    const initial = { ...emptyBoard(), tasks: [task("a", "todo", 0)] };
    const completed = moveTask(initial, "a", "done", 0, "2026-02-01T00:00:00.000Z");
    expect(completed.tasks[0]?.completedAt).toBe("2026-02-01T00:00:00.000Z");
    expect(moveTask(completed, "a", "todo", 0, "2026-02-02T00:00:00.000Z").tasks[0]?.completedAt).toBeNull();
    expect(moveTask(completed, "a", "done", 0, "2026-02-03T00:00:00.000Z").tasks[0]?.completedAt).toBe("2026-02-01T00:00:00.000Z");
  });

  it("reorders within a column and updates the task timestamp", () => {
    const initial = { ...emptyBoard(), tasks: [task("a", "todo", 0), task("b", "todo", 1)] };
    const next = reorderTask(initial, "a", 1, "2026-03-01T00:00:00.000Z");
    expect(next.tasks.filter((item) => item.status === "todo").sort((a, b) => a.order - b.order).map((item) => item.id)).toEqual(["b", "a"]);
    expect(next.tasks.find((item) => item.id === "a")?.updatedAt).toBe("2026-03-01T00:00:00.000Z");
  });

  it("updates fields without changing status or stable identity", () => {
    const initial = { ...emptyBoard(), tasks: [task("a", "inprogress", 0)] };
    const next = updateTask(initial, "a", { title: "Updated" }, "2026-02-01T00:00:00.000Z");
    expect(next.tasks[0]).toMatchObject({ id: "a", status: "inprogress", title: "Updated" });
  });
});
