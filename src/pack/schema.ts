import { z } from 'zod';

// Content-pack schema (spec §3). One Zod schema gives both the runtime check
// (used by the app on import and by pipeline/validate.ts) and the static
// TypeScript types below via z.infer — no hand-written duplicate interfaces.

export const QUESTION_ID_RE = /^q-[a-z0-9]+(-[a-z0-9]+)*-\d{4}$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const slug = z.string().regex(SLUG_RE, 'must be lowercase-kebab-case');
const nonEmpty = z.string().trim().min(1, 'must not be empty');

export const FigureSchema = z.object({
  file: nonEmpty,
  caption: z.string(),
});

export const TopicSchema = z.object({
  id: slug,
  name: nonEmpty,
  source: z.string(),
});

export const ModuleSchema = z.object({
  id: slug,
  name: nonEmpty,
  topics: z.array(TopicSchema).min(1),
});

export const ScenarioSchema = z.object({
  id: slug,
  text: nonEmpty,
  figure: FigureSchema.nullable(),
});

export const OptionSchema = z.object({
  key: z.string().regex(/^[A-Z]$/, 'must be a single capital letter'),
  text: nonEmpty,
  correct: z.boolean(),
  explanation: nonEmpty,
});

export const FileSourceSchema = z.object({
  file: nonEmpty,
  locator: nonEmpty,
});

/** A source on the web, shown as a link. Only http and https, so a pack can't ship a script link. */
export const UrlSourceSchema = z.object({
  url: z.url({ protocol: /^https?$/, error: 'must be an http or https URL' }),
  title: nonEmpty,
});

export const SourceSchema = z.union([FileSourceSchema, UrlSourceSchema], { error: 'a source is {file, locator} or {url, title} with an http(s) URL' });

export const FLAG_REASONS = ['answer-wrong', 'explanation-wrong', 'unclear', 'typo', 'follow-up', 'other'] as const;

/**
 * A flag reason as read from a pack or saved data. "office-hours" (before v3.0) is read as
 * "follow-up", so older packs, saved flags, sync files and backups need no rewriting.
 */
export const FlagReasonSchema = z
  .enum([...FLAG_REASONS, 'office-hours'])
  .transform((r): (typeof FLAG_REASONS)[number] => (r === 'office-hours' ? 'follow-up' : r));

// ---- Levels and origins (v3.0): declared by the pack ------------------------

/** A difficulty or question-style level. The label is what the app shows. */
export const LevelSchema = z.object({ id: slug, label: nonEmpty });

/**
 * Where a question came from. Every declared origin shows its label as a badge. A featured origin
 * also gets its own Home tile, drill source and drill links. shortLabel is the wording used inside
 * sentences ("Drill <shortLabel>"); it defaults to the label.
 */
export const OriginSchema = z.object({
  id: slug,
  label: nonEmpty,
  shortLabel: nonEmpty.optional(),
  featured: z.boolean().optional(),
});

export type Level = z.infer<typeof LevelSchema>;
export type Origin = z.infer<typeof OriginSchema>;

/** The origin every pack has without declaring it. It shows no badge. */
export const GENERATED_ORIGIN = 'generated';

/** The levels of a pack that declares none. */
export const DEFAULT_LEVELS: readonly Level[] = [
  { id: 'recall', label: 'Recall' },
  { id: 'application', label: 'Application' },
  { id: 'analysis', label: 'Analysis' },
];

// Packs written before v3.0 declare nothing and use the values that were built in then. They are
// recognized by the values they use (not rewritten), so packs already on a device keep working.
const OLD_LEVELS: readonly Level[] = [DEFAULT_LEVELS[0], DEFAULT_LEVELS[1], { id: 'clinical', label: 'Clinical scenario' }];
const OLD_ORIGINS: readonly Origin[] = [
  { id: 'course-practice', label: 'Course practice' },
  { id: 'study-bank', label: "Instructor's study bank", shortLabel: 'study bank', featured: true },
];

/** @deprecated The built-in origins of packs written before v3.0. Use originsOf(pack). */
export const QUESTION_ORIGINS = ['generated', 'course-practice', 'study-bank'] as const;

/** The pack's levels: declared, else the pre-v3.0 set if it uses "clinical", else the defaults. */
export const levelsOf = (pack: { levels?: Level[]; questions: readonly { level: string }[] }): readonly Level[] =>
  pack.levels ?? (pack.questions.some((q) => q.level === 'clinical') ? OLD_LEVELS : DEFAULT_LEVELS);

/**
 * The origins that have a label: declared, else the pre-v3.0 ones if the pack uses any of them.
 * "generated" is always valid and is only listed when a pack declares it.
 */
export const originsOf = (pack: {
  origins?: Origin[];
  questions: readonly { origin: string }[];
  examBlueprint: { sections?: readonly { origins?: string[] }[] };
}): readonly Origin[] => {
  if (pack.origins) return pack.origins;
  const used = [...pack.questions.map((q) => q.origin), ...(pack.examBlueprint.sections ?? []).flatMap((s) => s.origins ?? [])];
  return used.some((id) => OLD_ORIGINS.some((o) => o.id === id)) ? OLD_ORIGINS : [];
};

/** A known doubt shipped with the question (status "unconfirmed"), e.g. sources disagree. */
export const PreflagSchema = z.object({
  reason: FlagReasonSchema,
  note: nonEmpty,
});

export const QuestionSchema = z
  .object({
    id: z.string().regex(QUESTION_ID_RE, 'must look like q-<prefix>-0001'),
    topicIds: z.array(slug).min(1),
    scenarioId: slug.nullable(),
    stem: nonEmpty,
    figure: FigureSchema.nullable(),
    type: z.enum(['single', 'multi']),
    options: z.array(OptionSchema).min(2).max(6),
    summary: z.string(),
    /** An id from levelsOf(pack) and originsOf(pack); checkPack verifies both. */
    level: slug,
    origin: slug,
    /** Optional notice shown above the explanations, e.g. "Not covered by the listed sources". */
    note: nonEmpty.optional(),
    sources: z.array(SourceSchema).min(1, 'needs at least one source'),
    status: z.enum(['draft', 'verified', 'flagged-fixed', 'unconfirmed']),
    preflag: PreflagSchema.optional(),
    /** flagged-fixed only: the pack version that made the fix. Flags made on an older version show "Resolved". Set by merge. */
    fixedIn: z.number().int().positive().optional(),
  })
  .superRefine((q, ctx) => {
    if (q.status === 'unconfirmed' && !q.preflag) {
      ctx.addIssue({ code: 'custom', path: ['preflag'], message: 'unconfirmed questions need a preflag {reason, note}' });
    }
    if (q.preflag && q.status !== 'unconfirmed') {
      ctx.addIssue({ code: 'custom', path: ['preflag'], message: 'preflag is only allowed on unconfirmed questions' });
    }
    if (q.fixedIn !== undefined && q.status !== 'flagged-fixed') {
      ctx.addIssue({ code: 'custom', path: ['fixedIn'], message: 'fixedIn is only allowed on flagged-fixed questions' });
    }
    q.options.forEach((o, i) => {
      const expected = String.fromCharCode(65 + i);
      if (o.key !== expected) {
        ctx.addIssue({
          code: 'custom',
          path: ['options', i, 'key'],
          message: `option keys must run A, B, C… in order (expected ${expected}, got ${o.key})`,
        });
      }
    });
  });

// ---- Flashcards (optional in a pack) ---------------------------------------

export const CARD_ID_RE = /^c-[a-z0-9]+(-[a-z0-9]+)*-\d{4}$/;
export const CARD_TYPES = ['term', 'concept', 'cloze', 'diagram'] as const;
/** The one blank a cloze card's front must contain. */
export const CLOZE_BLANK = '____';

/** A labelled point on a card image. x and y are fractions of the width and height (0–1). */
export const CardLabelSchema = z.object({
  key: z.string().regex(/^[A-Z]$/, 'must be a single capital letter'),
  x: z.number().min(0, 'must be between 0 and 1').max(1, 'must be between 0 and 1'),
  y: z.number().min(0, 'must be between 0 and 1').max(1, 'must be between 0 and 1'),
});

/** An image embedded in the card as a data: URI (packs are single self-contained files). */
export const CardImageSchema = z.object({
  data: nonEmpty,
  alt: nonEmpty,
  labels: z.array(CardLabelSchema).default([]),
});

export const FlashcardSchema = z
  .object({
    id: z.string().regex(CARD_ID_RE, 'must look like c-<prefix>-0001'),
    topicIds: z.array(slug).min(1),
    type: z.enum(CARD_TYPES),
    front: nonEmpty,
    back: nonEmpty,
    image: CardImageSchema.nullable().default(null),
    /** Diagram cards: which of image.labels the card asks about. */
    label: z.string().regex(/^[A-Z]$/, 'must be a single capital letter').optional(),
    /** Questions this card helps with ("Review the related cards" after a wrong answer). */
    relatedQuestionIds: z.array(z.string()).default([]),
    sources: z.array(SourceSchema).min(1, 'needs at least one source'),
    status: z.enum(['draft', 'verified', 'flagged-fixed', 'unconfirmed']),
    preflag: PreflagSchema.optional(),
    /** flagged-fixed only: the pack version that made the fix. Flags made on an older version show "Resolved". Set by merge. */
    fixedIn: z.number().int().positive().optional(),
  })
  .superRefine((c, ctx) => {
    if (c.fixedIn !== undefined && c.status !== 'flagged-fixed') ctx.addIssue({ code: 'custom', path: ['fixedIn'], message: 'fixedIn is only allowed on flagged-fixed cards' });
    if (c.status === 'unconfirmed' && !c.preflag) ctx.addIssue({ code: 'custom', path: ['preflag'], message: 'unconfirmed cards need a preflag {reason, note}' });
    if (c.preflag && c.status !== 'unconfirmed') ctx.addIssue({ code: 'custom', path: ['preflag'], message: 'preflag is only allowed on unconfirmed cards' });
    if (c.type === 'cloze') {
      const blanks = c.front.split(CLOZE_BLANK).length - 1;
      if (blanks !== 1) ctx.addIssue({ code: 'custom', path: ['front'], message: `a cloze card needs exactly one ${CLOZE_BLANK} (found ${blanks})` });
    }
    if (c.type === 'diagram') {
      if (!c.image) ctx.addIssue({ code: 'custom', path: ['image'], message: 'a diagram card needs an image' });
      else if (!c.image.labels.length) ctx.addIssue({ code: 'custom', path: ['image', 'labels'], message: 'a diagram card needs at least one label' });
      if (!c.label) ctx.addIssue({ code: 'custom', path: ['label'], message: 'a diagram card needs a label naming the part it asks about' });
      else if (c.image && c.image.labels.length && !c.image.labels.some((l) => l.key === c.label)) {
        ctx.addIssue({ code: 'custom', path: ['label'], message: `label "${c.label}" is not one of the image's labels` });
      }
    } else if (c.label) {
      ctx.addIssue({ code: 'custom', path: ['label'], message: 'only diagram cards have a label' });
    }
  });

/** A named set of modules (e.g. one exam's worth). Optional in a pack; each module is in at most one group. */
export const GroupSchema = z.object({
  id: slug,
  name: nonEmpty,
  moduleIds: z.array(slug).min(1),
});

/**
 * One part of a mock exam: draws exactly `count` questions from the groups, modules or origins it
 * names (exactly one of the three lists). A question counts toward one section only: an origin
 * section takes precedence over a group or module section.
 */
export const ExamSectionSchema = z.object({
  name: nonEmpty,
  groupIds: z.array(slug).min(1).optional(),
  moduleIds: z.array(slug).min(1).optional(),
  origins: z.array(slug).min(1).optional(),
  count: z.number().int().positive(),
});

export const ExamBlueprintSchema = z.object({
  questionCount: z.number().int().positive(),
  timeLimitMinutes: z.number().int().positive(),
  minModuleShare: z.number().min(0).max(1),
  /** Optional: when present, the mock draws each section's count and minModuleShare is not used. */
  sections: z.array(ExamSectionSchema).min(1).optional(),
});

export const PackSchema = z.object({
  packId: slug,
  version: z.number().int().min(1),
  title: nonEmpty,
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD').optional(),
  examBlueprint: ExamBlueprintSchema,
  modules: z.array(ModuleSchema).min(1),
  /** Optional: see levelsOf(pack) and originsOf(pack) for what applies when they are absent. */
  levels: z.array(LevelSchema).min(1).optional(),
  origins: z.array(OriginSchema).min(1).optional(),
  /** Optional: packs without groups behave as before. Read it with groupsOf(pack). */
  groups: z.array(GroupSchema).optional(),
  scenarios: z.array(ScenarioSchema),
  questions: z.array(QuestionSchema),
  /** Optional: packs without flashcards still load. Read it with cardsOf(pack). */
  flashcards: z.array(FlashcardSchema).optional(),
});

export type Figure = z.infer<typeof FigureSchema>;
export type Topic = z.infer<typeof TopicSchema>;
export type Module = z.infer<typeof ModuleSchema>;
export type Scenario = z.infer<typeof ScenarioSchema>;
export type Option = z.infer<typeof OptionSchema>;
export type FileSource = z.infer<typeof FileSourceSchema>;
export type UrlSource = z.infer<typeof UrlSourceSchema>;
export type Source = z.infer<typeof SourceSchema>;
export const isUrlSource = (s: Source): s is UrlSource => 'url' in s;
export type Question = z.infer<typeof QuestionSchema>;
export type ExamBlueprint = z.infer<typeof ExamBlueprintSchema>;
export type Pack = z.infer<typeof PackSchema>;
export type Group = z.infer<typeof GroupSchema>;
export type ExamSection = z.infer<typeof ExamSectionSchema>;
export type Preflag =z.infer<typeof PreflagSchema>;
export type Flashcard = z.infer<typeof FlashcardSchema>;
export type CardType = (typeof CARD_TYPES)[number];
export type CardImage = z.infer<typeof CardImageSchema>;

/** The pack's flashcards ([] when it has none). */
export const cardsOf = (pack: { flashcards?: Flashcard[] }): Flashcard[] => pack.flashcards ?? [];

/** The pack's module groups ([] when it has none). */
export const groupsOf = (pack: { groups?: Group[] }): Group[] => pack.groups ?? [];
