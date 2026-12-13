/**
 * Pure layout planner for Editorial gallery spreads.
 * Groups any visible photo array (0, 1, 2, 3, 4, 5, N items) into clean
 * visual rows without dropping items or leaving unbalanced orphan holes.
 */

export type EditorialBlockKind = 'feature' | 'diptych' | 'asymmetric';

export interface EditorialBlock<T> {
  kind: EditorialBlockKind;
  items: Array<{ item: T; index: number }>;
  /** For asymmetric blocks, alternates 7:5 vs 5:7 for print monograph rhythm */
  flip?: boolean;
}

export function buildEditorialBlocks<T>(items: readonly T[]): EditorialBlock<T>[] {
  const blocks: EditorialBlock<T>[] = [];
  let cursor = 0;
  let cycle = 0;

  while (cursor < items.length) {
    const remaining = items.length - cursor;

    // 1 remaining item always becomes a full-width editorial feature plate
    if (remaining === 1) {
      blocks.push({
        kind: 'feature',
        items: [{ item: items[cursor], index: cursor }],
      });
      cursor += 1;
      break;
    }

    // 2 remaining items become a balanced diptych
    if (remaining === 2) {
      blocks.push({
        kind: 'diptych',
        items: [
          { item: items[cursor], index: cursor },
          { item: items[cursor + 1], index: cursor + 1 },
        ],
      });
      cursor += 2;
      break;
    }

    // Cycle rhythm for 3+ items:
    // Step 0 -> large opening feature spread (1 photo)
    // Step 1 -> balanced portrait diptych (2 photos)
    // Step 2 -> asymmetric 7:5 or 5:7 print spread (2 photos)
    const phase = cycle % 3;
    if (phase === 0) {
      blocks.push({
        kind: 'feature',
        items: [{ item: items[cursor], index: cursor }],
      });
      cursor += 1;
    } else if (phase === 1) {
      blocks.push({
        kind: 'diptych',
        items: [
          { item: items[cursor], index: cursor },
          { item: items[cursor + 1], index: cursor + 1 },
        ],
      });
      cursor += 2;
    } else {
      blocks.push({
        kind: 'asymmetric',
        flip: Math.floor(cycle / 3) % 2 === 1,
        items: [
          { item: items[cursor], index: cursor },
          { item: items[cursor + 1], index: cursor + 1 },
        ],
      });
      cursor += 2;
    }

    cycle += 1;
  }

  return blocks;
}
