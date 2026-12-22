// A situação que a lista da Home mostra é a última tela vista neste aparelho. Quem estava esperando pode já ter a vez.
import { duelApi } from './api'
import { duelStep, syncLocal } from './step'
import { duelLang, listDuels, loadDuel, saveDuel } from './store'

export async function checkWaiting(): Promise<void> {
  await Promise.all(listDuels().filter(d => !d.over && d.last === 'wait').slice(0, 5).map(async d => {
    const r = await duelApi.read(d.code, d.key), now = loadDuel(d.code)
    if (!now) return
    if (!r.ok) { if (r.error === 'missing' || r.error === 'expired') saveDuel({ ...now, over: true }) }
    else if ('me' in r.data) { const n = syncLocal(now, r.data, duelLang()); saveDuel({ ...n, last: duelStep(n, r.data) }) }
  }))
}
