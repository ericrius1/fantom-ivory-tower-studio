import { spoken } from '../data/curriculum'

export const canSpeak = 'speechSynthesis' in window

export function say(text: string) {
  if (!canSpeak) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(spoken(text.replace(/[[\]<>]/g, '')))
  u.lang = 'en-US'
  u.rate = 0.95
  window.speechSynthesis.speak(u)
}

export const hush = () => canSpeak && window.speechSynthesis.cancel()
