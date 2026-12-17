import type { Container } from 'dioma';
import type { ILocaleProvider } from 'src/shared/locale';
import { PageModification } from 'src/infrastructure/page-modification/PageModification';
import type { CommentEditDialogFullscreenHandle, ICommentEditDialogPageObject } from './CommentEditDialogPageObject';
import { fullscreenTexts } from './texts';
import './fullscreen.css';

export class CommentEditorFullscreenPageModification extends PageModification {
  private session?: CommentEditDialogFullscreenHandle;

  constructor(
    container: Container,
    private readonly pageObject: ICommentEditDialogPageObject,
    private readonly locale: ILocaleProvider
  ) {
    super(container);
  }

  override getModificationId(): string {
    return 'comment-editor-fullscreen';
  }

  override apply(): void {
    if (this.session) return;
    const language = this.locale.getJiraLocale()?.split(/[-_]/)[0] === 'ru' ? 'ru' : 'en';
    const session = this.pageObject.attachFullscreen(fullscreenTexts[language]);
    this.session = session;
    this.sideEffects.push(() => {
      session.detach();
      this.session = undefined;
    });
  }
}
