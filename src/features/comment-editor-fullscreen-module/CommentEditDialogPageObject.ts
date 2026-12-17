const FORM_SELECTOR = 'form#comment-edit';
const DIALOG_SELECTOR = '#edit-comment, .jira-dialog';
const HEADING_SELECTOR = '.jira-dialog-heading, .jira-dialog-core-heading';
const VISUAL_FRAME_SELECTOR = 'iframe.tox-edit-area__iframe, iframe#comment_ifr';
const POPUP_SELECTOR = '[role="menu"], [role="listbox"], [role="dialog"], .aui-dialog2, .aui-dropdown2';
const EXPANDED = 'data-jh-comment-editor-expanded';
const SCROLL_LOCK = 'data-jh-comment-editor-scroll-lock';

export type CommentEditDialogFullscreenLabels = Readonly<{ expand: string; collapse: string }>;

export interface CommentEditDialogFullscreenHandle {
  /** Stop observing and remove only the enhancement's DOM changes. */
  detach(): void;
}

export interface ICommentEditDialogPageObject {
  attachFullscreen(labels: CommentEditDialogFullscreenLabels): CommentEditDialogFullscreenHandle;
}

type DialogMount = {
  form: HTMLFormElement;
  heading: Element;
  syncVisualFrame(): void;
  detach(): void;
};

/** Observes Jira Server's native Edit Comment dialog for the lifetime of the active issue page. */
export class CommentEditDialogPageObject implements ICommentEditDialogPageObject {
  constructor(private readonly doc: Document) {}

  attachFullscreen(labels: CommentEditDialogFullscreenLabels): CommentEditDialogFullscreenHandle {
    const { body, defaultView } = this.doc;
    if (!defaultView) return { detach: () => undefined };
    let mount: DialogMount | undefined;

    const sync = () => {
      let form: HTMLFormElement | undefined;
      let dialog: HTMLElement | null = null;
      let heading: Element | null = null;
      for (const candidate of Array.from(body.querySelectorAll<HTMLFormElement>(FORM_SELECTOR))) {
        dialog = candidate.closest<HTMLElement>(DIALOG_SELECTOR);
        heading = dialog?.querySelector(HEADING_SELECTOR) ?? null;
        if (dialog && heading && this.isVisible(candidate, defaultView)) {
          form = candidate;
          break;
        }
      }

      if (mount && (mount.form !== form || mount.heading !== heading)) {
        mount.detach();
        mount = undefined;
      }
      if (!mount && form && dialog && heading) mount = this.mount(form, dialog, heading, labels, defaultView);
      mount?.syncVisualFrame();
    };

    const observer = new defaultView.MutationObserver(records => {
      if (
        records.some(({ type, target }) => {
          if (type === 'childList') return true;
          return (
            target instanceof defaultView.Element &&
            (target.matches(DIALOG_SELECTOR) ||
              target.closest(DIALOG_SELECTOR) !== null ||
              target.contains(mount?.form ?? null))
          );
        })
      )
        sync();
    });
    observer.observe(body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
    });
    sync();

    return {
      detach: () => {
        observer.disconnect();
        mount?.detach();
        mount = undefined;
      },
    };
  }

  private isVisible(element: HTMLElement, view: Window): boolean {
    for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
      if (ancestor.hidden || ancestor.getAttribute('aria-hidden') === 'true') return false;
      const { display, visibility } = view.getComputedStyle(ancestor);
      if (display === 'none' || visibility === 'hidden') return false;
    }
    return true;
  }

  private mount(
    form: HTMLFormElement,
    dialog: HTMLElement,
    heading: Element,
    labels: CommentEditDialogFullscreenLabels,
    view: Window & typeof globalThis
  ): DialogMount {
    const button = this.doc.createElement('button');
    button.type = 'button';
    button.className = 'aui-button aui-button-subtle jh-comment-editor-fullscreen-toggle';
    button.textContent = labels.expand;
    heading.classList.add('jh-comment-editor-fullscreen-heading');
    heading.append(button);

    const setExpanded = (expanded: boolean) => {
      dialog.toggleAttribute(EXPANDED, expanded);
      this.doc.body.toggleAttribute(SCROLL_LOCK, expanded);
      button.textContent = expanded ? labels.collapse : labels.expand;
    };
    const toggle = () => setExpanded(!dialog.hasAttribute(EXPANDED));
    const handleEscape = (event: KeyboardEvent, fromVisualFrame: boolean) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !dialog.hasAttribute(EXPANDED)) return;
      if (!dialog.isConnected || !this.isVisible(form, view)) return;
      const { target } = event;
      if (!fromVisualFrame) {
        if (!(target instanceof view.Element) || !dialog.contains(target)) return;
        const popup = target.closest(POPUP_SELECTOR);
        if (popup && popup !== dialog && dialog.contains(popup)) return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      setExpanded(false);
    };
    const onPageKey = (event: KeyboardEvent) => handleEscape(event, false);
    const onVisualKey = (event: KeyboardEvent) => handleEscape(event, true);

    let frame: HTMLIFrameElement | null = null;
    let frameDocument: Document | null = null;
    const syncFrameDocument = () => {
      const next = frame?.contentDocument ?? null;
      if (next === frameDocument) return;
      frameDocument?.removeEventListener('keydown', onVisualKey, true);
      frameDocument = next;
      frameDocument?.addEventListener('keydown', onVisualKey, true);
    };
    const setFrame = (next: HTMLIFrameElement | null) => {
      if (next !== frame) {
        frame?.removeEventListener('load', syncFrameDocument);
        frame = next;
        frame?.addEventListener('load', syncFrameDocument);
      }
      syncFrameDocument();
    };

    button.addEventListener('click', toggle);
    view.addEventListener('keydown', onPageKey, true);
    return {
      form,
      heading,
      syncVisualFrame: () => {
        if (button.parentElement !== heading) heading.append(button);
        setFrame(form.querySelector<HTMLIFrameElement>(VISUAL_FRAME_SELECTOR));
      },
      detach: () => {
        view.removeEventListener('keydown', onPageKey, true);
        setFrame(null);
        button.removeEventListener('click', toggle);
        setExpanded(false);
        button.remove();
        heading.classList.remove('jh-comment-editor-fullscreen-heading');
      },
    };
  }
}
