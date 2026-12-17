import { Container } from 'dioma';
import { describe, expect, it, vi } from 'vitest';
import { MockLocaleProvider } from 'src/shared/locale';
import { CommentEditorFullscreenPageModification } from './CommentEditorFullscreenPageModification';

describe('CommentEditorFullscreenPageModification', () => {
  it('starts once per route activation, passes localized labels and detaches on clear', () => {
    const detach = vi.fn();
    const attachFullscreen = vi.fn(() => ({ detach }));
    const modification = new CommentEditorFullscreenPageModification(
      new Container(),
      { attachFullscreen },
      new MockLocaleProvider('ru')
    );
    modification.apply();
    modification.apply();
    expect(attachFullscreen).toHaveBeenCalledExactlyOnceWith({ expand: 'Развернуть', collapse: 'Свернуть' });

    modification.clear();
    modification.clear();
    expect(detach).toHaveBeenCalledOnce();

    modification.apply();
    expect(attachFullscreen).toHaveBeenCalledTimes(2);
    modification.clear();
  });
});
