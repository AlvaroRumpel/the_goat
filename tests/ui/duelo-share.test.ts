import { afterEach, expect, test, vi } from 'vitest'
import { share } from '../../src/ui/duelo/share'

afterEach(() => vi.unstubAllGlobals())
const nav = (o: object) => vi.stubGlobal('navigator', o)
const copies = () => { const written: string[] = []; return { written, clipboard: { writeText: async (s: string) => { written.push(s) } } } }

test('compartilha pelo aparelho, com o endereço separado do texto', async () => {
  const sent: object[] = []
  nav({ share: async (d: object) => { sent.push(d) } })
  expect(await share('Vem', 'https://x.test/#duelo=ABC234')).toBe('shared')
  expect(sent).toEqual([{ text: 'Vem', url: 'https://x.test/#duelo=ABC234' }])
})
test('cancelar não copia nada', async () => {
  const c = copies()
  nav({ share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }) }, clipboard: c.clipboard })
  expect(await share('Vem', 'u')).toBe('cancelled')
  expect(c.written).toEqual([])
})
test('sem compartilhar, ou com ele quebrado, copia texto e endereço', async () => {
  const c = copies()
  nav({ clipboard: c.clipboard })
  expect(await share('Vem', 'u')).toBe('copied')
  nav({ share: async () => { throw new Error('NotAllowed') }, clipboard: c.clipboard })
  expect(await share('Vem', 'u')).toBe('copied')
  expect(c.written).toEqual(['Vem u', 'Vem u'])
})
test('sem os dois, avisa que falhou', async () => {
  nav({})
  expect(await share('Vem', 'u')).toBe('failed')
})
