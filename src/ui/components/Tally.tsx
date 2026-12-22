import { t, type Lang } from '../../i18n'

/** Títulos riscados a giz na parede, de cinco em cinco. */
export function Tally({ n, lang }: { n: number; lang: Lang }) {
  return (
    <div className="tally">
      {Array.from({ length: Math.ceil(n / 5) }, (_, g) => (
        <svg key={g} viewBox={`0 0 ${Math.min(5, n - g * 5) * 9 + 2} 34`} aria-hidden="true">
          {Array.from({ length: Math.min(4, n - g * 5) }, (_, i) => <path key={i} d={`M${7 + i * 9} ${3 + (i % 2) * 2}L${5 + i * 9 + (i % 3)} ${31 - (i % 2)}`} />)}
          {n - g * 5 >= 5 && <path d="M1 27L45 7" />}
        </svg>
      ))}
      <b>{t(lang, n === 1 ? 'titles.one' : 'titles.many', { n })}</b>
    </div>
  )
}
