import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Stack, Typography } from '@mui/material'
import ReportProblem from '@mui/icons-material/ReportProblem'
import { useCallback, useEffect, useState } from 'react'
import { feesApi } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { formatDate, formatMoney, formatPeriod } from '../utils/format'
import PayButton from './PayButton'
import ScanQrButton from './ScanQrButton'

// Important popup for a student with an overdue fee. Text is written by the admin (Settings -> Student notices).
// Shown after every login (LoginPage calls resetOverdueNotice) and once per browser tab session otherwise.
const SEEN_KEY = 'library.overdueNoticeSeen'

// eslint-disable-next-line react/only-export-components
export function resetOverdueNotice() {
  sessionStorage.removeItem(SEEN_KEY)
}

export default function OverdueNoticeDialog() {
  const { user, isLoggedIn, isAdmin } = useAuth()
  const [notice, setNotice] = useState(null)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [paidMessage, setPaidMessage] = useState('')

  const userId = isLoggedIn && !isAdmin ? user.id : null

  const load = useCallback(async () => {
    try {
      const data = await feesApi.overdueNotice()
      setNotice(data)
      return data
    } catch {
      // A popup failing to load must never block the site
      return null
    }
  }, [])

  useEffect(() => {
    if (!userId || sessionStorage.getItem(SEEN_KEY) === String(userId)) return
    let cancelled = false
    load().then((data) => {
      if (cancelled) return
      if (data) {
        setError('')
        setPaidMessage('')
        setOpen(true)
      } else {
        sessionStorage.setItem(SEEN_KEY, String(userId))
      }
    })
    return () => {
      cancelled = true
    }
  }, [userId, load])

  // Logged out (or switched to admin) while open
  useEffect(() => {
    if (!userId) setOpen(false)
  }, [userId])

  const close = () => {
    if (userId) sessionStorage.setItem(SEEN_KEY, String(userId))
    setOpen(false)
  }

  const handlePaid = async (result) => {
    setError('')
    const remaining = await load()
    window.dispatchEvent(new Event('fees-changed'))
    if (!remaining) setPaidMessage(result.message || 'Payment received. Thank you!')
  }

  return (
    <Dialog open={open && (!!notice || !!paidMessage)} onClose={close} maxWidth="xs" fullWidth>
      {paidMessage ? (
        <>
          <DialogTitle sx={{ fontWeight: 700 }}>Payment successful</DialogTitle>
          <DialogContent>
            <Alert severity="success">{paidMessage}</Alert>
          </DialogContent>
          <DialogActions>
            <Button variant="contained" onClick={close}>
              OK
            </Button>
          </DialogActions>
        </>
      ) : notice ? (
        <>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700, color: 'error.main' }}>
            <ReportProblem />
            {notice.title}
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2}>
              <Typography sx={{ whiteSpace: 'pre-line' }}>{notice.message}</Typography>
              {error && <Alert severity="error">{error}</Alert>}
              <Box sx={{ border: 1, borderColor: 'error.light', borderRadius: 2, p: 2 }}>
                <Stack spacing={1} divider={<Divider />}>
                  {notice.fees.map((fee) => (
                    <Stack key={fee.id} direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {formatPeriod(fee.periodStart, fee.periodEnd)}
                        </Typography>
                        <Typography variant="caption" color="error">
                          Due {formatDate(fee.dueDate)}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontWeight: 700 }}>{formatMoney(fee.amount)}</Typography>
                    </Stack>
                  ))}
                  {notice.fees.length > 1 && (
                    <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                      <Typography sx={{ fontWeight: 700 }}>Total</Typography>
                      <Typography sx={{ fontWeight: 800 }}>{formatMoney(notice.totalAmount)}</Typography>
                    </Stack>
                  )}
                </Stack>
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button color="inherit" onClick={close}>
              Later
            </Button>
            {/* Fees are paid one at a time, oldest first; the popup stays open until all are paid */}
            <ScanQrButton
              color="error"
              title={`Pay ${formatMoney(notice.fees[0].amount)} by UPI QR`}
              createQr={() => {
                setError('')
                return feesApi.createQrCode(notice.fees[0].id)
              }}
              onPaid={handlePaid}
              onProblem={(text) => {
                setError(text)
                load()
              }}
            >
              Scan QR
            </ScanQrButton>
            <PayButton
              color="error"
              createOrder={() => {
                setError('')
                return feesApi.createPaymentOrder(notice.fees[0].id)
              }}
              onPaid={handlePaid}
              onProblem={(text) => {
                setError(text)
                load()
              }}
            >
              {notice.fees.length > 1 ? `Pay now ${formatMoney(notice.fees[0].amount)}` : 'Pay now'}
            </PayButton>
          </DialogActions>
        </>
      ) : null}
    </Dialog>
  )
}
