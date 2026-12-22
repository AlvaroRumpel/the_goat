import { shownAttrs, type EvolutionNews } from '../engine/growth'
import { effectiveOverall } from '../engine/season'
import { SLOT_ORDER, type Build, type SeasonResult, type SlotId } from '../engine/types'
import { t, type Lang } from '../i18n'
import { activeBuild, type GameState } from '../state'

type Me = Pick<GameState, 'build' | 'growth' | 'age'>

export function ovrNow(me: Me): number {
  const b = activeBuild(me)
  return effectiveOverall(b.overall, me.age, b.attributes.physical)
}

/** Valor de hoje e teto de cada atributo, na ordem do jogo. */
export function attrRows(me: Me): { slot: SlotId; now: number; ceil: number }[] {
  const g = me.growth, now = g && shownAttrs(g)
  return SLOT_ORDER.map(slot => (g && now
    ? { slot, now: now[slot], ceil: g.ceil[slot] }
    : { slot, now: me.build!.attributes[slot], ceil: me.build!.attributes[slot] }))
}

/** Overall de uma temporada já jogada; save anterior à evolução não gravou, então vale a curva de idade. */
export const seasonOvr = (build: Build, s: SeasonResult): number =>
  s.ovr ?? effectiveOverall(build.overall, s.age, build.attributes.physical)

export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '')

export const ptsLine = (ppg: number, prev: number | null): string =>
  (prev === null ? '' : `${prev.toFixed(1)} → `) + ppg.toFixed(1)

export function newsText(lang: Lang, news: EvolutionNews): string {
  return t(lang, 'evo.news.' + news.kind, {
    ...('slot' in news && { attr: t(lang, 'slot.' + news.slot) }),
    ...('playerName' in news && { player: news.playerName }),
    ...('value' in news && { n: news.value }),
  })
}
