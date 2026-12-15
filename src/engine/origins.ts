import { originsOf, type Origin, type Pack } from '../pack/schema';

// Featured origins get their own Home tile, drill source and drill links.

export const featuredOrigins = (pack: Pack): Origin[] => originsOf(pack).filter((o) => o.featured);

/** The wording used inside sentences: "Drill <short>", "<Short> only". */
export const shortLabelOf = (o: Origin): string => o.shortLabel ?? o.label;

export const capitalized = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// v2.3 links say "bank". It stays as the name of the first featured origin, so those links keep
// working (unless a pack has an origin that is really called "bank").
const ALIAS = 'bank';
const aliased = (pack: Pack): string | undefined => (originsOf(pack).some((o) => o.id === ALIAS) ? undefined : featuredOrigins(pack)[0]?.id);

/** The origin id a drill source stands for ("all" stays "all"). */
export const resolveSource = (pack: Pack, source: string): string => (source === ALIAS ? (aliased(pack) ?? source) : source);

/** How to write an origin in a `?source=` link. */
export const sourceParam = (pack: Pack, originId: string): string => (originId === aliased(pack) ? ALIAS : originId);
