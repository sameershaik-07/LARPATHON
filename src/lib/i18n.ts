export type Locale = 'en' | 'hi'

const dict: Record<string, Record<Locale, string>> = {
  play: { en: 'PLAY', hi: 'खेलें' },
  howToPlay: { en: 'How to play', hi: 'कैसे खेलें' },
  focus: { en: 'FOCUS', hi: 'फोकस' },
  task: { en: 'TASK', hi: 'टास्क' },
  achievements: { en: 'Achievements', hi: 'उपलब्धियाँ' },
  settings: { en: 'settings', hi: 'सेटिंग्स' },
  dailyChallenge: { en: 'Daily challenge', hi: 'डेली चैलेंज' },
  shareCard: { en: 'SHARE CARD', hi: 'शेयर कार्ड' },
  focusPlan: { en: 'FOCUS PLAN', hi: 'फोकस प्लान' },
  challenge: { en: 'CHALLENGE', hi: 'चैलेंज' },
  playAgain: { en: 'PLAY AGAIN', hi: 'फिर खेलें' },
}

export function t(key: string, locale: Locale = 'en'): string {
  return dict[key]?.[locale] ?? dict[key]?.en ?? key
}
