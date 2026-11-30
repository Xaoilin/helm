import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useDialog } from '../../hooks/useDialog';
import { areTaskSubtasksEqual, canSaveTaskForm } from '../../services/taskModel';
import type { Task, TaskSubtask } from '../../types/domain';
import TaskSubtasksEditor from './TaskSubtasksEditor';
import './quick-task-dialog.css';

interface SpeechResult extends ArrayLike<{ transcript: string }> {
  isFinal: boolean;
}

interface TitleRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<SpeechResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechWindow extends Window {
  SpeechRecognition?: new () => TitleRecognition;
  webkitSpeechRecognition?: new () => TitleRecognition;
}

interface QuickTaskDialogProps {
  editingTask?: Pick<Task, 'title' | 'subtasks'>;
  confirmDiscard?: boolean;
  onSave: (title: string, subtasks: TaskSubtask[]) => Promise<void>;
  onClose: () => void;
}

type Dictation = 'idle' | 'listening' | 'finishing';

const DICTATION_TIMEOUT_MS = 20_000;
const DICTATION_FINISH_TIMEOUT_MS = 3_000;
const KEYBOARD_FALLBACK = 'Use your keyboard microphone or type the title.';

export default function QuickTaskDialog({ editingTask, confirmDiscard = false, onSave, onClose }: QuickTaskDialogProps) {
  const headingId = useId();
  const titleId = useId();
  const titleInput = useRef<HTMLInputElement>(null);
  const recognition = useRef<TitleRecognition | null>(null);
  const recognitionTimeout = useRef<number | undefined>(undefined);
  const [title, setTitle] = useState(editingTask?.title ?? '');
  const [subtasks, setSubtasks] = useState<TaskSubtask[]>(editingTask?.subtasks ?? []);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [dictation, setDictation] = useState<Dictation>('idle');
  const [dictationHint, setDictationHint] = useState('');
  const canSave = canSaveTaskForm({ category: 'task', title, subtasks });
  const dirty = confirmDiscard && (
    title !== (editingTask?.title ?? '') || !areTaskSubtasksEqual(subtasks, editingTask?.subtasks ?? [])
  );
  const { dialogRef, requestClose } = useDialog({ open: true, onClose, busy: saving, dirty });

  const abortDictation = useCallback(() => {
    window.clearTimeout(recognitionTimeout.current);
    const current = recognition.current;
    recognition.current = null;
    current?.abort();
  }, []);

  useEffect(() => {
    function stopWhenHidden() {
      if (!document.hidden || !recognition.current) return;
      abortDictation();
      setDictation('idle');
    }

    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden);
      abortDictation();
    };
  }, [abortDictation]);

  function showDictationFallback(message: string) {
    abortDictation();
    setDictation('idle');
    setDictationHint(`${message} ${KEYBOARD_FALLBACK}`);
    titleInput.current?.focus();
  }

  function watchDictation(delay: number) {
    window.clearTimeout(recognitionTimeout.current);
    // Some browsers do not deliver an end or error callback after speech stops.
    recognitionTimeout.current = window.setTimeout(() => {
      showDictationFallback('Dictation took too long.');
    }, delay);
  }

  function toggleDictation() {
    if (recognition.current) {
      setDictation('finishing');
      watchDictation(DICTATION_FINISH_TIMEOUT_MS);
      try {
        recognition.current.stop();
      } catch {
        showDictationFallback('Dictation could not finish.');
      }
      return;
    }

    const speech = window as SpeechWindow;
    const Recognition = speech.SpeechRecognition ?? speech.webkitSpeechRecognition;
    if (!Recognition) {
      showDictationFallback('Browser dictation is unavailable.');
      return;
    }

    try {
      const current = new Recognition();
      current.lang = navigator.language;
      current.continuous = false;
      current.interimResults = false;
      current.onresult = event => {
        if (recognition.current !== current) return;
        const spokenTitle = Array.from(event.results)
          .find(result => result.isFinal)?.[0]?.transcript.trim();
        if (!spokenTitle) return;
        abortDictation();
        setDictation('idle');
        setTitle(spokenTitle);
        setSaveError('');
      };
      current.onerror = event => {
        if (recognition.current !== current) return;
        const denied = event.error === 'not-allowed' || event.error === 'service-not-allowed';
        const message = denied ? 'Allow microphone access to dictate.'
          : event.error === 'no-speech' ? 'No speech was detected.' : 'Dictation could not finish.';
        showDictationFallback(message);
      };
      current.onend = () => {
        if (recognition.current !== current) return;
        showDictationFallback('No title was heard.');
      };
      recognition.current = current;
      setDictationHint('');
      setDictation('listening');
      watchDictation(DICTATION_TIMEOUT_MS);
      current.start();
    } catch {
      showDictationFallback('Dictation could not start.');
    }
  }

  function updateTitle(value: string) {
    abortDictation();
    setDictation('idle');
    setDictationHint('');
    setSaveError('');
    setTitle(value);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || saving || recognition.current) return;

    setSaving(true);
    setSaveError('');
    setDictationHint('');
    try {
      await onSave(title.trim(), subtasks.map(child => ({ ...child, title: child.title.trim() })));
    } catch (failure) {
      setSaveError(failure instanceof Error && failure.message
        ? failure.message
        : 'Could not save the task. Try again.');
      setSaving(false);
      return;
    }
    onClose();
  }

  const dictationActive = dictation !== 'idle';
  const dictationStatus = dictation === 'listening' ? 'Listening…'
    : dictation === 'finishing' ? 'Finishing dictation…' : dictationHint;
  const microphoneLabel = dictationActive ? 'Stop dictation' : 'Dictate task title';
  const heading = editingTask ? 'Edit task' : 'Create task';

  return (
    <div className="modal-overlay quick-task-overlay" onClick={requestClose}>
      <div
        ref={dialogRef}
        className="modal quick-task-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        onClick={event => event.stopPropagation()}
      >
        <h2 id={headingId}>{heading}</h2>
        <form onSubmit={save}>
          <label className="quick-task-label" htmlFor={titleId}>Task title</label>
          <div className="quick-task-title-row">
            <input
              ref={titleInput}
              id={titleId}
              className="form-input"
              type="text"
              value={title}
              readOnly={saving}
              enterKeyHint="done"
              onChange={event => updateTitle(event.target.value)}
            />
            <button
              className="btn-icon quick-task-microphone"
              type="button"
              aria-label={microphoneLabel}
              title={microphoneLabel}
              data-dictating={dictationActive}
              disabled={saving || dictation === 'finishing'}
              onClick={toggleDictation}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {dictationActive ? (
                  <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" />
                ) : (
                  <>
                    <rect x="9" y="3" width="6" height="12" rx="3" />
                    <path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6" />
                  </>
                )}
              </svg>
            </button>
          </div>
          {dictationStatus && <p className="quick-task-status" role="status">{dictationStatus}</p>}
          <TaskSubtasksEditor subtasks={subtasks} onChange={setSubtasks} disabled={saving} />
          {saveError && <p className="quick-task-status quick-task-error" role="alert">{saveError}</p>}
          <div className="quick-task-actions">
            <button type="button" className="btn btn-secondary" disabled={saving} onClick={requestClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={!canSave || saving || dictationActive}>
              {saving ? (editingTask ? 'Saving…' : 'Creating…') : (editingTask ? 'Save changes' : 'Create task')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
