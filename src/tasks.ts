import { type BoardState, type Status, type Task } from "./model";

export type TaskChanges = Pick<Partial<Task>, "title" | "description" | "hashtags" | "dueDate">;

function ordered(tasks: Task[], status: Status): Task[] {
  return tasks.filter((task) => task.status === status).sort((a, b) => a.order - b.order);
}

function replaceTask(state: BoardState, updated: Task): BoardState {
  return { ...state, tasks: state.tasks.map((task) => task.id === updated.id ? updated : task) };
}

export function createTask(state: BoardState, title: string, id: string, now: string): BoardState {
  const tasks = state.tasks.map((task) => task.status === "todo" ? { ...task, order: task.order + 1 } : task);
  const task: Task = {
    id, title: title.trim(), description: "", hashtags: [], dueDate: null, status: "todo", order: 0,
    createdAt: now, updatedAt: now, completedAt: null, comments: [],
  };
  return { ...state, tasks: [task, ...tasks] };
}

export function updateTask(state: BoardState, id: string, changes: TaskChanges, now: string): BoardState {
  const existing = state.tasks.find((task) => task.id === id);
  if (!existing) throw new Error("Task no longer exists.");
  return replaceTask(state, { ...existing, ...changes, updatedAt: now });
}

export function addComment(state: BoardState, id: string, text: string, commentId: string, now: string): BoardState {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) throw new Error("Task no longer exists.");
  return replaceTask(state, {
    ...task, updatedAt: now,
    comments: [...task.comments, { id: commentId, text: text.trim(), createdAt: now }],
  });
}

export function moveTask(state: BoardState, id: string, status: Status, index = 0, now = new Date().toISOString()): BoardState {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) throw new Error("Task no longer exists.");
  const without = state.tasks.filter((item) => item.id !== id);
  const target = ordered(without, status);
  const boundedIndex = Math.max(0, Math.min(index, target.length));
  target.splice(boundedIndex, 0, {
    ...task,
    status,
    updatedAt: now,
    completedAt: status === "done" ? (task.status === "done" ? task.completedAt : now) : null,
  });
  let tasks = without.filter((item) => item.status !== status);
  tasks = [...tasks, ...target.map((item, order) => ({ ...item, order }))];
  return { ...state, tasks };
}

export function reorderTask(state: BoardState, id: string, delta: -1 | 1, now: string): BoardState {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) throw new Error("Task no longer exists.");
  const list = ordered(state.tasks, task.status);
  const index = list.findIndex((item) => item.id === id);
  const destination = Math.max(0, Math.min(index + delta, list.length - 1));
  if (destination === index) return state;
  list.splice(index, 1);
  list.splice(destination, 0, { ...task, updatedAt: now });
  return { ...state, tasks: [...state.tasks.filter((item) => item.status !== task.status), ...list.map((item, order) => ({ ...item, order }))] };
}

export function deleteTask(state: BoardState, id: string): BoardState {
  return { ...state, tasks: state.tasks.filter((task) => task.id !== id) };
}

export function deleteCompleted(state: BoardState): BoardState {
  return { ...state, tasks: state.tasks.filter((task) => task.status !== "done") };
}

export function tasksInColumn(state: BoardState, status: Status): Task[] {
  return ordered(state.tasks, status);
}
