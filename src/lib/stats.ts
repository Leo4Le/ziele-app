// Pure functions: tasks/goals in, numbers out. Tested in stats.test.ts.
import type { Goal, Task } from '../types'

/** Progress of a monthly goal from its linked week tasks (moved ones live on as their copy). */
export function goalProgress(goal: Goal, tasks: Task[]) {
  const linked = tasks.filter((t) => t.goal_id === goal.id && t.level === 'week' && t.status !== 'moved')
  const done = linked.filter((t) => t.status === 'done').length
  const total = linked.length
  const percent = goal.status === 'done' ? 100 : total ? Math.round((done / total) * 100) : 0
  return { done, total, percent }
}
