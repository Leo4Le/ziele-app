// When the signed-in account was created (Berlin date). Set by App on sign-in, before any page
// renders; pages use it to stop paging back before the account existed.
import { berlinToday } from './dates'

let start = ''

export function setAccountStart(createdAt: string | undefined) {
  start = createdAt ? berlinToday(new Date(createdAt)) : ''
}

/** 'YYYY-MM-DD' of the account's creation, '' if unknown (then nothing is limited). */
export const accountStart = () => start
