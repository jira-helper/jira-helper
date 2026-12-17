import { Token } from 'dioma';
import type { ICommentEditDialogPageObject } from './CommentEditDialogPageObject';
import type { CommentEditorFullscreenPageModification } from './CommentEditorFullscreenPageModification';

/** DOM adapter; observations exist only while the issue modification is active. */
export const commentEditDialogPageObjectToken = new Token<ICommentEditDialogPageObject>(
  'comment-editor-fullscreen/pageObject'
);

/** Server issue-page lifecycle entry, consumed by the Server content bootstrap. */
export const commentEditorFullscreenPageModificationToken = new Token<CommentEditorFullscreenPageModification>(
  'comment-editor-fullscreen/pageModification'
);
