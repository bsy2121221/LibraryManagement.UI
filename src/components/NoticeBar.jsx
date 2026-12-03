import { Alert, Box, Snackbar, Typography } from '@mui/material'
import Campaign from '@mui/icons-material/Campaign'
import ReportProblem from '@mui/icons-material/ReportProblem'
import { keyframes } from '@mui/system'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { feesApi, noticesApi } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { formatMoney } from '../utils/format'
import PayButton from './PayButton'
import ScanQrButton from './ScanQrButton'

// Scrolling (right -> left) ticker above the navbar:
//   - the student's overdue fee message (admin text from Settings -> Student notices) with a fixed Pay now button,
//     shown until every overdue fee is paid
//   - important notices the admin creates (Admin -> Notice bar), shown to everyone
// Hovering (or focusing) the bar pauses the scroll so the text can be read.
const SPEED_PX_PER_SEC = 70

const marquee = keyframes`
  from { transform: translate3d(0, 0, 0); }
  to   { transform: translate3d(-50%, 0, 0); }
`

const pulse = keyframes`
  0%   { box-shadow: 0 0 0 0 rgba(255,255,255,0.55); }
  70%  { box-shadow: 0 0 0 8px rgba(255,255,255,0); }
  100% { box-shadow: 0 0 0 0 rgba(255,255,255,0); }
`

const THEMES = {
  overdue: {
    background: 'linear-gradient(90deg, #b71c1c 0%, #d32f2f 50%, #e53935 100%)',
    label: 'Payment due',
    icon: <ReportProblem sx={{ fontSize: 16 }} />,
  },
  notice: {
    background: 'linear-gradient(90deg, #0f1535 0%, #1e2a78 55%, #3949ab 100%)',
    label: 'Notice',
    icon: <Campaign sx={{ fontSize: 16 }} />,
  },
}

function TickerItems({ items, minWidth }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0, minWidth }}>
      {items.map((item) => (
        <Box key={item.key} sx={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
          <Box
            component="span"
            sx={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              mx: 2.5,
              flexShrink: 0,
              bgcolor: item.kind === 'overdue' ? '#ffcdd2' : '#90caf9',
            }}
          />
          <Typography
            component="span"
            variant="body2"
            sx={{ fontWeight: item.kind === 'overdue' ? 700 : 500, whiteSpace: 'nowrap', letterSpacing: 0.2 }}
          >
            {item.message}
          </Typography>
        </Box>
      ))}
      <Box sx={{ width: 40, flexShrink: 0 }} />
    </Box>
  )
}

export default function NoticeBar() {
  const { user, isLoggedIn, isAdmin } = useAuth()
  const [notices, setNotices] = useState([])
  const [overdue, setOverdue] = useState(null)
  const [toast, setToast] = useState(null)
  const viewportRef = useRef(null)
  const copyRef = useRef(null)
  const [viewportWidth, setViewportWidth] = useState(0)
  const [duration, setDuration] = useState(30)

  const studentId = isLoggedIn && !isAdmin ? user.id : null

  useEffect(() => {
    noticesApi
      .current()
      .then(setNotices)
      .catch(() => setNotices([]))
  }, [])

  const loadOverdue = useCallback(async () => {
    if (!studentId) {
      setOverdue(null)
      return
    }
    try {
      setOverdue(await feesApi.overdueNotice())
    } catch {
      // Keep whatever is shown; the next refresh retries
    }
  }, [studentId])

  // Reload on login/logout, after any fee payment (popup, My seat) and when the student comes back to the tab
  useEffect(() => {
    loadOverdue()
    window.addEventListener('fees-changed', loadOverdue)
    window.addEventListener('focus', loadOverdue)
    return () => {
      window.removeEventListener('fees-changed', loadOverdue)
      window.removeEventListener('focus', loadOverdue)
    }
  }, [loadOverdue])

  const items = useMemo(
    () =>
      [
        ...(overdue ? [{ key: 'overdue', kind: 'overdue', message: overdue.message }] : []),
        ...notices.map((n) => ({ key: `notice-${n.id}`, kind: 'notice', message: n.message })),
      ]
        .map((i) => ({ ...i, message: (i.message ?? '').replace(/\s*\n+\s*/g, ' • ').trim() }))
        .filter((i) => i.message),
    [overdue, notices],
  )

  // Measure so the scroll speed stays constant regardless of how much text there is,
  // and so each copy is at least as wide as the bar (seamless loop even for short text)
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const copy = copyRef.current
    if (!viewport || !copy) return
    const measure = () => {
      setViewportWidth(viewport.clientWidth)
      setDuration(Math.max(10, copy.scrollWidth / SPEED_PX_PER_SEC))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(viewport)
    ro.observe(copy)
    return () => ro.disconnect()
  }, [items.length])

  if (!items.length) return null

  const theme = overdue ? THEMES.overdue : THEMES.notice
  const nextFee = overdue?.fees?.[0]

  return (
    <Box
      role="region"
      aria-label="Important notices"
      sx={{
        background: theme.background,
        color: '#fff',
        borderBottom: '1px solid rgba(255,255,255,0.12)',
        transition: 'background 300ms',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, px: { xs: 1, sm: 2 }, height: 40 }}>
        {/* Fixed label chip */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
            flexShrink: 0,
            px: { xs: 0.75, sm: 1.25 },
            py: 0.4,
            borderRadius: 999,
            bgcolor: 'rgba(255,255,255,0.16)',
            border: '1px solid rgba(255,255,255,0.25)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              borderRadius: '50%',
              animation: `${pulse} 2s infinite`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}
          >
            {theme.icon}
          </Box>
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, display: { xs: 'none', sm: 'block' } }}
          >
            {theme.label}
          </Typography>
        </Box>

        {/* Scrolling ticker */}
        <Box
          ref={viewportRef}
          aria-live="polite"
          tabIndex={0}
          sx={{
            flexGrow: 1,
            minWidth: 0,
            overflow: 'hidden',
            outline: 'none',
            maskImage: 'linear-gradient(90deg, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%)',
            WebkitMaskImage: 'linear-gradient(90deg, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%)',
            '&:hover .ticker-track, &:focus-within .ticker-track': { animationPlayState: 'paused' },
          }}
        >
          <Box
            className="ticker-track"
            sx={{
              display: 'flex',
              width: 'max-content',
              animation: `${marquee} ${duration}s linear infinite`,
              willChange: 'transform',
              '@media (prefers-reduced-motion: reduce)': { animationDuration: `${duration * 3}s` },
            }}
          >
            <Box ref={copyRef} sx={{ display: 'flex' }}>
              <TickerItems items={items} minWidth={viewportWidth} />
            </Box>
            <Box aria-hidden sx={{ display: 'flex' }}>
              <TickerItems items={items} minWidth={viewportWidth} />
            </Box>
          </Box>
        </Box>

        {/* Fixed Pay by UPI QR action */}
        {nextFee && (
          <ScanQrButton
            iconOnly
            size="small"
            title={`Pay ${formatMoney(nextFee.amount)} by UPI QR`}
            sx={{
              flexShrink: 0,
              mr: 0.75,
              bgcolor: '#fff',
              color: '#c62828',
              width: 28,
              height: 28,
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
              '&:hover': { bgcolor: '#ffebee' },
            }}
            createQr={() => feesApi.createQrCode(nextFee.id)}
            onPaid={(result) => {
              setToast({ severity: 'success', text: result.message || 'Payment received. Thank you!' })
              window.dispatchEvent(new Event('fees-changed'))
            }}
            onProblem={(text) => {
              setToast({ severity: 'error', text })
              loadOverdue()
            }}
          />
        )}
        {/* Fixed Pay now action */}
        {nextFee && (
          <PayButton
            size="small"
            sx={{
              flexShrink: 0,
              bgcolor: '#fff',
              color: '#c62828',
              fontWeight: 700,
              borderRadius: 999,
              px: { xs: 1.25, sm: 2 },
              py: 0.25,
              minHeight: 28,
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
              '&:hover': { bgcolor: '#ffebee' },
            }}
            createOrder={() => feesApi.createPaymentOrder(nextFee.id)}
            onPaid={(result) => {
              setToast({ severity: 'success', text: result.message || 'Payment received. Thank you!' })
              window.dispatchEvent(new Event('fees-changed'))
            }}
            onProblem={(text) => {
              setToast({ severity: 'error', text })
              loadOverdue()
            }}
          >
            {overdue.fees.length > 1 ? `Pay ${formatMoney(nextFee.amount)}` : `Pay ${formatMoney(overdue.totalAmount)}`}
          </PayButton>
        )}
      </Box>

      <Snackbar open={!!toast} autoHideDuration={6000} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
        <Alert severity={toast?.severity ?? 'success'} onClose={() => setToast(null)} variant="filled">
          {toast?.text}
        </Alert>
      </Snackbar>
    </Box>
  )
}
