import { ScrollTrigger } from 'gsap/ScrollTrigger'
// The guided tour: take the visitor to a part of the website while the assistant talks about it.
// HikePage hands over its smooth scroller once (registerScroller); goTo(place) scrolls there and lights the place up for a moment.

let scroller = null
export const registerScroller = (lenis) => { scroller = lenis; return () => { if (scroller === lenis) scroller = null } }

// HikePage hands over how to open and close a project's full case study, so the assistant can take the visitor inside a project
let details = null
export const registerDetails = (api) => { details = api; return () => { if (details === api) details = null } }

const SECTIONS = { about: '#hiker', stack: '#stack', toolbox: '#toolbox', projects: '#projects', journey: '#history', certificates: '#proof', contact: '#campfire' }
const PROJECTS = { exanor: /exanor/i, careerbridge: /career ?bridge/i, recipe: /recipe/i, deadlock: /deadlock/i }

// The projects are one pinned sideways reel: each project's place is how far along the track it starts (the same sum the reel's own arrows use).
function projectSpot(name) {
  const section = document.querySelector('#projects')
  const track = section?.querySelector('.cr-track')
  const stage = section?.firstElementChild
  if (!track || !stage) return null
  const items = [...track.children]
  const at = items.findIndex((el) => PROJECTS[name].test(el.querySelector('.pr-name, h3')?.textContent || ''))
  if (at < 0) return null
  const pinned = stage.style.height !== '' // on a phone the reel is not pinned: the projects are simply stacked
  if (!pinned) return { y: items[at].getBoundingClientRect().top + window.scrollY - 72, el: items[at] }
  const base = items[0].offsetLeft
  const travel = Math.max(0, track.scrollWidth - stage.clientWidth)
  const left = Math.min(items[at].offsetLeft - base, travel)
  return { y: stage.getBoundingClientRect().top + window.scrollY + left, el: items[at] }
}

let spotted = null
let spotTimer = 0
function light(el) {
  if (!el) return
  spotted?.classList.remove('tour-spot')
  clearTimeout(spotTimer)
  el.classList.add('tour-spot')
  spotted = el
  spotTimer = setTimeout(() => { el.classList.remove('tour-spot'); if (spotted === el) spotted = null }, 3200)
}

// Scrolls to a place; resolves to what was found (false if the page has no such place).
// inside an open case study: scroll its own panel (not the page) to a section, slowly enough to read along
const CASE = { summary: '.cs-intro', problem: '.cs-grid', features: '.cs-stack', layers: '.cs-parts', result: '.cs-result', process: '.cs-process', screens: '.cs-screens' }
let caseRaf = 0
function caseTo(part) {
  const box = document.querySelector('.cs-scroll')
  if (!box) return false
  const feature = /^feature-(\d)$/.exec(part)
  const el = feature ? box.querySelectorAll('.cs-stack article')[Number(feature[1]) - 1] : box.querySelector(CASE[part] || '')
  if (!el) return false
  const from = box.scrollTop
  const to = Math.max(0, Math.round(el.getBoundingClientRect().top - box.getBoundingClientRect().top + from - 70))
  cancelAnimationFrame(caseRaf)
  const t0 = performance.now()
  const run = (now) => {
    const k = Math.min(1, (now - t0) / 1600)
    box.scrollTop = from + (to - from) * (1 - Math.pow(1 - k, 3))
    if (k < 1) caseRaf = requestAnimationFrame(run)
  }
  caseRaf = requestAnimationFrame(run)
  return true
}

export function goTo(place) {
  const part = /^case-(.+)$/.exec(place)
  if (part) { clearPart(); return caseTo(part[1]) }
  const inside = /^open-(.+)$/.exec(place)
  if (inside && details) { clearPart(); return details.open(inside[1]) }
  details?.close() // any other stop leaves the case study first
  let y = null
  let el = null
  if (PROJECTS[place]) {
    const spot = projectSpot(place)
    if (spot) { y = spot.y; el = spot.el }
  } else if (SECTIONS[place]) {
    el = document.querySelector(SECTIONS[place])
    if (el) y = el.getBoundingClientRect().top + window.scrollY
  }
  if (y == null) return false
  resetText()
  const to = Math.max(0, Math.round(y) + (PROJECTS[place] ? 6 : 0)) // a few pixels into the reel so the project's own entrance plays
  if (scroller) scroller.scrollTo(to, { duration: 1.7, force: true, easing: (t) => 1 - Math.pow(1 - t, 4) })
  else window.scrollTo({ top: to, behavior: 'smooth' })
  light(el)
  setTimeout(() => ScrollTrigger.update(), 1900)
  return true
}

// Which side of the screen the place is easiest to see from: the bot goes to the other side
export const placeName = {
  about: 'Who Yash is', stack: 'The tech stack', toolbox: 'The toolbox', projects: 'The projects', exanor: 'Exanor', careerbridge: 'CareerBridge',
  'open-exanor': 'Exanor, the case study', 'open-careerbridge': 'CareerBridge, the case study', 'open-recipe': 'Recipe Sharing Portal, the case study', 'open-deadlock': 'Deadlock Simulator, the case study',
  'case-summary': 'Case study, the idea', 'case-problem': 'Case study, the problem', 'case-features': 'Case study, what it does', 'case-feature-1': 'Case study, feature one', 'case-feature-2': 'Case study, feature two', 'case-feature-3': 'Case study, feature three', 'case-feature-4': 'Case study, feature four', 'case-layers': 'Case study, how it is built', 'case-result': 'Case study, the result', 'case-process': 'Case study, the process',
  recipe: 'Recipe Sharing Portal', deadlock: 'Deadlock Detection Simulator', journey: 'The journey', certificates: 'Certificates', contact: 'Get in touch',
}

// ── the parts of a project, one after another ──
// While the assistant describes a project, each part of it is lit as the words get to it: when and what kind, the name, what it is, what it is built with, the links.
const PARTS = [null, ['.pr-hero'], ['.pr-row', 0], ['.pr-row', 1], ['.pr-links']]
export const PROJECT_PARTS = PARTS.length
let partEl = null
let seenText = ''
// The project reel is two pages side by side (the picture, then the words). The picture is shown first; as the assistant moves on to the words, the reel slides along
// so the text page fills the screen, and each part of it is outlined as it is described.
export function showPart(place, n) {
  if (!PROJECTS[place]) return
  const section = document.querySelector('#projects')
  const item = [...(section?.querySelectorAll('.cr-item') || [])].find((el) => PROJECTS[place].test(el.querySelector('.pr-name')?.textContent || ''))
  if (!item) return
  const part = PARTS[Math.min(n, PARTS.length - 1)]
  partEl?.classList.remove('tour-part')
  partEl = null
  if (!part) return
  const text = item.querySelector('.pr-text')
  const track = section.querySelector('.cr-track')
  const stage = section.firstElementChild
  if (text && track && stage?.style.height && seenText !== place) {
    seenText = place
    const base = track.children[0].offsetLeft
    const travel = Math.max(0, track.scrollWidth - stage.clientWidth)
    const at = (item.offsetLeft - base) + (text.getBoundingClientRect().left - item.getBoundingClientRect().left)
    const y = stage.getBoundingClientRect().top + window.scrollY + Math.min(Math.max(0, at - 20), travel)
    if (scroller) scroller.scrollTo(y, { duration: 1.3, force: true })
  }
  const [sel, nth = 0] = part
  const el = item.querySelectorAll(sel)[nth]
  if (!el) return
  el.classList.add('tour-part')
  partEl = el
}
export function clearPart() { partEl?.classList.remove('tour-part'); partEl = null }
export const resetText = () => { seenText = '' }
