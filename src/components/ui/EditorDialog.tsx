import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useDialog } from '../../hooks/useDialog';
import './EditorDialog.css';

interface EditorDialogProps {
  title: string;
  label?: string;
  className?: string;
  children: ReactNode;
  actions: (requestClose: () => void) => ReactNode;
  onClose: () => void;
  initialFocus?: string;
  restoreFocusFallback?: () => void;
  dirty?: boolean;
  busy?: boolean;
  step?: string;
}

/** A modal editor keeps its actions in view while its fields scroll independently. */
export default function EditorDialog({
  title, label, className, children, actions, onClose, initialFocus,
  restoreFocusFallback, dirty, busy, step,
}: EditorDialogProps) {
  const titleId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const previousStep = useRef(step);
  const { dialogRef, requestClose } = useDialog({
    open: true, onClose, initialFocus, restoreFocusFallback, dirty, busy,
  });

  useEffect(() => {
    if (step === previousStep.current) return;
    previousStep.current = step;
    const body = bodyRef.current;
    if (!body) return;
    body.scrollTop = 0;
    body.focus({ preventScroll: true });
  }, [step]);

  return (
    <div className="modal-overlay" onClick={requestClose}>
      <div
        ref={dialogRef}
        className={['modal', 'editor-dialog', className].filter(Boolean).join(' ')}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        aria-labelledby={label ? undefined : titleId}
        tabIndex={-1}
        onClick={event => event.stopPropagation()}
      >
        <h2 id={titleId} className="editor-dialog-title">{title}</h2>
        <div ref={bodyRef} className="editor-dialog-body" role="region" aria-label="Editor fields" tabIndex={0}>
          {children}
        </div>
        <div className="editor-dialog-actions">{actions(requestClose)}</div>
      </div>
    </div>
  );
}
