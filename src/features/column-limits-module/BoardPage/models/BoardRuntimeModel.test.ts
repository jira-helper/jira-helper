import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BoardRuntimeModel } from './BoardRuntimeModel';
import type { PropertyModel } from '../../property/PropertyModel';
import type { IBoardPagePageObject } from 'src/infrastructure/page-objects/BoardPage';
import type { Logger } from 'src/infrastructure/logging/Logger';
import type { WipLimitsProperty } from '../../types';

describe('BoardRuntimeModel', () => {
  let mockPropertyModel: PropertyModel;
  let mockPageObject: IBoardPagePageObject;
  let mockLogger: Logger;

  beforeEach(() => {
    mockPropertyModel = {
      data: {},
    } as unknown as PropertyModel;

    mockPageObject = {
      getOrderedColumnIds: vi.fn(() => ['col1', 'col2', 'col3']),
      getColumnHeaderElement: vi.fn(() => document.createElement('div')),
      getSwimlaneIds: vi.fn(() => []),
      getIssueCountInColumn: vi.fn((columnId: string) => {
        if (columnId === 'col1') return 2;
        if (columnId === 'col2') return 3;
        if (columnId === 'col3') return 1;
        return 0;
      }),
      styleColumnHeader: vi.fn(),
      resetColumnHeaderStyles: vi.fn(),
      insertColumnHeaderHtml: vi.fn(),
      removeColumnHeaderElements: vi.fn(),
      highlightColumnCells: vi.fn(),
      resetColumnCellStyles: vi.fn(),
    } as unknown as IBoardPagePageObject;

    mockLogger = {
      getPrefixedLog: vi.fn(() => vi.fn()),
    } as unknown as Logger;
  });

  const modelWithData = (data: WipLimitsProperty) => {
    (mockPropertyModel as { data: WipLimitsProperty }).data = data;
    return new BoardRuntimeModel(mockPropertyModel, mockPageObject, mockLogger);
  };

  describe('calculateStats', () => {
    it('should calculate stats for a single group', () => {
      const model = modelWithData({
        'Group 1': {
          columns: ['col1', 'col2'],
          max: 5,
          customHexColor: '#ff5630',
        },
      });
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(stats).toHaveLength(1);
      expect(stats[0]).toEqual({
        groupId: 'Group 1',
        groupName: 'Group 1',
        columns: ['col1', 'col2'],
        currentCount: 5,
        limit: 5,
        isOverLimit: false,
        color: '#ff5630',
        ignoredSwimlanes: [],
      });

      expect(mockPageObject.getIssueCountInColumn).toHaveBeenCalledWith('col1', {
        ignoredSwimlanes: [],
        includedIssueTypes: undefined,
        cssFilter: '',
      });
      expect(mockPageObject.getIssueCountInColumn).toHaveBeenCalledWith('col2', {
        ignoredSwimlanes: [],
        includedIssueTypes: undefined,
        cssFilter: '',
      });
      expect(model.groupStats).toEqual(stats);
    });

    it('should detect when group exceeds limit', () => {
      const model = modelWithData({
        'Group 1': {
          columns: ['col1', 'col2'],
          max: 3,
        },
      });
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(stats[0].isOverLimit).toBe(true);
      expect(stats[0].currentCount).toBe(5);
      expect(stats[0].limit).toBe(3);
    });

    it('should generate color when customHexColor is not provided', () => {
      const model = modelWithData({
        'My Group': {
          columns: ['col1'],
          max: 10,
        },
      });
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(stats[0].color).toBeTruthy();
      expect(stats[0].color).not.toBe('');
      expect(typeof stats[0].color).toBe('string');
      expect(stats[0].color.startsWith('#')).toBe(true);
    });

    it('should filter by per-group swimlanes and include ignoredSwimlanes in stats', () => {
      vi.mocked(mockPageObject.getSwimlaneIds).mockReturnValue(['sw1', 'sw2', 'sw3']);

      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
          swimlanes: [{ id: 'sw1', name: 'Frontend' }],
        },
      });
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(mockPageObject.getIssueCountInColumn).toHaveBeenCalledWith('col1', {
        ignoredSwimlanes: ['sw2', 'sw3'],
        includedIssueTypes: undefined,
        cssFilter: '',
      });
      expect(stats[0].ignoredSwimlanes).toEqual(['sw2', 'sw3']);
    });

    it('should ignore saved per-group swimlanes when the board is not on custom swimlanes', () => {
      vi.mocked(mockPageObject.getSwimlaneIds).mockReturnValue(['sw1', 'sw2', 'sw3']);

      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
          swimlanes: [{ id: 'sw1', name: 'Frontend' }],
        },
      });
      model.setSwimlanesActive(false);
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(mockPageObject.getIssueCountInColumn).toHaveBeenCalledWith('col1', {
        ignoredSwimlanes: [],
        includedIssueTypes: undefined,
        cssFilter: '',
      });
      expect(stats[0].ignoredSwimlanes).toEqual([]);
    });

    it('reset restores active swimlane filtering', () => {
      vi.mocked(mockPageObject.getSwimlaneIds).mockReturnValue(['sw1', 'sw2', 'sw3']);

      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
          swimlanes: [{ id: 'sw1', name: 'Frontend' }],
        },
      });
      model.setSwimlanesActive(false);
      model.reset();
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(stats[0].ignoredSwimlanes).toEqual(['sw2', 'sw3']);
    });

    it('should count all swimlanes when group.swimlanes is empty', () => {
      vi.mocked(mockPageObject.getSwimlaneIds).mockReturnValue(['sw1', 'sw2', 'sw3']);

      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
          swimlanes: [],
        },
      });
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(mockPageObject.getIssueCountInColumn).toHaveBeenCalledWith('col1', {
        ignoredSwimlanes: [],
        includedIssueTypes: undefined,
        cssFilter: '',
      });
      expect(stats[0].ignoredSwimlanes).toEqual([]);
    });

    it('should count all swimlanes when group.swimlanes is undefined', () => {
      vi.mocked(mockPageObject.getSwimlaneIds).mockReturnValue(['sw1', 'sw2', 'sw3']);

      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
        },
      });
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(mockPageObject.getIssueCountInColumn).toHaveBeenCalledWith('col1', {
        ignoredSwimlanes: [],
        includedIssueTypes: undefined,
        cssFilter: '',
      });
      expect(stats[0].ignoredSwimlanes).toEqual([]);
    });

    it('should filter by included issue types', () => {
      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
          includedIssueTypes: ['Task', 'Bug'],
        },
      });
      model.cssNotIssueSubTask = '';

      model.calculateStats();

      expect(mockPageObject.getIssueCountInColumn).toHaveBeenCalledWith('col1', {
        ignoredSwimlanes: [],
        includedIssueTypes: ['Task', 'Bug'],
        cssFilter: '',
      });
    });

    it('should use cssNotIssueSubTask as cssFilter', () => {
      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
        },
      });
      model.setCssNotIssueSubTask(':not(.ghx-subtask)');

      model.calculateStats();

      expect(mockPageObject.getIssueCountInColumn).toHaveBeenCalledWith('col1', {
        ignoredSwimlanes: [],
        includedIssueTypes: undefined,
        cssFilter: ':not(.ghx-subtask)',
      });
    });

    it('should skip groups without columns or max', () => {
      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
        },
        'Group 2': {
          columns: [],
          max: 5,
        },
        'Group 3': {
          columns: ['col2'],
        },
        'Group 4': {
          columns: ['col3'],
          max: 3,
        },
      });
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(stats).toHaveLength(2);
      expect(stats.find(s => s.groupId === 'Group 1')).toBeTruthy();
      expect(stats.find(s => s.groupId === 'Group 4')).toBeTruthy();
      expect(stats.find(s => s.groupId === 'Group 2')).toBeFalsy();
      expect(stats.find(s => s.groupId === 'Group 3')).toBeFalsy();
    });

    it('should calculate stats for multiple groups', () => {
      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
          customHexColor: '#ff0000',
        },
        'Group 2': {
          columns: ['col2', 'col3'],
          max: 5,
          customHexColor: '#00ff00',
        },
      });
      model.cssNotIssueSubTask = '';

      const stats = model.calculateStats();

      expect(stats).toHaveLength(2);
      expect(stats[0].groupId).toBe('Group 1');
      expect(stats[0].currentCount).toBe(2);
      expect(stats[0].color).toBe('#ff0000');

      expect(stats[1].groupId).toBe('Group 2');
      expect(stats[1].currentCount).toBe(4);
      expect(stats[1].color).toBe('#00ff00');
    });
  });

  describe('applyColumnHeaderStyles', () => {
    it('preserves server column header rendering by default', () => {
      vi.mocked(mockPageObject.getOrderedColumnIds).mockReturnValue(['col1', 'col2', 'col3', 'col4']);
      const model = modelWithData({});
      model.groupStats = [
        {
          groupId: 'G1',
          groupName: 'G1',
          columns: ['col1', 'col2', 'col3'],
          currentCount: 3,
          limit: 5,
          isOverLimit: false,
          color: '#abc',
          ignoredSwimlanes: [],
        },
      ];

      model.applyColumnHeaderStyles();

      expect(mockPageObject.styleColumnHeader).toHaveBeenCalledWith(
        'col1',
        expect.objectContaining({
          backgroundColor: '#deebff',
          borderTop: '4px solid #abc',
          borderTopLeftRadius: '10px',
        }),
        []
      );
      expect(mockPageObject.styleColumnHeader).toHaveBeenCalledWith(
        'col2',
        expect.objectContaining({
          backgroundColor: '#deebff',
          borderTop: '4px solid #abc',
        }),
        []
      );
      expect(mockPageObject.styleColumnHeader).toHaveBeenCalledWith(
        'col3',
        expect.objectContaining({
          backgroundColor: '#deebff',
          borderTop: '4px solid #abc',
          borderTopRightRadius: '10px',
        }),
        []
      );

      const styledHeaders = vi.mocked(mockPageObject.styleColumnHeader).mock.calls.map(([, styles]) => styles);
      expect(styledHeaders).toEqual(expect.not.arrayContaining([expect.objectContaining({ paddingTop: '18px' })]));
      expect(styledHeaders).toEqual(expect.not.arrayContaining([expect.objectContaining({ position: 'relative' })]));
      expect(styledHeaders[1]).not.toHaveProperty('borderTopLeftRadius');
      expect(styledHeaders[1]).not.toHaveProperty('borderTopRightRadius');
    });

    it('uses Cloud-specific column header rendering with opaque theme-aware background', () => {
      mockPageObject.columnHeaderRenderMode = 'cloud';
      vi.mocked(mockPageObject.getOrderedColumnIds).mockReturnValue(['col1', 'col2', 'col3']);
      const model = modelWithData({});
      model.groupStats = [
        {
          groupId: 'G1',
          groupName: 'G1',
          columns: ['col1', 'col2', 'col3'],
          currentCount: 3,
          limit: 5,
          isOverLimit: false,
          color: '#abc',
          ignoredSwimlanes: [],
        },
      ];

      model.applyColumnHeaderStyles();

      const styledHeaders = vi.mocked(mockPageObject.styleColumnHeader).mock.calls.map(([, styles]) => styles);

      expect(styledHeaders).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            backgroundColor: 'color-mix(in srgb, #abc 28%, var(--ds-surface-raised, var(--ds-surface, #ffffff)))',
            zIndex: '20',
          }),
        ])
      );
      expect(styledHeaders).toEqual(expect.not.arrayContaining([expect.objectContaining({ position: 'relative' })]));
      expect(styledHeaders).toEqual(expect.not.arrayContaining([expect.objectContaining({ paddingTop: '18px' })]));
      expect(styledHeaders).toEqual(
        expect.not.arrayContaining([expect.objectContaining({ borderTop: expect.any(String) })])
      );
      expect(styledHeaders).toEqual(
        expect.not.arrayContaining([expect.objectContaining({ boxShadow: expect.any(String) })])
      );
      expect(styledHeaders).toEqual(
        expect.not.arrayContaining([expect.objectContaining({ outline: expect.any(String) })])
      );
      expect(styledHeaders).toEqual(
        expect.not.arrayContaining([expect.objectContaining({ backgroundColor: '#deebff' })])
      );
      expect(mockPageObject.insertColumnHeaderHtml).toHaveBeenCalledWith(
        'col1',
        expect.stringContaining('data-column-limits-stripe'),
        []
      );
      expect(mockPageObject.insertColumnHeaderHtml).toHaveBeenCalledWith(
        'col1',
        expect.stringContaining('background:#abc'),
        []
      );
      expect(mockPageObject.removeColumnHeaderElements).toHaveBeenCalledWith('col1', '[data-column-limits-stripe]');
    });

    it('paints Cloud headers without a WIP group opaque so Jira sticky overlay does not stay translucent', () => {
      mockPageObject.columnHeaderRenderMode = 'cloud';
      vi.mocked(mockPageObject.getOrderedColumnIds).mockReturnValue(['col1', 'col2', 'col3']);
      const model = modelWithData({});
      model.groupStats = [
        {
          groupId: 'G1',
          groupName: 'G1',
          columns: ['col1'],
          currentCount: 1,
          limit: 5,
          isOverLimit: false,
          color: '#abc',
          ignoredSwimlanes: [],
        },
      ];

      model.applyColumnHeaderStyles();

      expect(mockPageObject.styleColumnHeader).toHaveBeenCalledWith(
        'col2',
        expect.objectContaining({
          backgroundColor: 'var(--ds-surface-raised, var(--ds-surface, #ffffff))',
          zIndex: '20',
        })
      );
      expect(mockPageObject.styleColumnHeader).toHaveBeenCalledWith(
        'col3',
        expect.objectContaining({
          backgroundColor: 'var(--ds-surface-raised, var(--ds-surface, #ffffff))',
          zIndex: '20',
        })
      );
      expect(mockPageObject.insertColumnHeaderHtml).not.toHaveBeenCalledWith(
        'col2',
        expect.stringContaining('data-column-limits-stripe'),
        expect.anything()
      );
      expect(mockPageObject.insertColumnHeaderHtml).not.toHaveBeenCalledWith(
        'col3',
        expect.stringContaining('data-column-limits-stripe'),
        expect.anything()
      );
    });

    it('should style column headers for grouped columns via pageObject', () => {
      const model = modelWithData({
        G1: {
          columns: ['col1', 'col2'],
          max: 5,
          customHexColor: '#abc',
        },
      });
      model.groupStats = [
        {
          groupId: 'G1',
          groupName: 'G1',
          columns: ['col1', 'col2'],
          currentCount: 1,
          limit: 5,
          isOverLimit: false,
          color: '#abc',
          ignoredSwimlanes: [],
        },
      ];

      model.applyColumnHeaderStyles();

      expect(mockPageObject.resetColumnHeaderStyles).toHaveBeenCalledWith('col1');
      expect(mockPageObject.resetColumnHeaderStyles).toHaveBeenCalledWith('col2');
      expect(mockPageObject.resetColumnHeaderStyles).toHaveBeenCalledWith('col3');
      expect(mockPageObject.styleColumnHeader).toHaveBeenCalled();
      expect(mockPageObject.getOrderedColumnIds).toHaveBeenCalled();
    });

    it('resets every board column header before styling so removed group columns lose decoration', () => {
      const model = modelWithData({
        G1: {
          columns: ['col1'],
          max: 5,
          customHexColor: '#abc',
        },
      });
      model.groupStats = [
        {
          groupId: 'G1',
          groupName: 'G1',
          columns: ['col1'],
          currentCount: 1,
          limit: 5,
          isOverLimit: false,
          color: '#abc',
          ignoredSwimlanes: [],
        },
      ];

      model.applyColumnHeaderStyles();

      const resetCalls = vi.mocked(mockPageObject.resetColumnHeaderStyles).mock.calls.map(([id]) => id);
      expect(resetCalls).toEqual(['col1', 'col2', 'col3']);

      const firstResetOrder = vi.mocked(mockPageObject.resetColumnHeaderStyles).mock.invocationCallOrder[0];
      const firstStyleOrder = vi.mocked(mockPageObject.styleColumnHeader).mock.invocationCallOrder[0];
      expect(firstResetOrder).toBeLessThan(firstStyleOrder);
    });

    it('paints Cloud opaque base on grouped columns so ignored swimlanes are not left translucent after reset', () => {
      mockPageObject.columnHeaderRenderMode = 'cloud';
      vi.mocked(mockPageObject.getOrderedColumnIds).mockReturnValue(['col1']);
      const model = modelWithData({});
      model.groupStats = [
        {
          groupId: 'G1',
          groupName: 'G1',
          columns: ['col1'],
          currentCount: 1,
          limit: 5,
          isOverLimit: false,
          color: '#abc',
          ignoredSwimlanes: ['sw-skip'],
        },
      ];

      model.applyColumnHeaderStyles();

      expect(mockPageObject.styleColumnHeader).toHaveBeenCalledWith(
        'col1',
        expect.objectContaining({
          backgroundColor: 'var(--ds-surface-raised, var(--ds-surface, #ffffff))',
          zIndex: '20',
        })
      );
      expect(mockPageObject.styleColumnHeader).toHaveBeenCalledWith(
        'col1',
        expect.objectContaining({
          backgroundColor: expect.stringContaining('color-mix'),
        }),
        ['sw-skip']
      );
    });

    it('passes ignoredSwimlanes as excluded ids to styleColumnHeader', () => {
      vi.mocked(mockPageObject.getOrderedColumnIds).mockReturnValue(['col1', 'col2']);
      const model = modelWithData({});
      model.groupStats = [
        {
          groupId: 'G1',
          groupName: 'G1',
          columns: ['col1', 'col2'],
          currentCount: 3,
          limit: 5,
          isOverLimit: false,
          color: '#abc',
          ignoredSwimlanes: ['sw-skip', 'sw-other'],
        },
      ];

      model.applyColumnHeaderStyles();

      expect(mockPageObject.styleColumnHeader).toHaveBeenCalledWith(
        'col1',
        expect.objectContaining({ borderTop: '4px solid #abc' }),
        ['sw-skip', 'sw-other']
      );
      expect(mockPageObject.styleColumnHeader).toHaveBeenCalledWith(
        'col2',
        expect.objectContaining({ borderTop: '4px solid #abc' }),
        ['sw-skip', 'sw-other']
      );
    });
  });

  describe('applyLimitIndicators', () => {
    it('keeps separate badge placement styles for server and Cloud renderers', () => {
      const css = readFileSync(resolve(__dirname, '../styles.module.css'), 'utf8');

      expect(css).toContain('.limitColumnBadge {');
      expect(css).toContain('top: -24%');
      expect(css).toContain('.limitColumnBadgeCloud {');
      expect(css).toContain('top: 8px');
      expect(css).toContain('right: 12px');
      expect(css).toContain('z-index: 1000000');
      expect(css).toContain('.limitColumnBadgeCloud .limitColumnBadge__hint');
      expect(css).toContain('top: calc(100% + 6px)');
      expect(css).toContain('z-index: 2147483647');
    });

    it('allows the column limit tooltip text to wrap in Cloud', () => {
      const css = readFileSync(resolve(__dirname, '../styles.module.css'), 'utf8');

      expect(css).toContain('width: 240px');
      expect(css).toContain('white-space: normal');
      expect(css).toContain('overflow-wrap: anywhere');
    });

    it('should reset cells and badges, then highlight and insert badge for over-limit group', () => {
      vi.mocked(mockPageObject.getOrderedColumnIds).mockReturnValue(['col1', 'col2']);

      const model = modelWithData({});
      model.groupStats = [
        {
          groupId: 'G1',
          groupName: 'G1',
          columns: ['col1', 'col2'],
          currentCount: 10,
          limit: 5,
          isOverLimit: true,
          color: '#f00',
          ignoredSwimlanes: ['sw-skip'],
        },
      ];

      model.applyLimitIndicators();

      expect(mockPageObject.removeColumnHeaderElements).toHaveBeenCalledWith('col1', '[data-column-limits-badge]');
      expect(mockPageObject.removeColumnHeaderElements).toHaveBeenCalledWith('col2', '[data-column-limits-badge]');
      expect(mockPageObject.resetColumnCellStyles).toHaveBeenCalledWith('col1');
      expect(mockPageObject.resetColumnCellStyles).toHaveBeenCalledWith('col2');

      expect(mockPageObject.highlightColumnCells).toHaveBeenCalledWith('col1', '#de350b', ['sw-skip']);
      expect(mockPageObject.highlightColumnCells).toHaveBeenCalledWith('col2', '#de350b', ['sw-skip']);

      expect(mockPageObject.insertColumnHeaderHtml).toHaveBeenCalled();
      const htmlCall = vi.mocked(mockPageObject.insertColumnHeaderHtml).mock.calls.find(([id]) => id === 'col1');
      expect(htmlCall).toBeDefined();
      expect(htmlCall![1]).toContain('10/5');
      expect(htmlCall![1]).toContain('data-column-limits-badge="true"');
      expect(htmlCall![2]).toEqual(['sw-skip']);
    });

    it('uses Cloud-specific badge class and color style only on Cloud boards', () => {
      mockPageObject.columnHeaderRenderMode = 'cloud';
      vi.mocked(mockPageObject.getOrderedColumnIds).mockReturnValue(['col1']);
      const model = modelWithData({});
      model.groupStats = [
        {
          groupId: 'G1',
          groupName: 'G1',
          columns: ['col1'],
          currentCount: 10,
          limit: 5,
          isOverLimit: false,
          color: '#f00',
          ignoredSwimlanes: [],
        },
      ];

      model.applyLimitIndicators();

      const htmlCall = vi.mocked(mockPageObject.insertColumnHeaderHtml).mock.calls.find(([id]) => id === 'col1');

      expect(htmlCall?.[1]).toContain('data-column-limits-badge="true"');
      expect(htmlCall?.[1]).toContain('--column-limit-color: #f00');
      expect(htmlCall?.[1]).toContain('Cloud');
    });
  });

  describe('apply', () => {
    it('should run calculateStats then apply styles and indicators', () => {
      const model = modelWithData({
        'Group 1': {
          columns: ['col1'],
          max: 10,
        },
      });
      model.cssNotIssueSubTask = '';
      const spyCalc = vi.spyOn(model, 'calculateStats');
      const spyHeaders = vi.spyOn(model, 'applyColumnHeaderStyles');
      const spyLimits = vi.spyOn(model, 'applyLimitIndicators');

      model.apply();

      expect(spyCalc).toHaveBeenCalledBefore(spyHeaders);
      expect(spyHeaders).toHaveBeenCalledBefore(spyLimits);
    });
  });

  describe('setCssNotIssueSubTask and reset', () => {
    it('setCssNotIssueSubTask should update state', () => {
      const model = modelWithData({});
      model.setCssNotIssueSubTask('.x');
      expect(model.cssNotIssueSubTask).toBe('.x');
    });

    it('reset should clear groupStats and cssNotIssueSubTask', () => {
      const model = modelWithData({});
      model.groupStats = [
        {
          groupId: 'g',
          groupName: 'g',
          columns: [],
          currentCount: 0,
          limit: 1,
          isOverLimit: false,
          color: '#fff',
          ignoredSwimlanes: [],
        },
      ];
      model.setCssNotIssueSubTask(':not(.sub)');
      model.reset();

      expect(model.groupStats).toEqual([]);
      expect(model.cssNotIssueSubTask).toBe('');
    });
  });
});
