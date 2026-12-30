/**
 * @module BoardRuntimeModel
 *
 * Runtime stats and board styling for column WIP limits.
 * DOM only via IBoardPagePageObject; counting uses getIssueCountInColumn.
 */
import type { GroupStats } from './types';
import type { PropertyModel } from '../../property/PropertyModel';
import type { IBoardPagePageObject } from 'src/infrastructure/page-objects/BoardPage';
import type { Logger } from 'src/infrastructure/logging/Logger';
import { findGroupByColumnId, generateColorByFirstChars } from '../../shared/utils';
import styles from '../styles.module.css';

const HEADER_GROUP_BG = '#deebff';
const CLOUD_HEADER_BG = 'var(--ds-surface-raised, var(--ds-surface, #ffffff))';
const OVER_LIMIT_CELL_BG = '#de350b'; // darker than person-WIP card `#ff5630` so column vs card stay distinct

export class BoardRuntimeModel {
  groupStats: GroupStats[] = [];

  cssNotIssueSubTask: string = '';

  private swimlanesActive: boolean = true;

  constructor(
    private propertyModel: PropertyModel,
    private pageObject: IBoardPagePageObject,
    private logger: Logger
  ) {}

  apply(): void {
    const log = this.logger.getPrefixedLog('BoardRuntimeModel.apply');
    this.calculateStats();
    this.applyColumnHeaderStyles();
    this.applyLimitIndicators();
    log(`Applied (${this.groupStats.length} groups)`);
  }

  calculateStats(): GroupStats[] {
    const propertyData = this.propertyModel.data;
    const allSwimlaneIds = this.pageObject.getSwimlaneIds();
    const stats: GroupStats[] = [];

    Object.entries(propertyData).forEach(([groupName, group]) => {
      const { columns, max, customHexColor, includedIssueTypes, swimlanes } = group;
      if (!columns || columns.length === 0 || !max) return;

      const groupSwimlaneIds = this.swimlanesActive ? (swimlanes?.map(s => s.id) ?? []) : [];
      const ignoredSwimlanes =
        groupSwimlaneIds.length === 0 ? [] : allSwimlaneIds.filter(id => !groupSwimlaneIds.includes(id));

      const currentCount = columns.reduce(
        (acc, columnId) =>
          acc +
          this.pageObject.getIssueCountInColumn(columnId, {
            ignoredSwimlanes,
            includedIssueTypes,
            cssFilter: this.cssNotIssueSubTask,
          }),
        0
      );

      stats.push({
        groupId: groupName,
        groupName,
        columns,
        currentCount,
        limit: max,
        isOverLimit: currentCount > max,
        color: customHexColor || generateColorByFirstChars(groupName),
        ignoredSwimlanes,
      });
    });

    this.groupStats = stats;
    return stats;
  }

  applyColumnHeaderStyles(): void {
    const boardGroups: Record<string, { columns: string[]; customHexColor?: string; ignoredSwimlanes: string[] }> = {};
    this.groupStats.forEach(stat => {
      boardGroups[stat.groupId] = {
        columns: stat.columns,
        customHexColor: stat.color,
        ignoredSwimlanes: stat.ignoredSwimlanes,
      };
    });

    const columnsInOrder = this.pageObject.getOrderedColumnIds();

    columnsInOrder.forEach(columnId => {
      this.pageObject.resetColumnHeaderStyles(columnId);
      this.pageObject.removeColumnHeaderElements(columnId, '[data-column-limits-stripe]');
    });

    columnsInOrder.forEach((columnId, index) => {
      const { name, value } = findGroupByColumnId(columnId, boardGroups);
      const isCloudHeader = this.pageObject.columnHeaderRenderMode === 'cloud';
      // Reset cleared every header, then group paint skips ignored swimlanes.
      // Restore an opaque Cloud surface on all columns first so excluded
      // swimlanes (and columns without a group) are not left translucent.
      if (isCloudHeader) {
        this.pageObject.styleColumnHeader(columnId, {
          backgroundColor: CLOUD_HEADER_BG,
          zIndex: '20',
        });
      }
      if (!name || !value?.length) {
        return;
      }

      const leftCol = index > 0 ? columnsInOrder[index - 1] : undefined;
      const rightCol = index < columnsInOrder.length - 1 ? columnsInOrder[index + 1] : undefined;
      const columnByLeft = leftCol !== undefined ? findGroupByColumnId(leftCol, boardGroups) : {};
      const columnByRight = rightCol !== undefined ? findGroupByColumnId(rightCol, boardGroups) : {};

      const groupColor = boardGroups[name].customHexColor;
      const excludedSwimlaneIds = boardGroups[name].ignoredSwimlanes;
      if (!groupColor) return;

      const isGroupStart = columnByLeft.name !== name;
      const isGroupEnd = columnByRight.name !== name;
      // Cloud: opaque fill + absolute top stripe (paints above header children, no layout growth).
      // Do not set position: relative (breaks Jira sticky wrappers; sticky is already a containing block).
      const headerStyles: Partial<CSSStyleDeclaration> = isCloudHeader
        ? {
            // Opaque sticky fill + light group tint (readable without padding/border growth).
            backgroundColor: `color-mix(in srgb, ${groupColor} 28%, ${CLOUD_HEADER_BG})`,
            // Above neighboring board chrome so badge tooltips are not covered.
            zIndex: '20',
          }
        : {
            backgroundColor: HEADER_GROUP_BG,
            borderTop: `4px solid ${groupColor}`,
          };

      if (!isCloudHeader && isGroupStart) {
        headerStyles.borderTopLeftRadius = '10px';
      }
      if (!isCloudHeader && isGroupEnd) {
        headerStyles.borderTopRightRadius = '10px';
      }

      this.pageObject.styleColumnHeader(columnId, headerStyles, excludedSwimlaneIds);

      if (isCloudHeader) {
        const radiusLeft = isGroupStart ? '10px' : '0';
        const radiusRight = isGroupEnd ? '10px' : '0';
        const stripeHtml = `<div data-column-limits-stripe="true" style="position:absolute;top:0;left:0;right:0;height:4px;background:${groupColor};z-index:999999;pointer-events:none;border-top-left-radius:${radiusLeft};border-top-right-radius:${radiusRight}"></div>`;
        this.pageObject.insertColumnHeaderHtml(columnId, stripeHtml, excludedSwimlaneIds);
      }
    });
  }

  applyLimitIndicators(): void {
    const columnsInOrder = this.pageObject.getOrderedColumnIds();

    columnsInOrder.forEach(columnId => {
      this.pageObject.removeColumnHeaderElements(columnId, '[data-column-limits-badge]');
      this.pageObject.resetColumnCellStyles(columnId);
    });

    this.groupStats.forEach(stat => {
      if (stat.isOverLimit) {
        stat.columns.forEach(columnId => {
          this.pageObject.highlightColumnCells(columnId, OVER_LIMIT_CELL_BG, stat.ignoredSwimlanes);
        });
      }

      const columnIndices = stat.columns.map(columnId => columnsInOrder.indexOf(columnId)).filter(i => i !== -1);

      if (columnIndices.length === 0) return;

      const leftTailColumnIndex = Math.min(...columnIndices);
      const leftTailColumnId = columnsInOrder[leftTailColumnIndex];
      if (!leftTailColumnId) return;

      const isCloudHeader = this.pageObject.columnHeaderRenderMode === 'cloud';
      const badgeClass = isCloudHeader
        ? (styles.limitColumnBadgeCloud ?? 'limitColumnBadgeCloud')
        : (styles.limitColumnBadge ?? 'limitColumnBadge');
      const hintClass = styles.limitColumnBadge__hint ?? 'limitColumnBadge__hint';
      const badgeStyle = isCloudHeader ? ` style="--column-limit-color: ${stat.color}"` : '';
      const badgeHtml = `
          <span class="${badgeClass}" data-column-limits-badge="true"${badgeStyle}>
            ${stat.currentCount}/${stat.limit}
            <span class="${hintClass}">Issues per group / Max number of issues per group</span>
          </span>`;
      this.pageObject.insertColumnHeaderHtml(leftTailColumnId, badgeHtml, stat.ignoredSwimlanes);
    });
  }

  setCssNotIssueSubTask(css: string): void {
    this.cssNotIssueSubTask = css;
  }

  setSwimlanesActive(active: boolean): void {
    this.swimlanesActive = active;
  }

  reset(): void {
    this.groupStats = [];
    this.cssNotIssueSubTask = '';
    this.swimlanesActive = true;
  }
}
