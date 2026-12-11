// Each theme: the page, the dark colour, the loud colour, and a deeper take on it for text on the light page.
export const THEMES = [
  { id: 'acid', name: 'Acid lime', paper: '#f4f5e6', ink: '#11120c', hot: '#c6ff1a', text: '#4a6b00' },
  { id: 'bubblegum', name: 'Bubblegum', paper: '#fff0f6', ink: '#2a0a3d', hot: '#ff4fa8', text: '#c4106a' },
  { id: 'electric', name: 'Electric violet', paper: '#eff0ff', ink: '#0c0a2e', hot: '#9d85ff', text: '#4b2bdb' },
  { id: 'tangerine', name: 'Tangerine pop', paper: '#fff5dc', ink: '#101c3a', hot: '#ff9d14', text: '#a85a00' },
  { id: 'lagoon', name: 'Lagoon', paper: '#e8fbf5', ink: '#052a2c', hot: '#12e6b0', text: '#00735a' },
  { id: 'coral', name: 'Coral', paper: '#efeeea', ink: '#0d0c11', hot: '#ff5a45', text: '#d93a26' },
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
