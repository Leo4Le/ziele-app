import { useRef, type TouchEvent } from 'react'

const THRESHOLD = 80 // px a finger must travel before the action fires

/**
 * Horizontal swipe on touch screens: the element follows the finger; releasing past the threshold
 * calls onRight / onLeft. Mostly-vertical moves are left to scrolling. Mouse/keyboard keep the buttons.
 */
export function useSwipe(onRight: (el: HTMLElement) => void, onLeft: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null)
  const dx = useRef(0)

  const reset = (el: HTMLElement) => {
    el.style.transform = ''
    el.style.transition = 'transform 150ms'
    start.current = null
    dx.current = 0
  }

  return {
    onTouchStart: (e: TouchEvent<HTMLElement>) => {
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
      e.currentTarget.style.transition = ''
    },
    onTouchMove: (e: TouchEvent<HTMLElement>) => {
      if (!start.current) return
      const x = e.touches[0].clientX - start.current.x
      const y = e.touches[0].clientY - start.current.y
      if (Math.abs(y) > Math.abs(x)) return // vertical: user is scrolling
      dx.current = x
      e.currentTarget.style.transform = `translateX(${x}px)`
    },
    onTouchEnd: (e: TouchEvent<HTMLElement>) => {
      const x = dx.current
      reset(e.currentTarget)
      if (x > THRESHOLD) onRight(e.currentTarget)
      else if (x < -THRESHOLD) onLeft()
    },
  }
}
