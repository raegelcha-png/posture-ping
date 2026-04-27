import { run } from 'uebersicht'

export const command = "bash $HOME/.posture-widget/poll.sh"
export const refreshFrequency = 4000

const loadJSON = (key, fallback) => {
  try {
    if (typeof localStorage === 'undefined') return fallback
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch { return fallback }
}
const saveJSON = (key, val) => {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(key, JSON.stringify(val)) } catch {}
}

const savedPos = loadJSON('posture-pos', { x: null, y: 40 })

export const initialState = {
  pos: savedPos, output: '', error: null,
  sending: null, sentAt: null, sentMsg: null, sendErr: null,
  pressed: null, lastSeenTime: null
}

export const updateState = (event, prev) => {
  if (!event) return prev
  switch (event.type) {
    case 'SET_POS':    return { ...prev, pos: { x: event.x, y: event.y } }
    case 'SENDING':    return { ...prev, sending: event.id, sendErr: null }
    case 'SENT':       return { ...prev, sending: null, sentAt: Date.now(), sentMsg: event.label }
    case 'SEND_ERR':   return { ...prev, sending: null, sendErr: event.err }
    case 'PRESS':      return { ...prev, pressed: event.id }
    case 'PRESS_END':  return { ...prev, pressed: null }
    case 'MARK_SEEN':  return { ...prev, lastSeenTime: event.t }
    case 'UB/COMMAND_RAN': return { ...prev, output: event.output, error: event.error }
    default: return prev
  }
}

export const className = `top: 0; left: 0; width: 0; height: 0;`

const C = {
  label:  'rgba(235,235,245,0.96)',
  label2: 'rgba(235,235,245,0.62)',
  label3: 'rgba(235,235,245,0.32)',
  accent: '#0a84ff',
  danger: '#ff453a',
  ok:     '#30d158'
}

// roster — recipient is whoever in the roster isn't `me`.
const ROSTER = ['Raegel', 'Su Wen']

const PRESETS = [
  { id: 'posture', emoji: '🪑', label: 'Posture', msg: 'Sit up straight', tint: '#7aa6ff' },
  { id: 'water',   emoji: '💧', label: 'Water',   msg: 'Drink water',     tint: '#64d2ff' },
  { id: 'toilet',  emoji: '🚽', label: 'Toilet',  msg: 'Toilet break',    tint: '#bf5af2' },
  { id: 'coffee',  emoji: '☕️', label: 'Coffee',  msg: 'Coffee break',    tint: '#ff9f0a' }
]

const shellEscape = (s) => `'${String(s).replace(/'/g, "'\\''")}'`

const fmtAgo = (raw) => {
  if (!raw) return ''
  let t
  if (typeof raw === 'number') t = raw < 1e12 ? raw * 1000 : raw
  else { const n = Number(raw); t = !isNaN(n) ? (n < 1e12 ? n * 1000 : n) : Date.parse(raw) }
  if (!t || isNaN(t)) return ''
  const d = Math.floor((Date.now() - t) / 1000)
  if (d < 5) return 'just now'
  if (d < 60) return `${d}s ago`
  if (d < 3600) return `${Math.floor(d / 60)}m ago`
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`
  return `${Math.floor(d / 86400)}d ago`
}

const initialOf = (name) => {
  const n = String(name || '').trim()
  if (!n) return '?'
  const parts = n.split(/\s+/)
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : n.slice(0, 2).toUpperCase()
}

// deterministic per-name hue for avatar gradient
const hueOf = (name) => {
  let h = 0
  for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h % 360
}

const STYLE_TAG = `
@keyframes pp-pulse { 0% { box-shadow: 0 0 0 0 rgba(10,132,255,0.55); } 70% { box-shadow: 0 0 0 6px rgba(10,132,255,0); } 100% { box-shadow: 0 0 0 0 rgba(10,132,255,0); } }
@keyframes pp-idle-dot { 0%,100% { opacity: 0.35; transform: scale(1); } 50% { opacity: 0.95; transform: scale(1.15); } }
@keyframes pp-toast-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
@keyframes pp-burst { 0% { transform: scale(0.6); opacity: 0.55; } 100% { transform: scale(2.2); opacity: 0; } }
.pp-btn { transition: transform 0.12s cubic-bezier(.2,.8,.2,1), background 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease; }
.pp-btn:hover { transform: translateY(-1px); }
.pp-btn:hover .pp-emoji { transform: scale(1.06); }
.pp-emoji { transition: transform 0.18s cubic-bezier(.2,.8,.2,1); }
`

const Avatar = ({ name, size = 14, glow = false }) => {
  const h = hueOf(name)
  return (
    <div style={{
      width: size, height: size, borderRadius: 999, flexShrink: 0,
      background: `linear-gradient(135deg, hsla(${h},70%,60%,0.95), hsla(${(h+30)%360},70%,45%,0.95))`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.54, fontWeight: 700, color: '#fff', letterSpacing: 0.2,
      boxShadow: glow ? '0 0 10px rgba(10,132,255,0.35)' : 'none'
    }}>{initialOf(name)}</div>
  )
}

export const render = ({ output, error, pos, sending, sentAt, sentMsg, sendErr, pressed, lastSeenTime }, dispatch) => {
  const width = 256
  const yPos = (pos && pos.y != null) ? pos.y : 40
  const xPos = (pos && pos.x != null)
    ? pos.x
    : (typeof window !== 'undefined' ? window.innerWidth - width - 40 : 40)

  let state = {}
  if (output) { try { state = JSON.parse(output) } catch {} }
  const me = state.me || '—'
  const recipient = ROSTER.find(n => n.toLowerCase() !== String(me).toLowerCase()) || 'teammate'
  const lastTitle = state.lastTitle || ''
  const lastMsg   = state.lastMsg || ''
  const lastTime  = state.lastTime
  const lastFromOther = lastTitle && lastTitle.toLowerCase() !== String(me).toLowerCase()
  const newCount = Number(state.newCount) || 0
  const isUnread = lastFromOther && lastTime && (!lastSeenTime || String(lastTime) !== String(lastSeenTime))
  const recentlySent = sentAt && (Date.now() - sentAt) < 2200

  const rootStyle = {
    position: 'fixed', left: xPos, top: yPos, width,
    padding: '13px 14px 12px',
    background: 'rgba(22, 22, 28, 0.70)',
    borderRadius: 14,
    color: '#f5f5f7',
    fontFamily: "-apple-system, 'SF Pro Text', 'Helvetica Neue', sans-serif",
    WebkitBackdropFilter: 'blur(30px) saturate(180%)',
    backdropFilter: 'blur(30px) saturate(180%)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.38), inset 0 0 0 0.5px rgba(255,255,255,0.08)',
    fontSize: 11, lineHeight: 1.35, userSelect: 'none', overflow: 'hidden'
  }

  const startDrag = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    const sx = e.clientX, sy = e.clientY
    const ox = xPos, oy = yPos
    let lx = ox, ly = oy
    document.body.style.cursor = 'grabbing'
    const onMove = (ev) => {
      lx = ox + ev.clientX - sx; ly = oy + ev.clientY - sy
      dispatch({ type: 'SET_POS', x: lx, y: ly })
    }
    const onUp = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      document.body.style.cursor = ''
      saveJSON('posture-pos', { x: lx, y: ly })
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const sendPing = (preset) => {
    if (sending) return
    dispatch({ type: 'SENDING', id: preset.id })
    const cmd = `bash $HOME/.posture-widget/send.sh ${shellEscape(recipient)} ${shellEscape(preset.msg)}`
    try {
      const p = run(cmd)
      if (p && typeof p.then === 'function') {
        p.then(() => dispatch({ type: 'SENT', label: preset.label }))
         .catch((err) => dispatch({ type: 'SEND_ERR', err: String(err) }))
      } else {
        dispatch({ type: 'SENT', label: preset.label })
      }
    } catch (err) {
      dispatch({ type: 'SEND_ERR', err: String(err) })
    }
  }

  // ── HEADER ────────────────────────────────────────────────────────────
  const youHue = hueOf(recipient)
  const recipientChip = (
    <div title={`pinging ${recipient}`} style={{
      display: 'flex', alignItems: 'center', gap: 5,
      padding: '2px 8px 2px 2px', borderRadius: 999,
      background: `linear-gradient(135deg, hsla(${youHue},70%,55%,0.18), hsla(${(youHue+40)%360},70%,40%,0.10))`,
      border: `0.5px solid hsla(${youHue},70%,60%,0.30)`
    }}>
      <Avatar name={recipient} size={14} />
      <span style={{ fontSize: 9.5, color: C.label, fontWeight: 600 }}>{recipient}</span>
      <div style={{
        width: 5, height: 5, borderRadius: 999, marginLeft: 1, background: C.ok,
        animation: 'pp-idle-dot 2.4s ease-in-out infinite'
      }} />
    </div>
  )

  const senderChip = (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 5,
      padding: '2px 7px 2px 2px', borderRadius: 999,
      background: 'rgba(255,255,255,0.05)',
      border: '0.5px solid rgba(255,255,255,0.07)'
    }}>
      <Avatar name={me} size={14} />
      <span style={{ fontSize: 9.5, color: C.label2, fontWeight: 500 }}>{me}</span>
    </div>
  )

  const arrow = (
    <svg width="14" height="8" viewBox="0 0 14 8" style={{ flexShrink: 0, opacity: 0.55 }}>
      <path d="M1 4 L11 4 M8 1 L11 4 L8 7" stroke={C.label2} strokeWidth="1.1"
            fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )

  const brandMark = (
    <div
      onMouseDown={startDrag}
      title="Drag to move · Posture Improvement Plan"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        marginBottom: 8,
        cursor: 'grab',
        padding: '2px 0'
      }}
    >
      <svg width="10" height="14" viewBox="0 0 10 14" style={{ flexShrink: 0, opacity: 0.4 }}>
        {[[3,3],[7,3],[3,7],[7,7],[3,11],[7,11]].map(([cx,cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="1" fill="rgba(255,255,255,0.7)" />
        ))}
      </svg>
      <span style={{
        fontSize: 14,
        fontWeight: 800,
        letterSpacing: 1.2,
        background: `linear-gradient(135deg, ${C.accent}, #5e9bff)`,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        color: 'transparent',
        lineHeight: 1
      }}>PIP</span>
      <span style={{
        fontSize: 8.5,
        color: C.label3,
        letterSpacing: 0.6,
        textTransform: 'uppercase',
        lineHeight: 1
      }}>Posture Improvement Plan</span>
    </div>
  )

  const header = (
    <div onMouseDown={startDrag} style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      paddingBottom: 9, marginBottom: 10,
      borderBottom: '0.5px solid rgba(255,255,255,0.08)',
      cursor: 'grab', gap: 6
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
        {senderChip}{arrow}{recipientChip}
      </div>
      {newCount > 0 && (
        <div style={{
          minWidth: 16, height: 16, padding: '0 5px', borderRadius: 999,
          background: C.accent, color: '#fff', fontSize: 9.5, fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontVariantNumeric: 'tabular-nums', letterSpacing: 0.2,
          animation: 'pp-pulse 1.8s ease-out infinite'
        }}>{newCount > 99 ? '99+' : newCount}</div>
      )}
    </div>
  )

  // ── BUTTONS (2×2) ─────────────────────────────────────────────────────
  const buttonCard = (p) => {
    const active = sending === p.id
    const isPressed = pressed === p.id
    const justSent = recentlySent && sentMsg === p.label
    const dim = sending && !active
    return (
      <div key={p.id} className="pp-btn"
        onClick={() => sendPing(p)}
        onMouseDown={() => dispatch({ type: 'PRESS', id: p.id })}
        onMouseUp={() => dispatch({ type: 'PRESS_END' })}
        onMouseLeave={() => dispatch({ type: 'PRESS_END' })}
        title={`${p.label} → ${recipient}: "${p.msg}"`}
        style={{
          position: 'relative', padding: '12px 6px 9px',
          borderRadius: 10, cursor: active ? 'wait' : 'pointer', textAlign: 'center',
          background: justSent
            ? `linear-gradient(135deg, ${p.tint}33, ${p.tint}14)`
            : active ? 'rgba(10,132,255,0.18)' : 'rgba(255,255,255,0.045)',
          border: justSent
            ? `0.5px solid ${p.tint}66`
            : active ? '0.5px solid rgba(10,132,255,0.45)' : '0.5px solid rgba(255,255,255,0.07)',
          boxShadow: justSent ? `0 0 14px ${p.tint}44, inset 0 0 0 0.5px ${p.tint}55` : 'none',
          transform: isPressed ? 'scale(0.96)' : 'scale(1)',
          opacity: dim ? 0.42 : 1, overflow: 'hidden'
        }}>
        {justSent && (
          <div style={{
            position: 'absolute', left: '50%', top: '50%',
            width: 60, height: 60, marginLeft: -30, marginTop: -30,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${p.tint}55 0%, ${p.tint}00 65%)`,
            animation: 'pp-burst 0.7s ease-out forwards', pointerEvents: 'none'
          }} />
        )}
        <div className="pp-emoji" style={{
          fontSize: 22, lineHeight: 1, marginBottom: 5,
          filter: dim ? 'grayscale(0.4)' : 'none'
        }}>{p.emoji}</div>
        <div style={{
          fontSize: 10, fontWeight: 600, letterSpacing: 0.3, textTransform: 'uppercase',
          color: justSent ? p.tint : (active ? C.accent : C.label)
        }}>{p.label}</div>
      </div>
    )
  }

  const buttonGrid = (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
      {PRESETS.map(buttonCard)}
    </div>
  )

  // ── INBOX / FEEDBACK ROW ──────────────────────────────────────────────
  let inboxRow
  if (sendErr) {
    inboxRow = (
      <div style={{
        display: 'flex', alignItems: 'center', gap: 7,
        padding: '7px 9px', borderRadius: 8,
        background: 'rgba(255,69,58,0.10)',
        border: '0.5px solid rgba(255,69,58,0.25)',
        color: C.danger, fontSize: 10
      }}>
        <span style={{ fontWeight: 600, letterSpacing: 0.3 }}>err</span>
        <span style={{ opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {String(sendErr).slice(0, 60)}
        </span>
      </div>
    )
  } else if (recentlySent) {
    inboxRow = (
      <div style={{
        display: 'flex', alignItems: 'center', gap: 7,
        padding: '7px 9px', borderRadius: 8,
        background: 'rgba(48,209,88,0.10)',
        border: '0.5px solid rgba(48,209,88,0.25)',
        color: C.ok, fontSize: 10.5, fontWeight: 500,
        animation: 'pp-toast-in 0.18s ease-out'
      }}>
        <svg width="11" height="11" viewBox="0 0 11 11" style={{ flexShrink: 0 }}>
          <path d="M2 5.6 L4.4 8 L9 3.4" stroke={C.ok} strokeWidth="1.6"
                fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>sent <span style={{ color: C.label2, fontWeight: 400 }}>·</span> {sentMsg} → {recipient}</span>
      </div>
    )
  } else if (lastFromOther) {
    inboxRow = (
      <div onClick={() => dispatch({ type: 'MARK_SEEN', t: lastTime })} style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '7px 9px', borderRadius: 8,
        background: isUnread ? 'rgba(10,132,255,0.10)' : 'rgba(255,255,255,0.035)',
        border: isUnread ? '0.5px solid rgba(10,132,255,0.30)' : '0.5px solid rgba(255,255,255,0.06)',
        cursor: isUnread ? 'pointer' : 'default'
      }}>
        <Avatar name={lastTitle} size={20} glow={isUnread} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: 11, fontWeight: 500, color: C.label,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
          }}>{lastMsg || lastTitle}</div>
          <div style={{
            fontSize: 9, color: C.label3, fontVariantNumeric: 'tabular-nums',
            letterSpacing: 0.2, marginTop: 1
          }}>
            {lastTitle}
            {lastTime && <span style={{ margin: '0 4px', color: C.label3 }}>·</span>}
            {fmtAgo(lastTime)}
          </div>
        </div>
        {isUnread && (
          <div style={{
            width: 6, height: 6, borderRadius: 999, background: C.accent, flexShrink: 0,
            animation: 'pp-idle-dot 1.6s ease-in-out infinite'
          }} />
        )}
      </div>
    )
  } else {
    inboxRow = (
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '7px 9px', borderRadius: 8,
        background: 'rgba(255,255,255,0.025)',
        border: '0.5px dashed rgba(255,255,255,0.10)',
        color: C.label3, fontSize: 10.5
      }}>
        <div style={{
          width: 6, height: 6, borderRadius: 999, background: C.label3,
          animation: 'pp-idle-dot 2.4s ease-in-out infinite'
        }} />
        <span>quiet inbox <span style={{ opacity: 0.65 }}>· waiting on a poke</span></span>
      </div>
    )
  }

  return (
    <div style={rootStyle}>
      <style>{STYLE_TAG}</style>
      {brandMark}
      {header}
      {error && (
        <div style={{
          color: C.danger, fontSize: 10, marginBottom: 8,
          padding: '4px 7px', borderRadius: 6,
          background: 'rgba(255,69,58,0.10)',
          border: '0.5px solid rgba(255,69,58,0.20)'
        }}>{String(error).slice(0, 80)}</div>
      )}
      {buttonGrid}
      {inboxRow}
    </div>
  )
}
