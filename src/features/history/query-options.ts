import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import type { HistoryCursor } from '#/schemas/history.schema'
import {
  getPlayerAutoGradedResult,
  getManagerHistory,
  getPlayerHistory,
} from '#/server/functions/history/history.functions'

export const playerHistoryQueryOptions = (date?: string) =>
  infiniteQueryOptions({
    queryKey: ['history', 'player', date ?? null],
    initialPageParam: null as HistoryCursor | null,
    queryFn: ({ pageParam }) =>
      getPlayerHistory({ data: { cursor: pageParam, pageSize: 10, date } }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 15_000,
  })

export const playerAutoGradedResultQueryOptions = (questionId: string) =>
  queryOptions({
    queryKey: ['history', 'player', 'result', questionId],
    queryFn: () => getPlayerAutoGradedResult({ data: { questionId } }),
  })

export const managerHistoryQueryOptions = (date?: string) =>
  infiniteQueryOptions({
    queryKey: ['history', 'manager', date ?? null],
    initialPageParam: null as HistoryCursor | null,
    queryFn: ({ pageParam }) =>
      getManagerHistory({ data: { cursor: pageParam, pageSize: 10, date } }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 15_000,
  })
