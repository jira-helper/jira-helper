import type { Container } from 'dioma';
import { Module } from 'src/infrastructure/di/Module';
import { localeProviderToken } from 'src/shared/locale';
import { CommentEditDialogPageObject } from './CommentEditDialogPageObject';
import { CommentEditorFullscreenPageModification } from './CommentEditorFullscreenPageModification';
import { commentEditDialogPageObjectToken, commentEditorFullscreenPageModificationToken } from './tokens';

class CommentEditorFullscreenModule extends Module {
  register(container: Container): void {
    this.lazy(container, commentEditDialogPageObjectToken, () => new CommentEditDialogPageObject(document));
    this.lazy(
      container,
      commentEditorFullscreenPageModificationToken,
      c =>
        new CommentEditorFullscreenPageModification(
          c,
          c.inject(commentEditDialogPageObjectToken),
          c.inject(localeProviderToken)
        )
    );
  }
}

export const commentEditorFullscreenModule = new CommentEditorFullscreenModule();
