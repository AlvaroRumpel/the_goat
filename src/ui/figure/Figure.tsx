import { useMemo } from 'react'
import { FIGURE_VIEWBOX, figureSvg, type FigureSpec } from './rig'

/** Boneco decorativo: o nome e os números ao lado dizem tudo o que ele mostra. */
export function Figure({ spec, className = '', draw = false }: { spec: FigureSpec; className?: string; draw?: boolean }) {
  const html = useMemo(() => figureSvg(spec), [spec])
  return (
    <svg
      viewBox={FIGURE_VIEWBOX} aria-hidden="true"
      className={`fig ${draw ? 'g-draw ' : ''}${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
