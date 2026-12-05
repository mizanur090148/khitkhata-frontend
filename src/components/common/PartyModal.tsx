import React, { useCallback, useEffect, useRef } from 'react';
import { UserPlus, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { PartyForm } from '@/components/common/PartyForm';
import { PartyItem } from '@/types/domain.types';

interface PartyModalProps {
  title: string;
  subtitle?: string;
  /** Fixes the party type and hides the "Type" dropdown. */
  fixedType?: 'ven' | 'sup';
  initialName?: string;
  submitLabel?: string;
  onClose: () => void;
  onSaved: (party: PartyItem) => void;
}

/**
 * Popup around the new party form. Closes with Esc, the ✕ button, Cancel or a click outside,
 * and asks first if something has been typed. Mount it only while it should be visible.
 */
export const PartyModal: React.FC<PartyModalProps> = ({
  title,
  subtitle,
  fixedType,
  initialName,
  submitLabel,
  onClose,
  onSaved,
}) => {
  const { language } = useApp();
  const en = language === 'en';
  const dirty = useRef(false);
  // Remembered during the first render, before the name field takes focus
  const opener = useRef(document.activeElement as HTMLElement | null);
  const pressedOutside = useRef(false);
  const dialog = useRef<HTMLDivElement>(null);

  const requestClose = useCallback(() => {
    const question = en ? 'Discard what you have typed?' : 'যা লিখেছেন তা বাদ দিয়ে বন্ধ করবেন?';
    if (!dirty.current || window.confirm(question)) onClose();
  }, [en, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [requestClose]);

  // Start in the name field, keep the page behind still, and give focus back to the opening button afterwards
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Done here, not with autoFocus: React re-runs this effect in development and the cleanup moves focus away
    dialog.current?.querySelector('input')?.focus();
    return () => {
      document.body.style.overflow = previous;
      opener.current?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className="modal-overlay"
      // A text selection dragged out of the box must not count as a click outside
      onMouseDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedOutside.current && e.target === e.currentTarget) requestClose();
      }}
      style={{
        zIndex: 1200,
        background: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onChange={() => {
          dirty.current = true;
        }}
        style={{
          width: '100%',
          maxWidth: 580,
          maxHeight: '92vh',
          background: 'var(--surface, #ffffff)',
          borderRadius: 20,
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35), 0 0 0 1px var(--border, #e2e8f0)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid var(--border, #e2e8f0)',
            background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.08) 0%, rgba(99, 102, 241, 0.04) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)',
                flexShrink: 0,
              }}
            >
              <UserPlus size={22} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--text, #0f172a)' }}>{title}</h3>
              {subtitle && (
                <p className="small muted" style={{ margin: '3px 0 0', fontSize: 12 }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            className="btn sm"
            onClick={requestClose}
            aria-label={en ? 'Close' : 'বন্ধ করুন'}
            style={{ width: 32, height: 32, borderRadius: '50%', padding: 0, justifyContent: 'center', flexShrink: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        <PartyForm
          fixedType={fixedType}
          initialName={initialName}
          style={{ padding: '20px 24px', overflowY: 'auto' }}
          fieldsStyle={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}
          submitLabel={submitLabel}
          onCancel={requestClose}
          onSaved={onSaved}
        />
      </div>
    </div>
  );
};
