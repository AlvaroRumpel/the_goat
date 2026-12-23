// A situação que a lista da Home mostra é a última tela vista neste aparelho. Quem estava esperando pode já ter a vez,
// e quem terminou pode ter um pedido de revanche.
import { duelApi } from './api'
import { duelStep, syncLocal } from './step'
import { duelLang, listDuels, loadDuel, mayChange, saveDuel } from './store'

export async function checkWaiting(): Promise<void> {
  await Promise.all(listDuels().filter(mayChange).sort((a, b) => +(b.last === 'wait') - +(a.last === 'wait')).slice(0, 5).map(async d => {
    const r = await duelApi.read(d.code, d.key), now = loadDuel(d.code)
    if (!now) return
    if (!r.ok) { if (now.last === 'wait' && (r.error === 'missing' || r.error === 'expired')) saveDuel({ ...now, over: true }) }
    else if ('me' in r.data) { const n = syncLocal(now, r.data, duelLang()); saveDuel({ ...n, last: duelStep(n, r.data) }) }
  }))
}
