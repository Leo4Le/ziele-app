/**
 * User input → ILIKE pattern that is safe inside a PostgREST `or=(...)` filter:
 * , ( ) separate/group filters, * and % are wildcards, \ escapes, " quotes. They become spaces.
 */
export const toPattern = (q: string) => `%${q.replace(/[,()*%\\"]/g, ' ').trim()}%`
