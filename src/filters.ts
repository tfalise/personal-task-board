import { type Task } from "./model";

export interface TaskFilters {
  search: string;
  hashtags: Set<string>;
}

export function filterTasks(tasks: Task[], filters: TaskFilters): Task[] {
  const search = filters.search.trim().toLocaleLowerCase();
  return tasks.filter((task) => {
    const matchesText = !search || `${task.title}\n${task.description}`.toLocaleLowerCase().includes(search);
    const matchesTags = [...filters.hashtags].every((tag) => task.hashtags.includes(tag));
    return matchesText && matchesTags;
  });
}
