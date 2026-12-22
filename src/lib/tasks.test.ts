import { describe, expect, it } from 'vitest'
import { openFirst } from './tasks'

describe('openFirst', () => {
  it('moves done tasks to the end and keeps the order otherwise', () => {
    const list = [
      { id: 'a', status: 'done' as const },
      { id: 'b', status: 'open' as const },
      { id: 'c', status: 'done' as const },
      { id: 'd', status: 'open' as const },
    ]
    expect(openFirst(list).map((t) => t.id)).toEqual(['b', 'd', 'a', 'c'])
    expect(list[0].id).toBe('a') // input untouched
  })
})
