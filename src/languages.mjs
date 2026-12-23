import en from './locales/en.json' with { type: 'json' }
import es from './locales/es.json' with { type: 'json' }
import pt from './locales/pt.json' with { type: 'json' }

export const messages = { en, es, pt }
export const languages = Object.keys(messages)
