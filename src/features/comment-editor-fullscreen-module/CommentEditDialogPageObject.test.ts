import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommentEditDialogPageObject } from './CommentEditDialogPageObject';

const labels = { expand: 'Expand', collapse: 'Collapse' };
const dialogMarkup = `<section id="edit-comment" class="jira-dialog" role="dialog">
  <header class="jira-dialog-heading"><h2>Edit Comment</h2></header>
  <form id="comment-edit"><textarea id="comment">Draft</textarea></form>
</section>`;

function mountDialog() {
  document.body.innerHTML = dialogMarkup;
  return document.querySelector<HTMLElement>('#edit-comment')!;
}

function pressEscape(target: HTMLElement) {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe('CommentEditDialogPageObject', () => {
  let detach: (() => void) | undefined;
  function attach() {
    detach = new CommentEditDialogPageObject(document).attachFullscreen(labels).detach;
  }
  afterEach(() => {
    detach?.();
    detach = undefined;
    document.body.replaceChildren();
  });

  it('resizes the same dialog without replacing its editor or changing its draft', () => {
    const dialog = mountDialog();
    const textarea = dialog.querySelector('textarea')!;
    textarea.value = 'Changed draft';
    attach();
    const toggle = dialog.querySelector('button')!;
    expect(toggle.type).toBe('button');
    expect(toggle.textContent).toBe('Expand');

    toggle.click();
    expect(toggle.textContent).toBe('Collapse');
    toggle.click();

    expect(toggle.textContent).toBe('Expand');
    expect(dialog.querySelector('textarea')).toBe(textarea);
    expect(textarea.value).toBe('Changed draft');
  });

  it('discovers a dialog inserted after attachment and adds just one button', async () => {
    attach();
    const dialog = mountDialog();
    await vi.waitFor(() => expect(dialog.querySelector('button')?.textContent).toBe('Expand'));
    dialog.querySelector('textarea')!.after(document.createElement('span'));
    await Promise.resolve();
    expect(dialog.querySelectorAll('button')).toHaveLength(1);
  });

  it('ignores add-comment and transition forms', () => {
    const dialog = mountDialog();
    dialog.querySelector('form')!.id = 'addcomment';
    attach();
    expect(dialog.querySelector('button')).toBeNull();
  });

  it('consumes Escape only while expanded and lets Jira receive the next Escape', () => {
    const dialog = mountDialog();
    attach();
    const textarea = dialog.querySelector('textarea')!;
    const nativeListener = vi.fn();
    dialog.addEventListener('keydown', nativeListener);
    const toggle = dialog.querySelector('button')!;
    toggle.click();

    expect(pressEscape(textarea).defaultPrevented).toBe(true);
    expect(toggle.textContent).toBe('Expand');
    expect(nativeListener).not.toHaveBeenCalled();
    expect(pressEscape(textarea).defaultPrevented).toBe(false);
    expect(nativeListener).toHaveBeenCalledOnce();
  });

  it('does not consume Escape inside a native popup', () => {
    const dialog = mountDialog();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    dialog.append(menu);
    attach();
    const toggle = dialog.querySelector('button')!;
    toggle.click();

    expect(pressEscape(menu).defaultPrevented).toBe(false);
    expect(toggle.textContent).toBe('Collapse');
  });

  it('consumes Escape inside a replacement Visual iframe', async () => {
    const dialog = mountDialog();
    const form = dialog.querySelector('form')!;
    const first = document.createElement('iframe');
    first.className = 'tox-edit-area__iframe';
    form.append(first);
    attach();
    const toggle = dialog.querySelector('button')!;
    toggle.click();
    const replacement = first.cloneNode() as HTMLIFrameElement;
    first.replaceWith(replacement);
    await vi.waitFor(() => {
      const editor = replacement.contentDocument?.body;
      expect(editor).toBeTruthy();
      expect(pressEscape(editor!).defaultPrevented).toBe(true);
    });
    expect(toggle.textContent).toBe('Expand');
  });

  it('cleans up a hidden dialog before Jira reuses the same element', async () => {
    const dialog = mountDialog();
    attach();
    dialog.querySelector('button')!.click();
    dialog.hidden = true;
    await vi.waitFor(() => expect(dialog.querySelector('button')).toBeNull());
    expect(document.body.hasAttribute('data-jh-comment-editor-scroll-lock')).toBe(false);

    dialog.hidden = false;
    await vi.waitFor(() => expect(dialog.querySelector('button')?.textContent).toBe('Expand'));
  });

  it('detaches idempotently without undoing Jira-owned body styles', () => {
    const dialog = mountDialog();
    document.body.style.overflow = 'scroll';
    attach();
    dialog.querySelector('button')!.click();
    detach?.();
    detach?.();

    expect(dialog.querySelector('button')).toBeNull();
    expect(document.body.hasAttribute('data-jh-comment-editor-scroll-lock')).toBe(false);
    expect(document.body.style.overflow).toBe('scroll');
    expect(pressEscape(dialog.querySelector('textarea')!).defaultPrevented).toBe(false);
    document.body.removeAttribute('style');
  });
});
