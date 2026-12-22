import { describe, expect, it } from 'vitest'
import { parseFeedback } from './feedback'

describe('parseFeedback', () => {
  it('defaults: vibration on, sound off', () => {
    expect(parseFeedback(null)).toEqual({ vibrate: true, sound: false })
    expect(parseFeedback('kaputt')).toEqual({ vibrate: true, sound: false })
  })
  it('keeps stored booleans and ignores other types', () => {
    expect(parseFeedback('{"vibrate":false,"sound":true}')).toEqual({ vibrate: false, sound: true })
    expect(parseFeedback('{"vibrate":"no","sound":1}')).toEqual({ vibrate: true, sound: false })
  })
})
