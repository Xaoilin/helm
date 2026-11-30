import { fromLocalDateStr } from '../../services/localDate';
import type { PrayerOutcomeStatus, Task } from '../../types/domain';

/** "Mon, Sep 8" for a `YYYY-MM-DD` key; the key itself when it is not a valid date. */
export function formatShortDate(date: string): string {
  const parsed = fromLocalDateStr(date);
  if (!parsed) return date;
  return parsed.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

/** Short badge text used on Today rows. */
export function compactPrayerOutcomeLabel(status: PrayerOutcomeStatus): string {
  if (status === 'on_time') return 'On time';
  if (status === 'unclassified') return 'Legacy';
  return status;
}

/** Longer text used on All Tasks cards. */
export function prayerOutcomeLabel(status: PrayerOutcomeStatus): string {
  if (status === 'on_time') return 'on time';
  if (status === 'unclassified') return 'legacy, unclassified';
  return status;
}

/** Concise progress for a regular task with a checklist. */
export function taskSubtaskProgress(task: Pick<Task, 'category' | 'subtasks'>): string | null {
  if (task.category !== 'task' || !task.subtasks?.length) return null;
  const finished = task.subtasks.filter(child => child.completed).length;
  return `${finished}/${task.subtasks.length} subtasks done`;
}
