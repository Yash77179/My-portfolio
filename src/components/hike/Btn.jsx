import './btn.css'

// Two cells, a label and an icon. On hover the label rolls down as a copy drops in from above,
// the icon slides out to the right as another arrives, and the colours change over.
export default function Btn({ children, icon = '→', as, href, tone = 'line', className = '', external, ...rest }) {
  const Tag = as || (href ? 'a' : 'button')
  const link = href && external !== false && !href.startsWith('mailto:') ? { target: '_blank', rel: 'noreferrer' } : {}
  return (
    <Tag className={`xb xb-${tone} ${className}`} href={href} {...(Tag === 'button' ? { type: rest.type || 'button' } : link)} {...rest}>
      <span className="xb-text"><span data-text={children}>{children}</span></span>
      <span className="xb-icon" aria-hidden="true"><span data-text={icon}>{icon}</span></span>
    </Tag>
  )
}

// The header's menu button: label cell and a cell of two lines that run through like a loading bar.
export function MenuButton(props) {
  return (
    <button type="button" className="xm" aria-haspopup="dialog" {...props}>
      <span className="xm-text">Menu</span>
      <span className="xm-icon" aria-hidden="true"><i /><i /></span>
    </button>
  )
}
