import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Label, Wipe } from './blocks'
import Btn from './Btn'
import { projects } from '../../data/portfolioData'
import './extras.css'

gsap.registerPlugin(ScrollTrigger)

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* two bands of words that run against each other and surge when you scroll */
export function Ticker() {
  const ref = useRef(null)
  useEffect(() => {
    if (calm()) return
    const ctx = gsap.context(() => {
      const loops = gsap.utils.toArray('.band > div').map((row, i) =>
        gsap.fromTo(row, { xPercent: i ? -50 : 0 }, { xPercent: i ? 0 : -50, duration: 24, ease: 'none', repeat: -1 }))
      ScrollTrigger.create({
        trigger: ref.current,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => {
          const boost = 1 + Math.min(6, Math.abs(self.getVelocity()) / 250)
          loops.forEach((loop) => gsap.fromTo(loop, { timeScale: boost }, { timeScale: 1, duration: 1.2, overwrite: true }))
        },
      })
    }, ref)
    return () => ctx.revert()
  }, [])
  const rows = [
    ['React', 'Flutter', 'Node.js', 'TypeScript', 'AWS', 'MongoDB'],
    ['Available for hire', 'Full-stack', 'Web & mobile', 'B.Tech CSE'],
  ]
  return (
    <div className="x-ticker" ref={ref} aria-hidden="true">
      {rows.map((words, i) => (
        <div className="band" key={i}>
          <div>{[...words, ...words, ...words, ...words].map((w, n) => <span key={n}>{w}<i /></span>)}</div>
        </div>
      ))}
    </div>
  )
}

/* figures that count up when they arrive */
export function Numbers() {
  const ref = useRef(null)
  useEffect(() => {
    if (calm()) return
    const ctx = gsap.context(() => {
      gsap.utils.toArray('b[data-to]').forEach((el) => {
        const { to, digits, suffix } = el.dataset
        const state = { v: 0 }
        gsap.to(state, {
          v: Number(to), duration: 1.8, ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 92%' },
          onUpdate: () => { el.textContent = state.v.toFixed(Number(digits)) + suffix },
        })
      })
    }, ref)
    return () => ctx.revert()
  }, [])
  const items = [
    [projects.length, 0, '', 'projects shipped'],
    [8.42, 2, '', 'CGPA at LPU'],
    [150, 0, '+', 'DSA problems solved'],
    [3, 0, '', 'certificates, all verifiable'],
  ]
  return (
    <ul className="x-numbers" ref={ref}>
      {items.map(([to, digits, suffix, label]) => (
        <li key={label}><b data-to={to} data-digits={digits} data-suffix={suffix}>{to.toFixed(digits)}{suffix}</b><span>{label}</span></li>
      ))}
    </ul>
  )
}

export { default as AskMe } from './AskMe'
export { default as Toolbox } from './Toolbox'

const REASONS = ['I’m hiring', 'I have a project', 'Just saying hi']

export function TalkToMe({ email, resume }) {
  const [reason, setReason] = useState(REASONS[0])
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState(false)

  const send = (e) => {
    e.preventDefault()
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(`${reason} (from your portfolio)`)}&body=${encodeURIComponent(message)}`
  }
  const copy = () => navigator.clipboard.writeText(email).then(() => {
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  })
  const links = [
    ['GitHub', 'Read the code', 'https://github.com/Yash77179'],
    ['LinkedIn', 'Connect with me', 'https://www.linkedin.com/in/yash-patil-dev'],
    ['LeetCode', 'See the problem solving', 'https://leetcode.com/u/yash7717/'],
    ['Resume', 'The one-page version', resume],
  ]

  return (
    <section id="campfire" className="x-talk">
      <div className="top-line">
        <Label>Talk to me</Label>
        <Wipe lines={['Talk to me']} />
      </div>
      <div className="cols">
        <form onSubmit={send}>
          <p>What brings you here?</p>
          <div className="chips">
            {REASONS.map((r) => <button type="button" key={r} aria-pressed={reason === r} onClick={() => setReason(r)}>{r}</button>)}
          </div>
          <label htmlFor="x-message">Your message</label>
          <textarea id="x-message" rows="4" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Hey Yash, …" />
          <div className="actions">
            <Btn tone="white" type="submit">Open in my email app</Btn>
            <Btn tone="light" icon={copied ? '✓' : '⧉'} onClick={copy}>{copied ? 'Copied' : 'Copy email'}</Btn>
          </div>
          <a className="address" href={`mailto:${email}`}>{email}</a>
        </form>
        <ul>
          {links.map(([name, hint, href]) => (
            <li key={name}>
              <a href={href} target="_blank" rel="noreferrer">
                <b>{name}</b><span>{hint}</span><em>↗</em>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
