import { describe, expect, it } from 'vitest';
import type {
  RoadmapActivateDetail,
  RoadmapCell,
  RoadmapEventMap,
  RoadmapFilter,
  RoadmapHorizon,
  RoadmapItem,
  RoadmapLane,
  RoadmapMoveDetail,
  RoadmapOwner,
  RoadmapReorderDetail,
  RoadmapSort,
} from '@lumbre-ui/components/roadmap';

const horizons: RoadmapHorizon[] = [
  { id: 'now', label: 'Now', start: '2026-10-01', end: '2026-12-31' },
  { id: 'next', label: 'Next', start: '2027-01-01', end: '2027-03-31' },
  { id: 'later', label: 'Later' },
];

const lanes: RoadmapLane[] = [
  { id: 'product', label: 'Product' },
  { id: 'platform', label: 'Platform', metadata: { teamId: 'p-1' } },
];

const owner: RoadmapOwner = {
  id: 'ada',
  name: 'Ada Lovelace',
  href: '/team/ada',
  avatar: '/avatars/ada.png',
  metadata: { squad: 'core' },
};

const item: RoadmapItem = {
  id: 'roadmap-accessibility',
  title: 'Accessible roadmap view',
  horizonId: 'now',
  laneId: 'product',
  progress: 65,
  status: 'in-progress',
  tags: ['accessibility', 'roadmap'],
  href: 'https://github.com/lumbre-ui/lumbre-ui/issues/375',
  owner,
  metadata: { issue: 375 },
};

const filter: RoadmapFilter = {
  query: 'accessibility',
  tags: ['accessibility'],
  statuses: ['in-progress', 'at-risk'],
  ownerIds: ['ada'],
  laneIds: ['product'],
  horizonIds: ['now', 'next'],
};

const sort: RoadmapSort = { by: 'title', direction: 'asc' };

describe('roadmap contract types', () => {
  it('accepts the controlled model fields', () => {
    expect(horizons[0]).toMatchObject({ id: 'now', start: '2026-10-01', end: '2026-12-31' });
    expect(horizons[2]?.start).toBeUndefined();
    expect(lanes).toHaveLength(2);
    expect(item).toMatchObject({ horizonId: 'now', laneId: 'product', progress: 65 });
    expect(item.owner?.name).toBe('Ada Lovelace');
    expect(item.tags).toEqual(['accessibility', 'roadmap']);
    expect(filter.statuses).toContain('in-progress');
    expect(sort.by).toBe('title');
  });

  it('types cancelable interaction details and the event map', () => {
    const from: RoadmapCell = { horizonId: 'now', laneId: 'product' };
    const to: RoadmapCell = { horizonId: 'next', laneId: 'platform' };

    const move = {
      item,
      from,
      to,
      source: 'keyboard',
    } satisfies RoadmapMoveDetail;
    const reorder = {
      item,
      cell: from,
      fromIndex: 1,
      toIndex: 0,
      source: 'pointer',
    } satisfies RoadmapReorderDetail;
    const activate = {
      item,
      source: 'keyboard',
    } satisfies RoadmapActivateDetail;
    const eventMap = {
      'lm-roadmap-move': move,
      'lm-roadmap-reorder': reorder,
      'lm-roadmap-activate': activate,
    } satisfies RoadmapEventMap;

    expect(move.to.horizonId).toBe('next');
    expect(reorder.fromIndex).toBe(1);
    expect(activate.item.id).toBe('roadmap-accessibility');
    expect(Object.keys(eventMap)).toHaveLength(3);
  });
});
