/** Semantic tone of a roadmap status cue or decoration. Matches the global tone axis. */
export type RoadmapTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

/** Lifecycle state of a controlled roadmap initiative. */
export type RoadmapItemStatus = 'planned' | 'in-progress' | 'at-risk' | 'blocked' | 'done';

/** Input that produced a roadmap interaction. */
export type RoadmapInteractionSource = 'pointer' | 'touch' | 'keyboard' | 'api';

/** Host-owned metadata preserved untouched by every roadmap component. */
export type RoadmapMetadata = Readonly<Record<string, unknown>>;

/** Field used to order visible items inside each roadmap cell. */
export type RoadmapSortField = 'manual' | 'title' | 'status' | 'progress' | 'owner';

/** Direction applied to the selected roadmap sort field. */
export type RoadmapSortDirection = 'asc' | 'desc';

/**
 * Horizon column or band rendered by `lm-roadmap`.
 *
 * Horizons are declared by the host in the order they should appear. When both
 * `start` and `end` are valid inclusive `YYYY-MM-DD` dates, the optional
 * `today` marker can be positioned across the date range; horizons without a
 * valid range remain date-agnostic columns. The roadmap never parses a
 * continuous calendar scale or invents missing horizons.
 */
export interface RoadmapHorizon {
  /** Stable identifier matched by `item.horizonId`. */
  id: string;
  /** Visible column heading and accessible section title. */
  label: string;
  /** Optional inclusive start date (`YYYY-MM-DD`) for today marker placement. */
  start?: string;
  /** Optional inclusive end date (`YYYY-MM-DD`) for today marker placement. */
  end?: string;
  /** Opaque host metadata preserved untouched. */
  metadata?: RoadmapMetadata;
}

/**
 * Optional swimlane row rendered by `lm-roadmap`.
 *
 * When `lanes` is empty, items are grouped only by horizon. When lanes are
 * declared, they render in model order and items with a missing or unmatched
 * `laneId` use an unassigned lane instead of being dropped.
 */
export interface RoadmapLane {
  /** Stable identifier matched by `item.laneId`. */
  id: string;
  /** Visible lane heading and accessible group title. */
  label: string;
  /** Opaque host metadata preserved untouched. */
  metadata?: RoadmapMetadata;
}

/**
 * Owner or team displayed on a roadmap item card.
 *
 * `name` is always rendered as text. `href` makes the owner label a link and
 * `avatar` is an optional image URL; when absent the component falls back to
 * initials or plain text without relying on color.
 */
export interface RoadmapOwner {
  /** Optional stable identifier used by owner filters and host lookups. */
  id?: string;
  /** Visible owner or team name. */
  name: string;
  /** Optional destination for the owner label. */
  href?: string;
  /** Optional avatar image URL. */
  avatar?: string;
  /** Opaque host metadata preserved untouched. */
  metadata?: RoadmapMetadata;
}

/**
 * Controlled initiative rendered by `lm-roadmap` and `lm-roadmap-item`.
 *
 * The roadmap treats item objects as read-only host data. The host validates
 * business rules and replaces `items` after accepting an interaction. Items
 * with a missing or unknown `horizonId` are omitted from the visual grid;
 * missing or unknown `laneId` values use the unassigned lane when lanes exist.
 */
export interface RoadmapItem {
  /** Stable identifier used by activation, move and reorder events. */
  id: string;
  /** Visible title and accessible name fallback. */
  title: string;
  /** Horizon column identifier. Missing or unmatched ids are omitted from cells. */
  horizonId: string;
  /** Optional lane identifier. Missing or unmatched ids use the unassigned lane. */
  laneId?: string;
  /** Optional completion from `0` to `100`; omitted or non-finite values hide progress. */
  progress?: number;
  /** Lifecycle state. Defaults to `planned`. */
  status?: RoadmapItemStatus;
  /** Readable labels rendered as tags. */
  tags?: readonly string[];
  /** Optional link destination for the title. */
  href?: string;
  /** Optional owner or team metadata. */
  owner?: RoadmapOwner;
  /** Opaque host metadata preserved untouched. */
  metadata?: RoadmapMetadata;
}

/**
 * Controlled display filter applied by `lm-roadmap` without mutating `items`.
 *
 * Criteria are combined with AND; values inside each list are matched with OR.
 * An empty filter object shows every valid item.
 */
export interface RoadmapFilter {
  /** Text matched case- and diacritic-insensitively against title, tags and owner name. */
  query?: string;
  /** Keeps items containing at least one of these tags. */
  tags?: readonly string[];
  /** Keeps items whose status is one of these values. */
  statuses?: readonly RoadmapItemStatus[];
  /** Keeps items whose `owner.id` is one of these values. */
  ownerIds?: readonly string[];
  /** Keeps items in one of these lanes. */
  laneIds?: readonly string[];
  /** Keeps items in one of these horizons. */
  horizonIds?: readonly string[];
}

/** Controlled ordering applied by `lm-roadmap` inside each horizon/lane cell. */
export interface RoadmapSort {
  /** Sort field. `manual` preserves the model array order. */
  by: RoadmapSortField;
  /** Sort direction. Defaults to `asc`. */
  direction?: RoadmapSortDirection;
}

/** Horizon and lane address of a roadmap cell. */
export interface RoadmapCell {
  /** Horizon identifier of the cell. */
  horizonId: string;
  /** Lane identifier; absent when lanes are disabled or the cell is unassigned. */
  laneId?: string;
}

/** Detail of cancelable `lm-roadmap-move` when an item changes cell. */
export interface RoadmapMoveDetail {
  /** Item object from the controlled model. */
  item: RoadmapItem;
  /** Cell that currently contains the item. */
  from: RoadmapCell;
  /** Proposed destination cell. */
  to: RoadmapCell;
  /** Interaction source that produced the move proposal. */
  source: RoadmapInteractionSource;
}

/** Detail of cancelable `lm-roadmap-reorder` within a single cell. */
export interface RoadmapReorderDetail {
  /** Item object from the controlled model. */
  item: RoadmapItem;
  /** Cell whose order would change. */
  cell: RoadmapCell;
  /** Current zero-based index of the item inside its sorted cell. */
  fromIndex: number;
  /** Proposed zero-based index after reordering. */
  toIndex: number;
  /** Interaction source that produced the reorder proposal. */
  source: RoadmapInteractionSource;
}

/** Detail of cancelable `lm-roadmap-activate` when an item is activated. */
export interface RoadmapActivateDetail {
  /** Item object from the controlled model. */
  item: RoadmapItem;
  /** Interaction source that requested activation. */
  source: RoadmapInteractionSource;
}

/** Map of roadmap event names to their `detail` types. */
export interface RoadmapEventMap {
  'lm-roadmap-move': RoadmapMoveDetail;
  'lm-roadmap-reorder': RoadmapReorderDetail;
  'lm-roadmap-activate': RoadmapActivateDetail;
}
