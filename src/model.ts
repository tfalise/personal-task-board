export const STATUSES = ["todo", "inprogress", "done"] as const;
export type Status = (typeof STATUSES)[number];

export interface Comment {
  id: string;
  text: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  hashtags: string[];
  dueDate: string | null;
  status: Status;
  order: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  comments: Comment[];
}

export interface BoardState {
  schemaVersion: 1;
  tasks: Task[];
  settings: { hideCompleted: boolean; hideDescriptions: boolean };
}

export function emptyBoard(): BoardState {
  return { schemaVersion: 1, tasks: [], settings: { hideCompleted: false, hideDescriptions: false } };
}

export function normalizeHashtag(value: string): string {
  return value.trim().replace(/^#+/, "").toLocaleLowerCase().replace(/[^a-z0-9_-]/g, "");
}

export function parseHashtags(value: string): string[] {
  return [...new Set(value.split(/[\s,]+/).map(normalizeHashtag).filter(Boolean))];
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month! - 1 && date.getUTCDate() === day;
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && value.length <= 64 && !Number.isNaN(Date.parse(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateBoard(value: unknown): BoardState {
  if (!isRecord(value) || value.schemaVersion !== 1 || !Array.isArray(value.tasks) || !isRecord(value.settings)) {
    throw new Error("This file is not a supported Personal Task Board backup.");
  }
  if (
    value.tasks.length > 10_000 ||
    typeof value.settings.hideCompleted !== "boolean" ||
    (value.settings.hideDescriptions !== undefined && typeof value.settings.hideDescriptions !== "boolean")
  ) {
    throw new Error("The backup exceeds supported limits or has invalid settings.");
  }

  const ids = new Set<string>();
  const tasks: Task[] = value.tasks.map((candidate) => {
    if (!isRecord(candidate)) throw new Error("A task in this backup is invalid.");
    const task = candidate;
    if (
      typeof task.id !== "string" || task.id.length < 1 || task.id.length > 128 ||
      ids.has(task.id) || typeof task.title !== "string" || !task.title.trim() ||
      task.title.length > 240 || typeof task.description !== "string" || task.description.length > 5000 ||
      !Array.isArray(task.hashtags) || task.hashtags.length > 50 ||
      !(task.dueDate === null || (typeof task.dueDate === "string" && isCalendarDate(task.dueDate))) ||
      !STATUSES.includes(task.status as Status) || typeof task.order !== "number" ||
      !Number.isFinite(task.order) || !isTimestamp(task.createdAt) || !isTimestamp(task.updatedAt) ||
      !(task.completedAt === null || isTimestamp(task.completedAt)) || !Array.isArray(task.comments) ||
      task.comments.length > 5000
    ) {
      throw new Error("A task has missing or invalid fields.");
    }
    ids.add(task.id);

    const hashtags: string[] = [];
    for (const tag of task.hashtags) {
      if (typeof tag !== "string" || !tag || normalizeHashtag(tag) !== tag || hashtags.includes(tag)) {
        throw new Error("A task has an invalid or duplicate hashtag.");
      }
      hashtags.push(tag);
    }

    const comments: Comment[] = task.comments.map((candidateComment) => {
      if (!isRecord(candidateComment) || typeof candidateComment.id !== "string" ||
          candidateComment.id.length < 1 || typeof candidateComment.text !== "string" ||
          !candidateComment.text.trim() || candidateComment.text.length > 2000 ||
          !isTimestamp(candidateComment.createdAt)) {
        throw new Error("A comment in this backup is invalid.");
      }
      return { id: candidateComment.id, text: candidateComment.text, createdAt: candidateComment.createdAt };
    });

    return {
      id: task.id,
      title: task.title,
      description: task.description,
      hashtags,
      dueDate: task.dueDate,
      status: task.status as Status,
      order: task.order,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      completedAt: task.completedAt,
      comments,
    };
  });
  return {
    schemaVersion: 1,
    tasks,
    settings: {
      hideCompleted: value.settings.hideCompleted,
      hideDescriptions: value.settings.hideDescriptions === true,
    },
  };
}
