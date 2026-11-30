import { useId, useLayoutEffect, useRef } from 'react';
import { v4 as uuid } from 'uuid';
import type { TaskSubtask } from '../../types/domain';
import './task-subtasks-editor.css';

interface TaskSubtasksEditorProps {
  subtasks: TaskSubtask[];
  onChange: (subtasks: TaskSubtask[]) => void;
  disabled?: boolean;
}

const MAX_CHILDREN = 50;
const MAX_CHILD_TITLE_LENGTH = 300;

export default function TaskSubtasksEditor({ subtasks, onChange, disabled }: TaskSubtasksEditorProps) {
  const editorId = useId();
  const nextFocusId = useRef<string | null>(null);
  const addButtonId = `${editorId}-add`;

  useLayoutEffect(() => {
    if (!nextFocusId.current) return;
    document.getElementById(nextFocusId.current)?.focus();
    nextFocusId.current = null;
  }, [subtasks]);

  function addChild() {
    const id = uuid();
    nextFocusId.current = `${editorId}-${id}`;
    onChange([...subtasks, { id, title: '', completed: false }]);
  }

  function changeChild(id: string, updates: Partial<Pick<TaskSubtask, 'title' | 'completed'>>) {
    onChange(subtasks.map(child => child.id === id ? { ...child, ...updates } : child));
  }

  function removeChild(index: number) {
    const neighbor = subtasks[index + 1] ?? subtasks[index - 1];
    nextFocusId.current = neighbor ? `${editorId}-${neighbor.id}` : addButtonId;
    onChange(subtasks.filter((_, childIndex) => childIndex !== index));
  }

  return (
    <div className="task-subtasks-editor">
      {subtasks.length > 0 && (
        <ol className="task-subtasks-fields" aria-label="Child tasks" role="list">
          {subtasks.map((child, index) => (
            <li key={child.id} className="task-subtask-field">
              <label className="task-subtask-complete">
                <input
                  type="checkbox"
                  aria-label={`Complete child ${index + 1}`}
                  checked={child.completed}
                  disabled={disabled}
                  onChange={event => changeChild(child.id, { completed: event.target.checked })}
                />
              </label>
              <input
                id={`${editorId}-${child.id}`}
                className="form-input"
                type="text"
                value={child.title}
                aria-label={`Child ${index + 1} title`}
                placeholder="Child task title"
                maxLength={MAX_CHILD_TITLE_LENGTH}
                required
                readOnly={disabled}
                onChange={event => changeChild(child.id, { title: event.target.value })}
              />
              <button
                className="btn-icon task-subtask-remove"
                type="button"
                aria-label={`Remove child ${index + 1}`}
                disabled={disabled}
                onClick={() => removeChild(index)}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="m6 6 12 12m0-12L6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ol>
      )}
      <button
        id={addButtonId}
        type="button"
        className="btn btn-secondary task-subtask-add"
        disabled={disabled || subtasks.length >= MAX_CHILDREN}
        onClick={addChild}
      >
        Add child
      </button>
    </div>
  );
}
