export function useCardTilt() {
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0)

  function onMouseMove(e: MouseEvent) {
    if (isTouchDevice) return
    const el = e.currentTarget as HTMLElement
    const rect = el.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    el.style.transform = `perspective(600px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateZ(4px)`
  }

  function onMouseLeave(e: MouseEvent) {
    if (isTouchDevice) return
    (e.currentTarget as HTMLElement).style.transform = ''
  }

  return { onMouseMove, onMouseLeave }
}
