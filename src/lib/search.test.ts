import { describe, expect, it } from 'vitest'
import { toPattern } from './search'

describe('toPattern', () => {
  it('wraps the term in wildcards', () => expect(toPattern(' Mathe ')).toBe('%Mathe%'))
  it('strips characters that would break or inject into the filter', () =>
    expect(toPattern('a,b),status.eq.done(*%"\\')).toBe('%a b  status.eq.done%'))
})
