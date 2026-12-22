import { PLAYERS } from './data/players'
import type { Era } from './engine/types'
import { Figure } from './ui/figure/Figure'
import { legendLook } from './ui/figure/look'
import { POSES, type Pose } from './ui/figure/rig'

// Folha de bonecos: /lab.html?figuras. Tamanho de celular (130px), para aprovar desenho.
const ERAS: Era[] = ['50s', '60s', '70s', '80s', '90s', '2000s', '2010s', '2020s']
const NOMES: Record<Pose, string> = {
  finishing: 'Finalização', handles: 'Drible', three: 'Arremesso 3PT', physical: 'Físico', defense: 'Defesa',
  guard: 'Guarda', passing: 'Passe', rebounding: 'Rebote', clutch: 'Clutch', contest: 'Contestar',
  cheer: 'Vitória', low: 'Derrota', stand: 'Parado',
}

export function LabFigures() {
  return (
    <main className="folha">
      <h2>Poses por década</h2>
      {(Object.keys(POSES) as Pose[]).map(pose => (
        <section key={pose}>
          <h3>{NOMES[pose]}</h3>
          <div className="folha__row">
            {ERAS.map((era, i) => (
              <figure key={era}>
                <Figure spec={{ pose, era, side: 'you', num: 8, ball: true, hair: (i % 3) as 0 | 1 | 2, band: i % 4 === 2, wrist: i % 2 === 0, sleeve: i > 4 }} />
                <figcaption>{era}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
      <h2>Lendas</h2>
      <div className="folha__row">
        {PLAYERS.filter((_, i) => i % 8 === 0).slice(0, 24).map(p => (
          <figure key={p.id}><Figure spec={legendLook(p)} /><figcaption>{p.name}</figcaption></figure>
        ))}
      </div>
      <h2>Adversário e de costas</h2>
      <div className="folha__row">
        <figure><Figure spec={{ pose: 'guard', era: '2010s', side: 'rival', num: 0 }} /><figcaption>Adversário</figcaption></figure>
        <figure><Figure spec={{ pose: 'defense', era: '2020s', side: 'rival', num: 12, hair: 1 }} /><figcaption>Adversário</figcaption></figure>
        <figure><Figure spec={{ pose: 'three', era: '2020s', side: 'you', num: 23, back: true, ball: true, sleeve: true }} /><figcaption>De costas</figcaption></figure>
      </div>
    </main>
  )
}
