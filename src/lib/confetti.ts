// Tiny confetti burst on a temporary canvas (no dependency). Skipped for "reduce motion".
const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#9333ea', '#0891b2']

export function confetti(origin: { x: number; y: number }) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const canvas = Object.assign(document.createElement('canvas'), { width: innerWidth, height: innerHeight })
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:50'
  document.body.append(canvas)
  const ctx = canvas.getContext('2d')!
  const parts = Array.from({ length: 40 }, () => ({
    x: origin.x,
    y: origin.y,
    vx: (Math.random() - 0.5) * 9,
    vy: -Math.random() * 9 - 3,
    size: 4 + Math.random() * 4,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    spin: Math.random() * Math.PI,
  }))
  const startedAt = performance.now()
  const frame = (now: number) => {
    const t = (now - startedAt) / 900 // 0 → 1 over 0.9 s
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.globalAlpha = Math.max(0, 1 - t)
    for (const p of parts) {
      p.x += p.vx
      p.y += p.vy
      p.vy += 0.35 // gravity
      p.spin += 0.2
      ctx.fillStyle = p.color
      ctx.fillRect(p.x, p.y, p.size, p.size * Math.abs(Math.cos(p.spin)))
    }
    if (t < 1) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}
