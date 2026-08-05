'use client'

/**
 * The floating pill at the bottom of the screen — zoom controls in the explorer,
 * step controls in the presenter.
 *
 * The shell only. What goes inside differs completely between the two: one pair
 * of buttons zooms, the other pages through steps, and a component that did both
 * would be two components sharing a name.
 */
export function FloatingBar({
  className = '',
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={`absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center rounded-full shadow-lg backdrop-blur ${className}`}
    >
      {children}
    </div>
  )
}
