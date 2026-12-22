import type { ReactNode, Ref } from 'react'
import { Dust, type DustHandle } from '../components/Dust'
import { Figure } from './Figure'
import type { FigureSpec } from './rig'

/** Boneco sobre a marcação da quadra. `spec` nulo deixa só a quadra. */
export function Stage({ spec, id, court, draw = true, dust, onTap, children }: {
  spec: FigureSpec | null
  id: string                       // muda → o boneco é desenhado de novo
  court: 'half' | 'circle'
  draw?: boolean
  dust: Ref<DustHandle>
  onTap: () => void                // pula a entrada; atalho, nada depende dele
  children?: ReactNode
}) {
  return (
    <div className="stage" onClick={onTap}>
      {court === 'half'
        ? <svg className="stage__court" viewBox="0 0 200 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M3 100A97 97 0 0 1 197 100" /></svg>
        : <svg className={draw ? 'stage__court g-draw' : 'stage__court'} viewBox="0 0 200 200" aria-hidden="true"><circle className="ink" pathLength="1" cx="100" cy="100" r="96" /></svg>}
      {spec && <Figure key={id} spec={spec} draw={draw} className="stage__fig" />}
      {children}
      <Dust idle ref={dust} />
    </div>
  )
}
