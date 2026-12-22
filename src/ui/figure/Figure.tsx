import { useMemo } from 'react'
import { FIGURE_VIEWBOX, figureSvg, type FigureSpec } from './rig'

/** Boneco decorativo: o nome e os números ao lado dizem tudo o que ele mostra. */
export function Figure({ spec, className = '', draw = false }: { spec: FigureSpec; className?: string; draw?: boolean }) {
  // o objeto inteiro no memo: referência nova faz o React reescrever o desenho e recomeçar a animação
  const svg = figureSvg(spec)
  const html = useMemo(() => ({ __html: svg }), [svg])
  return (
    <svg
      viewBox={FIGURE_VIEWBOX} aria-hidden="true"
      className={`fig ${draw ? 'g-draw ' : ''}${className}`}
      dangerouslySetInnerHTML={html}
    />
  )
}

/** O mesmo boneco dentro de um <svg> maior: pés em (x, y), `k` unidades da cena por unidade do boneco. */
export function Man({ x, y, k, spec, className }: { x: number; y: number; k: number; spec: FigureSpec; className?: string }) {
  // o objeto inteiro no memo: referência nova faz o React reescrever o desenho a cada quadro
  const html = useMemo(() => ({ __html: figureSvg(spec) }), [spec])
  return (
    <g className={className} style={{ transform: `translate(${x}px, ${y}px) scale(${k})` }}>
      <g transform="translate(-200 -470)" dangerouslySetInnerHTML={html} />
    </g>
  )
}
