// Every theme follows the rules of Coral, the original: the page is the same plain warm off-white, the ink is the same near-black, and the accent is the ONLY colour
// that changes. The accents are set to the same lightness and strength as Coral's (so each one fills a background, a button or a wash with the same weight),
// and `text` is the deeper take of the accent, with Coral's own relationship to it, for words on the light page.
const PAPER = '#efeeea'
const INK = '#0d0c11'
export const THEMES = [
  { id: 'coral', name: 'Coral', paper: PAPER, ink: INK, hot: '#ff5a45', text: '#d93a26' },
  { id: 'acid', name: 'Acid lime', paper: PAPER, ink: INK, hot: '#90bd00', text: '#698a02' },
  { id: 'bubblegum', name: 'Bubblegum', paper: PAPER, ink: INK, hot: '#ff72b7', text: '#cd3889' },
  { id: 'electric', name: 'Electric violet', paper: PAPER, ink: INK, hot: '#ad98ff', text: '#835ce6' },
  { id: 'tangerine', name: 'Tangerine pop', paper: PAPER, ink: INK, hot: '#fa8906', text: '#b86300' },
  { id: 'lagoon', name: 'Lagoon', paper: PAPER, ink: INK, hot: '#0dc7a0', text: '#059275' },
]

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')

export function savedTheme() {
  try {
    return localStorage.getItem('theme') || THEMES[0].id
  } catch {
    return THEMES[0].id
  }
}

export function applyTheme(id) {
  const theme = THEMES.find((t) => t.id === id) || THEMES[0]
  const style = document.documentElement.style
  style.setProperty('--paper', theme.paper)
  style.setProperty('--ink', theme.ink)
  style.setProperty('--ink-rgb', rgb(theme.ink))
  style.setProperty('--hot', theme.hot)
  style.setProperty('--hot-rgb', rgb(theme.hot))
  style.setProperty('--accent-text', theme.text)
  try {
    localStorage.setItem('theme', theme.id)
  } catch { /* private window: the choice just is not remembered */ }
}
