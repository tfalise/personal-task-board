import "./style.css";
import { backupFilename, MAX_BACKUP_SIZE, parseBackup } from "./backup";
import { filterTasks, type TaskFilters } from "./filters";
import { parseHashtags, type BoardState, type Status, type Task } from "./model";
import { loadBrowserBoard, saveBoard } from "./storage";
import { addComment, createTask, deleteCompleted, deleteTask, moveTask, reorderTask, tasksInColumn, updateTask } from "./tasks";

const $ = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing app element: ${selector}`);
  return element;
};

const dialog = $("#task-dialog") as HTMLDialogElement;
const form = $("#task-form") as HTMLFormElement;
const message = $("#app-message");
const searchInput = $("#search-input") as HTMLInputElement;
const hideCompletedInput = $("#hide-completed-input") as HTMLInputElement;
const showDescriptionsInput = $("#show-descriptions-input") as HTMLInputElement;
const filterState: TaskFilters = { search: "", hashtags: new Set() };
const loaded = loadBrowserBoard();
let state = loaded.state;
let storageWritable = loaded.writable;
let editingId: string | null = null;
let quickMode = false;
let draggedId: string | null = null;
let returnFocus: HTMLElement | null = null;
let messageTimeout = 0;

function notify(text: string, isError = false): void {
  window.clearTimeout(messageTimeout);
  message.textContent = text;
  message.classList.toggle("is-error", isError);
  message.hidden = false;
  if (!isError) messageTimeout = window.setTimeout(() => { message.hidden = true; }, 5000);
}

function commit(next: BoardState, successMessage?: string, strictPersistence = false): boolean {
  if (storageWritable || strictPersistence) {
    try {
      saveBoard(window.localStorage, next);
      storageWritable = true;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Browser storage rejected the save.";
      if (strictPersistence) {
        notify(`Import was not applied because it could not be saved: ${reason}`, true);
        return false;
      }
      state = next;
      render();
      notify(`Changes are only in memory because saving failed (${reason}). Export a backup now.`, true);
      return true;
    }
  } else if (strictPersistence) {
    notify("Import was not applied because browser storage is unavailable.", true);
    return false;
  }
  state = next;
  render();
  if (successMessage) notify(successMessage);
  return true;
}

function now(): string {
  return new Date().toISOString();
}

function makeId(): string {
  return crypto.randomUUID();
}

function formatDueDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(year!, month! - 1, day!));
}

function isOverdue(task: Task): boolean {
  if (!task.dueDate || task.status === "done") return false;
  const today = new Date();
  const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return task.dueDate < localToday;
}

function create(tag: string, className?: string, text?: string): HTMLElement {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderCard(task: Task, filtered: boolean): HTMLElement {
  const card = create("article", "task-card");
  card.dataset.taskId = task.id;
  card.draggable = !filtered;

  const titleButton = create("button", "card-title", task.title) as HTMLButtonElement;
  titleButton.type = "button";
  titleButton.dataset.action = "edit";
  titleButton.setAttribute("aria-label", `Edit task: ${task.title}`);
  card.append(titleButton);

  if (task.description && !state.settings.hideDescriptions) {
    const description = create("p", "card-description", task.description);
    card.append(description);
  }

  if (task.hashtags.length) {
    const tags = create("div", "card-tags");
    for (const tag of task.hashtags) {
      const button = create("button", `tag-chip${filterState.hashtags.has(tag) ? " is-selected" : ""}`, `#${tag}`) as HTMLButtonElement;
      button.type = "button";
      button.dataset.action = "filter-tag";
      button.dataset.tag = tag;
      button.setAttribute("aria-pressed", String(filterState.hashtags.has(tag)));
      tags.append(button);
    }
    card.append(tags);
  }

  const meta = create("div", "card-meta");
  if (task.dueDate) {
    const due = create("span", `due-date${isOverdue(task) ? " is-overdue" : ""}`, `◷ ${formatDueDate(task.dueDate)}`);
    meta.append(due);
  }
  if (task.comments.length) meta.append(create("span", "comment-count", `▤ ${task.comments.length}`));
  card.append(meta);

  const controls = create("div", "card-controls");
  const moveLabel = create("span", "sr-only", "Move task to column");
  const moveSelect = create("select", "move-select") as HTMLSelectElement;
  moveSelect.dataset.action = "move";
  moveSelect.setAttribute("aria-label", `Move "${task.title}" to column`);
  const columns: [Status, string][] = [["todo", "To Do"], ["inprogress", "In Progress"], ["done", "Done"]];
  for (const [status, label] of columns) {
    const option = create("option", undefined, label) as HTMLOptionElement;
    option.value = status;
    option.selected = task.status === status;
    moveSelect.append(option);
  }
  const up = create("button", "reorder-button", "↑") as HTMLButtonElement;
  up.type = "button";
  up.dataset.action = "reorder-up";
  up.setAttribute("aria-label", `Move "${task.title}" earlier`);
  const down = create("button", "reorder-button", "↓") as HTMLButtonElement;
  down.type = "button";
  down.dataset.action = "reorder-down";
  down.setAttribute("aria-label", `Move "${task.title}" later`);
  controls.append(moveLabel, moveSelect, up, down);
  card.append(controls);
  return card;
}

function render(): void {
  hideCompletedInput.checked = state.settings.hideCompleted;
  showDescriptionsInput.checked = !state.settings.hideDescriptions;
  const visibleTasks = filterTasks(state.tasks, filterState);
  const filtered = filterState.search.trim().length > 0 || filterState.hashtags.size > 0;
  const filters = $("#active-filters");
  filters.replaceChildren();
  for (const tag of filterState.hashtags) {
    const chip = create("button", "filter-chip", `#${tag} ×`) as HTMLButtonElement;
    chip.type = "button";
    chip.dataset.action = "remove-filter";
    chip.dataset.tag = tag;
    chip.setAttribute("aria-label", `Remove hashtag filter ${tag}`);
    filters.append(chip);
  }
  if (filterState.search.trim()) {
    const chip = create("span", "filter-chip", `Search: ${filterState.search.trim()}`);
    filters.append(chip);
  }
  $("#clear-filters-button").hidden = !filtered;
  $("#reorder-hint").hidden = !filtered;
  $("#board").classList.toggle("has-hidden-done", state.settings.hideCompleted);
  const doneColumn = document.querySelector<HTMLElement>('[data-status="done"]');
  if (doneColumn) doneColumn.hidden = state.settings.hideCompleted;

  for (const status of ["todo", "inprogress", "done"] as const) {
    const fullColumnTasks = tasksInColumn(state, status);
    const shown = visibleTasks.filter((task) => task.status === status);
    const list = $<HTMLElement>(`[data-list="${status}"]`);
    list.replaceChildren();
    $<HTMLElement>(`[data-count="${status}"]`).textContent = String(fullColumnTasks.length);
    if (shown.length === 0) {
      const empty = create("div", "empty-state");
      empty.append(create("span", "empty-icon", filtered ? "⌕" : status === "done" ? "✦" : "○"));
      empty.append(create("p", undefined, filtered ? "No matching tasks here." : status === "todo" ? "Nothing on your list yet." : status === "inprogress" ? "Space to focus on something." : "Your wins will show up here."));
      if (!filtered && status === "todo") {
        const quick = create("button", "text-button", "Add your first task") as HTMLButtonElement;
        quick.type = "button";
        quick.dataset.action = "new";
        empty.append(quick);
      }
      list.append(empty);
    } else {
      shown.forEach((task) => list.append(renderCard(task, filtered)));
    }
  }
}

function closeDialog(): void {
  dialog.close();
  returnFocus?.focus();
  returnFocus = null;
}

function openQuickCreate(): void {
  quickMode = true;
  editingId = null;
  returnFocus = document.activeElement as HTMLElement | null;
  $("#dialog-eyebrow").textContent = "QUICK CAPTURE";
  $("#dialog-title").textContent = "New task";
  $("#quick-fields").hidden = false;
  $("#detail-fields").hidden = true;
  $("#delete-task-button").hidden = true;
  $("#save-task-button").textContent = "Create task";
  ($("#quick-title") as HTMLInputElement).value = "";
  $("#quick-error").textContent = "";
  dialog.showModal();
  window.setTimeout(() => $("#quick-title").focus(), 0);
}

function openEdit(task: Task): void {
  quickMode = false;
  editingId = task.id;
  returnFocus = document.activeElement as HTMLElement | null;
  $("#dialog-eyebrow").textContent = "TASK DETAILS";
  $("#dialog-title").textContent = "Edit task";
  $("#quick-fields").hidden = true;
  $("#detail-fields").hidden = false;
  $("#delete-task-button").hidden = false;
  $("#save-task-button").textContent = "Save changes";
  ($("#task-title") as HTMLInputElement).value = task.title;
  ($("#task-description") as HTMLTextAreaElement).value = task.description;
  ($("#task-due-date") as HTMLInputElement).value = task.dueDate ?? "";
  ($("#task-tags") as HTMLInputElement).value = task.hashtags.map((tag) => `#${tag}`).join(" ");
  ($("#new-comment") as HTMLInputElement).value = "";
  $("#detail-error").textContent = "";
  renderComments(task);
  $("#task-metadata").textContent = `Created ${new Date(task.createdAt).toLocaleString()} · Updated ${new Date(task.updatedAt).toLocaleString()}`;
  dialog.showModal();
  window.setTimeout(() => $("#task-title").focus(), 0);
}

function renderComments(task: Task): void {
  const list = $("#comment-list");
  list.replaceChildren();
  $("#comment-count-label").textContent = task.comments.length ? String(task.comments.length) : "";
  for (const comment of [...task.comments].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))) {
    const item = create("li", "comment-item");
    item.append(create("p", "comment-text", comment.text));
    item.append(create("time", "comment-time", new Date(comment.createdAt).toLocaleString()));
    list.append(item);
  }
}

function handleEditSubmit(event: SubmitEvent): void {
  event.preventDefault();
  if (quickMode) {
    const title = ($("#quick-title") as HTMLInputElement).value.trim();
    if (!title) {
      $("#quick-error").textContent = "Please enter a task title.";
      $("#quick-title").focus();
      return;
    }
    commit(createTask(state, title, makeId(), now()), "Task created.");
    closeDialog();
    return;
  }
  if (!editingId) return;
  const title = ($("#task-title") as HTMLInputElement).value.trim();
  if (!title) {
    $("#detail-error").textContent = "A task title is required.";
    $("#task-title").focus();
    return;
  }
  const dueValue = ($("#task-due-date") as HTMLInputElement).value;
  const changes = {
    title,
    description: ($("#task-description") as HTMLTextAreaElement).value.trim(),
    hashtags: parseHashtags(($("#task-tags") as HTMLInputElement).value),
    dueDate: dueValue || null,
  };
  if (commit(updateTask(state, editingId, changes, now()), "Changes saved.")) closeDialog();
}

function exportData(): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = create("a") as HTMLAnchorElement;
  link.href = url;
  link.download = backupFilename();
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify("Backup exported.");
}

async function importFile(file: File): Promise<void> {
  try {
    if (file.size > MAX_BACKUP_SIZE) throw new Error("This backup is larger than the 2 MB limit.");
    const backup = parseBackup(await file.text());
    if (!window.confirm(`Replace your entire board with ${backup.tasks.length} task${backup.tasks.length === 1 ? "" : "s"} from this backup? This cannot be undone.`)) return;
    if (commit(backup, "Backup imported.", true)) {
      filterState.search = "";
      filterState.hashtags.clear();
      searchInput.value = "";
      render();
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown import error.";
    notify(`Import failed: ${reason}`, true);
  }
}

$("#new-task-button").addEventListener("click", openQuickCreate);
$("#import-button").addEventListener("click", () => $("#import-input").click());
$("#import-input").addEventListener("change", (event) => {
  const file = (event.currentTarget as HTMLInputElement).files?.[0];
  if (file) void importFile(file);
  (event.currentTarget as HTMLInputElement).value = "";
});
$("#export-button").addEventListener("click", exportData);
$("#hide-completed-input").addEventListener("change", () => {
  commit({ ...state, settings: { ...state.settings, hideCompleted: hideCompletedInput.checked } });
});
$("#show-descriptions-input").addEventListener("change", () => {
  commit({ ...state, settings: { ...state.settings, hideDescriptions: !showDescriptionsInput.checked } });
});
$("#delete-completed-button").addEventListener("click", () => {
  const count = state.tasks.filter((task) => task.status === "done").length;
  if (!count) {
    notify("There are no completed tasks to delete.");
  } else if (window.confirm(`Permanently delete all ${count} completed task${count === 1 ? "" : "s"}?`)) {
    commit(deleteCompleted(state), `${count} completed task${count === 1 ? "" : "s"} deleted.`);
  }
  document.querySelector<HTMLDetailsElement>(".options-menu")?.removeAttribute("open");
});
$("#clear-filters-button").addEventListener("click", () => {
  filterState.search = "";
  filterState.hashtags.clear();
  searchInput.value = "";
  render();
});
searchInput.addEventListener("input", () => {
  filterState.search = searchInput.value;
  render();
});
$("#close-dialog-button").addEventListener("click", closeDialog);
$("#cancel-dialog-button").addEventListener("click", closeDialog);
form.addEventListener("submit", handleEditSubmit);
$("#delete-task-button").addEventListener("click", () => {
  if (!editingId) return;
  const task = state.tasks.find((item) => item.id === editingId);
  if (task && window.confirm(`Delete "${task.title}"? This cannot be undone.`)) {
    commit(deleteTask(state, editingId), "Task deleted.");
    closeDialog();
  }
});
$("#add-comment-button").addEventListener("click", () => {
  if (!editingId) return;
  const input = $("#new-comment") as HTMLInputElement;
  const text = input.value.trim();
  if (!text) {
    input.focus();
    return;
  }
  if (commit(addComment(state, editingId, text, makeId(), now()), "Comment added.")) {
    const updated = state.tasks.find((task) => task.id === editingId);
    if (updated) {
      input.value = "";
      renderComments(updated);
      $("#task-metadata").textContent = `Created ${new Date(updated.createdAt).toLocaleString()} · Updated ${new Date(updated.updatedAt).toLocaleString()}`;
    }
  }
});

document.addEventListener("click", (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>("[data-action]");
  if (!target) return;
  const card = target.closest<HTMLElement>("[data-task-id]");
  const action = target.dataset.action;
  if (action === "new") openQuickCreate();
  if (action === "edit" && card) {
    const task = state.tasks.find((item) => item.id === card.dataset.taskId);
    if (task) openEdit(task);
  }
  if (action === "filter-tag" && target.dataset.tag) {
    const tag = target.dataset.tag;
    filterState.hashtags.has(tag) ? filterState.hashtags.delete(tag) : filterState.hashtags.add(tag);
    render();
  }
  if (action === "remove-filter" && target.dataset.tag) {
    filterState.hashtags.delete(target.dataset.tag);
    render();
  }
  if ((action === "reorder-up" || action === "reorder-down") && card?.dataset.taskId) {
    commit(reorderTask(state, card.dataset.taskId, action === "reorder-up" ? -1 : 1, now()));
  }
});

document.addEventListener("change", (event) => {
  const target = event.target as HTMLElement;
  if (target.matches('[data-action="move"]')) {
    const card = target.closest<HTMLElement>("[data-task-id]");
    const status = (target as HTMLSelectElement).value as Status;
    if (card?.dataset.taskId) commit(moveTask(state, card.dataset.taskId, status, 0, now()), "Task moved.");
  }
});

document.addEventListener("dragstart", (event) => {
  const card = (event.target as HTMLElement).closest<HTMLElement>(".task-card");
  if (!card || filterState.search.trim() || filterState.hashtags.size) return;
  draggedId = card.dataset.taskId ?? null;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", draggedId ?? "");
  }
  card.classList.add("is-dragging");
});
document.addEventListener("dragend", (event) => {
  (event.target as HTMLElement).closest<HTMLElement>(".task-card")?.classList.remove("is-dragging");
  document.querySelectorAll(".task-list.is-drop-target").forEach((list) => list.classList.remove("is-drop-target"));
});
document.addEventListener("dragover", (event) => {
  const list = (event.target as HTMLElement).closest<HTMLElement>(".task-list");
  if (!list || !draggedId) return;
  event.preventDefault();
  list.classList.add("is-drop-target");
});
document.addEventListener("dragleave", (event) => {
  const list = (event.target as HTMLElement).closest<HTMLElement>(".task-list");
  if (list && !list.contains(event.relatedTarget as Node | null)) list.classList.remove("is-drop-target");
});
document.addEventListener("drop", (event) => {
  const list = (event.target as HTMLElement).closest<HTMLElement>(".task-list");
  if (!list || !draggedId) return;
  event.preventDefault();
  const status = list.dataset.list as Status;
  const targetCard = (event.target as HTMLElement).closest<HTMLElement>(".task-card");
  const index = targetCard ? [...list.querySelectorAll<HTMLElement>(".task-card")].indexOf(targetCard) : 0;
  commit(moveTask(state, draggedId, status, index, now()), "Task moved.");
  draggedId = null;
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) {
    event.preventDefault();
    searchInput.focus();
  }
});
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) closeDialog();
});
dialog.addEventListener("close", () => {
  const focusTarget = returnFocus;
  returnFocus = null;
  if (focusTarget?.isConnected) focusTarget.focus();
  else $("#new-task-button").focus();
});

render();
if (loaded.warning) notify(loaded.warning, true);
