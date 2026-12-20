import { createClient } from '@supabase/supabase-js'
import type { Task } from '../types'
import { monday } from './dates'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  // PKCE returns ?code= in the query; the default implicit flow writes tokens
  // into the #hash, which HashRouter already uses for routes.
  { auth: { flowType: 'pkce' } },
)

const PAGE = 1000 // Supabase's default max rows per request

/** Loads every row of a query in pages. `page(from, to)` must apply `.range(from, to)` on a stable order. */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) return { data: null, error }
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return { data: rows, error: null }
  }
}

/** Tasks planned in [from, to]: day tasks by date, week tasks by their Monday. */
export const fetchTasksInRange = (from: string, to: string) =>
  fetchAll<Task>((a, b) =>
    supabase
      .from('tasks')
      .select('*')
      .or(`and(planned_date.gte.${from},planned_date.lte.${to}),and(planned_week.gte.${monday(from)},planned_week.lte.${to})`)
      .order('id')
      .range(a, b),
  )
