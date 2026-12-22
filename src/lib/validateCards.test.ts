import { describe, expect, it } from 'vitest'
import { validateCards } from './validateCards'

function raw(id: string, sender = 'friend') {
  return {
    id,
    app: 'Discord',
    sender,
    text: 'new meme',
    priority: 'can-ignore',
    tone: 'noise',
  }
}

describe('validateCards', () => {
  it('dedupes repeated ids while keeping the first occurrence', () => {
    const cards = validateCards([raw('same'), raw('same'), raw('same')], 10)
    expect(cards.map((c) => c.id)).toEqual(['same', 'same-2', 'same-3'])
  })

  it('falls back to generated ids and avoids colliding with them', () => {
    const cards = validateCards([raw('ai-2'), raw(''), raw('')], 10)
    expect(cards.map((c) => c.id)).toEqual(['ai-2', 'ai-2-2', 'ai-3'])
  })

  it('rejects disallowed apps and empty text', () => {
    expect(() => validateCards([{ ...raw('x'), app: 'Unknown' }], 10)).toThrow()
    expect(() => validateCards([{ ...raw('x'), text: '   ' }], 10)).toThrow()
  })
})
