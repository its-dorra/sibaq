import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'
import { user } from './auth'
import { questionOptions, questions } from './competition'

export const submissions = sqliteTable(
  'submissions',
  {
    id: text('id').primaryKey(),
    questionId: text('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['submitted', 'auto_finalized'] })
      .notNull()
      .default('submitted'),
    evaluationStatus: text('evaluation_status', {
      enum: ['pending', 'completed'],
    })
      .notNull()
      .default('pending'),
    submittedAt: integer('submitted_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    uniqueIndex('submissions_question_user_uidx').on(
      table.questionId,
      table.userId,
    ),
    index('submissions_user_idx').on(table.userId),
  ],
)

export const submissionAnswers = sqliteTable(
  'submission_answers',
  {
    id: text('id').primaryKey(),
    submissionId: text('submission_id')
      .notNull()
      .references(() => submissions.id, { onDelete: 'cascade' }),
    answerIndex: integer('answer_index').notNull().default(0),
    textValue: text('text_value'),
    selectedOptionId: text('selected_option_id').references(
      () => questionOptions.id,
      { onDelete: 'set null' },
    ),
    orderedOptionIdsJson: text('ordered_option_ids_json'),
  },
  (table) => [index('submission_answers_sub_idx').on(table.submissionId)],
)

export const answerEvaluations = sqliteTable(
  'answer_evaluations',
  {
    id: text('id').primaryKey(),
    submissionAnswerId: text('submission_answer_id')
      .notNull()
      .references(() => submissionAnswers.id, { onDelete: 'cascade' }),
    evaluatorId: text('evaluator_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    isCorrect: integer('is_correct', { mode: 'boolean' }).notNull(),
    pointsAwarded: integer('points_awarded').notNull().default(0),
    note: text('note'),
    evaluatedAt: integer('evaluated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    uniqueIndex('answer_evaluations_answer_uidx').on(table.submissionAnswerId),
  ],
)

export const scores = sqliteTable(
  'scores',
  {
    id: text('id').primaryKey(),
    questionId: text('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    points: integer('points').notNull().default(0),
    isFinalized: integer('is_finalized', { mode: 'boolean' })
      .notNull()
      .default(false),
    awardedAt: integer('awarded_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    uniqueIndex('scores_question_user_uidx').on(table.questionId, table.userId),
    index('scores_awarded_at_idx').on(table.awardedAt, table.isFinalized),
    index('scores_user_idx').on(table.userId),
  ],
)
