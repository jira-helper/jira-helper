/* eslint-disable local/no-inline-styles -- Simulate the inline geometry set by native Jira. */
import React, { useEffect, useRef, useState } from 'react';
import { CommentEditDialogPageObject } from '../CommentEditDialogPageObject';
import { fullscreenTexts } from '../texts';
import '../fullscreen.css';

/** A synthetic Jira host: simulates native save, cancel and focus, not the enhancement. */
export const JiraCommentDialogFixture = ({ initial }: { initial: string }) => {
  const page = useRef<HTMLElement>(null);
  const edit = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [opened, setOpened] = useState(false);
  const [mode, setMode] = useState<'Text' | 'Visual'>('Text');

  useEffect(() => {
    const doc = page.current?.ownerDocument;
    if (!doc) return;
    return new CommentEditDialogPageObject(doc).attachFullscreen(fullscreenTexts.en).detach;
  }, []);

  useEffect(() => {
    if (!opened) return;
    const doc = form.current?.ownerDocument;
    const onJiraEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setOpened(false);
        edit.current?.focus();
      }
    };
    doc?.addEventListener('keydown', onJiraEscape);
    return () => doc?.removeEventListener('keydown', onJiraEscape);
  }, [opened]);

  const getDraft = () => (mode === 'Visual' ? (frame.current?.contentDocument?.body.textContent ?? draft) : draft);
  const switchMode = (next: typeof mode) => {
    setDraft(getDraft());
    setMode(next);
  };

  const close = () => {
    setOpened(false);
    edit.current?.focus();
  };

  return (
    <main ref={page} style={{ minHeight: '220vh' }}>
      <p data-testid="saved-comment">{saved}</p>
      <button
        ref={edit}
        type="button"
        onClick={() => {
          setDraft(saved);
          setMode('Text');
          setOpened(true);
        }}
      >
        Edit comment
      </button>
      {opened && (
        <section
          id="edit-comment"
          className="jira-dialog"
          role="dialog"
          aria-label="Edit Comment"
          style={{ position: 'fixed', insetInlineStart: 100, insetBlockStart: 80, width: 520, background: 'white' }}
        >
          <header className="jira-dialog-heading">
            <h2>Edit Comment</h2>
          </header>
          <div className="jira-dialog-content">
            <form
              id="comment-edit"
              ref={form}
              onSubmit={event => {
                event.preventDefault();
                setSaved(getDraft());
                close();
              }}
            >
              <button type="button" aria-pressed={mode === 'Text'} onClick={() => switchMode('Text')}>
                Text
              </button>
              <button type="button" aria-pressed={mode === 'Visual'} onClick={() => switchMode('Visual')}>
                Visual
              </button>
              {mode === 'Text' ? (
                <textarea
                  id="comment"
                  aria-label="Comment"
                  value={draft}
                  onChange={event => setDraft(event.currentTarget.value)}
                />
              ) : (
                <div className="tox-tinymce">
                  <iframe
                    id="comment_ifr"
                    ref={frame}
                    title="Visual comment"
                    srcDoc="<!doctype html><body contenteditable></body>"
                    onLoad={event => {
                      const body = event.currentTarget.contentDocument?.body;
                      if (body) body.textContent = draft;
                    }}
                  />
                </div>
              )}
              <div className="buttons-container">
                <button type="submit">Save comment</button>
                <button type="button" onClick={close}>
                  Cancel editing
                </button>
              </div>
            </form>
          </div>
        </section>
      )}
    </main>
  );
};

export const mountJiraCommentDialog = (initial: string) => cy.mount(<JiraCommentDialogFixture initial={initial} />);
