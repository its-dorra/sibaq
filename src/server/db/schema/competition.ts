import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { user } from './auth'

export const competitions = sqliteTable('competitions', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  status: text('status', { enum: ['idle', 'active', 'ended'] })
    .notNull()
    .default('idle'),
  activeQuestionId: text('active_question_id'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
})

export const mediaFiles = sqliteTable('media_files', {
  id: text('id').primaryKey(),
  uploaderId: text('uploader_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  r2Key: text('r2_key').notNull().unique(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  mediaType: text('media_type', { enum: ['image', 'audio', 'video'] }).notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
})

export const questions = sqliteTable(
  'questions',
  {
    id: text('id').primaryKey(),
    competitionId: text('competition_id')
      .notNull()
      .references(() => competitions.id, { onDelete: 'cascade' }),
    type: text('type', {
      enum: ['open_ended', 'mcq', 'reranking'],
    }).notNull(),
    status: text('status', {
      enum: [
        'draft',
        'active',
        'closed',
        'evaluating',
        'completed',
        'cancelled',
      ],
    })
      .notNull()
      .default('draft'),
    content: text('content').notNull(),
    timeLimitSeconds: integer('time_limit_seconds').notNull(),
    requiredAnswersCount: integer('required_answers_count')
      .notNull()
      .default(1),
    allowMultipleCorrect: integer('allow_multiple_correct', { mode: 'boolean' })
      .notNull()
      .default(false),
    pointsPerCorrect: integer('points_per_correct').notNull().default(1),
    rerankScoringMethod: text('rerank_scoring_method', {
      enum: ['exact_position', 'adjacent_pairs', 'kendall_tau'],
    })
      .notNull()
      .default('exact_position'),
    rerankMaxPoints: integer('rerank_max_points').notNull().default(10),
    publishedAt: integer('published_at', { mode: 'timestamp_ms' }),
    deadlineAt: integer('deadline_at', { mode: 'timestamp_ms' }),
    closedAt: integer('closed_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('questions_competition_status_idx').on(
      table.competitionId,
      table.status,
    ),
    index('questions_published_at_idx').on(table.publishedAt, table.id),
  ],
)

export const questionOptions = sqliteTable(
  'question_options',
  {
    id: text('id').primaryKey(),
    questionId: text('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    displayOrder: integer('display_order').notNull(),
    isCorrect: integer('is_correct', { mode: 'boolean' })
      .notNull()
      .default(false),
    correctRank: integer('correct_rank'),
  },
  (table) => [
    index('question_options_question_idx').on(
      table.questionId,
      table.displayOrder,
    ),
  ],
)

export const questionMedia = sqliteTable(
  'question_media',
  {
    id: text('id').primaryKey(),
    questionId: text('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    mediaFileId: text('media_file_id')
      .notNull()
      .references(() => mediaFiles.id, { onDelete: 'cascade' }),
    displayOrder: integer('display_order').notNull().default(0),
  },
  (table) => [index('question_media_question_idx').on(table.questionId)],
)
