import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { areTaskSubtasksEqual, getTaskAppDate, getTaskDueStatus } from '../../services/taskModel';
import { useShell } from '../../store/ShellContext';
import { useSettingsContext } from '../../store/contexts/SettingsContext';
import { useTaskContext } from '../../store/contexts/TaskContext';
import type { Task, TaskSubtask } from '../../types/domain';
import { formatShortDate } from '../tasks/taskLabels';
import QuickTaskDialog from '../tasks/QuickTaskDialog';

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

function compareTasks(left: Task, right: Task): number {
  if (!left.dueDate && right.dueDate) return 1;
  if (left.dueDate && !right.dueDate) return -1;
  return (left.dueDate ?? '').localeCompare(right.dueDate ?? '')
    || PRIORITY_ORDER[left.priority] - PRIORITY_ORDER[right.priority]
    || right.createdAt.localeCompare(left.createdAt);
}

function TaskDueDate({ task, appDate }: { task: Task; appDate: string }) {
  const status = getTaskDueStatus(task, appDate);
  if (!task.dueDate) return null;
  const label = status === 'overdue' ? 'Overdue'
    : status === 'today' ? 'Due today'
    : status === 'tomorrow' ? 'Due tomorrow'
    : `Due ${formatShortDate(task.dueDate)}`;
  return <time dateTime={task.dueDate} data-status={status}>{label}</time>;
}

export default function DashboardTasksCard({ now }: { now: Date }) {
  const shell = useShell();
  const { appTimeZone } = useSettingsContext();
  const { tasks, loaded, error, reload, saveTaskDraft } = useTaskContext();
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const appDate = getTaskAppDate(now, appTimeZone.effectiveTimeZone);
  const openTasks = useMemo(() => tasks
    .filter(task => task.category === 'task' && !task.completed)
    .sort(compareTasks), [tasks]);

  async function saveTaskEdit(title: string, subtasks: TaskSubtask[]) {
    if (!editingTask) return;
    const subtasksChanged = !areTaskSubtasksEqual(editingTask.subtasks ?? [], subtasks);
    await saveTaskDraft(editingTask.id, { ...editingTask, title, subtasks: subtasksChanged ? subtasks : undefined },
      editingTask.updatedAt);
  }

  return (
    <section className="nc-tasks-card" aria-labelledby="nc-tasks-title" aria-busy={!loaded}>
      <div className="nc-tasks-header">
        <div className="nc-tasks-copy">
          <span className="nc-task-icon" aria-hidden="true">☷</span>
          <div>
            <h2 id="nc-tasks-title">Tasks</h2>
            <p>{!loaded ? 'Loading tasks…' : openTasks.length === 0
              ? (error ? 'Tasks are unavailable.' : 'No open tasks')
              : `${openTasks.length} open ${openTasks.length === 1 ? 'task' : 'tasks'}`}</p>
          </div>
        </div>
        <button
          type="button"
          className="nc-secondary-action"
          onClick={() => shell.requestNavigation({
            surface: 'tasks',
            surfaceState: { tasks: { tab: 'all', resetFilters: true } },
          })}
        >
          Open tasks
        </button>
      </div>
      {loaded && openTasks.length > 0 && (
        <ul className="nc-task-list" role="list">
          {openTasks.map(task => (
            <li key={task.id}>
              <div className="nc-task-row">
                <span>{task.title}</span>
                <TaskDueDate task={task} appDate={appDate} />
                <button
                  type="button"
                  className="nc-secondary-action nc-task-edit"
                  aria-label={`Edit "${task.title}"`}
                  aria-haspopup="dialog"
                  onClick={() => setEditingTask(task)}
                >
                  Edit
                </button>
              </div>
              {Boolean(task.subtasks?.length) && (
                <ul className="nc-child-task-list" aria-label={`Child tasks for ${task.title}`} role="list">
                  {task.subtasks?.map(child => (
                    <li key={child.id} data-completed={child.completed}>
                      <span className="nc-child-task-mark" aria-hidden="true">{child.completed && '✓'}</span>
                      <span className="sr-only">{child.completed ? 'Completed' : 'Incomplete'}</span>
                      <span className="nc-child-task-title">{child.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="nc-inline-error" role="alert">
          {error}{' '}
          <button type="button" className="nc-text-action" onClick={() => void reload()}>Retry tasks</button>
        </p>
      )}
      {editingTask && createPortal(
        <QuickTaskDialog editingTask={editingTask} onSave={saveTaskEdit} onClose={() => setEditingTask(null)} />,
        document.body,
      )}
    </section>
  );
}
