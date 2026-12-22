import { expect, test } from 'vitest'
import { surname } from '../../src/ui/minigames/fmt'

test('sobrenome pula o sufixo', () => {
  expect(['Michael Porter Jr.', 'Trey Murphy III', 'Shai Gilgeous-Alexander', 'Nenê'].map(surname))
    .toEqual(['Porter', 'Murphy', 'Gilgeous-Alexander', 'Nenê'])
})
