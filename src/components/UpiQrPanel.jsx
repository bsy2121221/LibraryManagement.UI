import { Alert, Box, Button, CircularProgress, Link, Stack, Typography } from '@mui/material'
import QrCode2 from '@mui/icons-material/QrCode2'
import { useCallback, useEffect, useRef, useState } from 'react'
import { paymentsApi } from '../api/endpoints'
import { getErrorMessage } from '../utils/errors'
import { formatCountdown, formatMoney } from '../utils/format'

const POLL_MS = 3000

// Razorpay's image_url is a tall branded poster with the QR code in a small area near the top.
// Square region around the QR code, as fractions of the poster's width/height (includes the quiet zone).
// Measured on a 674x1644 Razorpay poster: QR modules span x 146-525, y 658-1037.
const POSTER_QR_CROP = { centerX: 0.498, centerY: 0.5155, widthFraction: 0.68 }
// Only crop images shaped like the poster; a plain square QR image is shown as-is.
const POSTER_MAX_ASPECT = 0.6

// Percentages of the (square) box, so the crop follows the box when it shrinks on small screens.
function posterCropStyle(natural) {
  if (!natural || natural.width / natural.height > POSTER_MAX_ASPECT) return null
  const { centerX, centerY, widthFraction } = POSTER_QR_CROP
  const heightRatio = natural.height / natural.width
  return {
    position: 'absolute',
    maxWidth: 'none',
    width: `${100 / widthFraction}%`,
    height: 'auto',
    left: `${-(centerX / widthFraction - 0.5) * 100}%`,
    top: `${-((centerY * heightRatio) / widthFraction - 0.5) * 100}%`,
  }
}

// Default status check (monthly fees): GET /payments/qr/{id}/status
// Returns { state: 'pending' | 'paid' | 'problem' | 'closed', message }
// eslint-disable-next-line react/only-export-components
export async function checkQrPayment(qr) {
  const status = await paymentsApi.qrStatus(qr.qrCodeId)
  if (status.state === 'Paid') {
    const refundCase = status.outcome === 'SeatLost' || status.outcome === 'InvoiceClosed'
    return { state: refundCase ? 'problem' : 'paid', message: status.message }
  }
  return { state: status.state === 'Closed' ? 'closed' : 'pending', message: status.message }
}

// Razorpay dynamic single-use UPI QR code for one exact amount, shown next to the "Pay with UPI" checkout.
// Polls every 3 seconds, so paying from another phone is picked up automatically.
//   createQr()          -> UpiQrCodeDto from the API
//   checkStatus(qr)     -> { state, message } (defaults to checkQrPayment)
//   onPaid({ message }) payment confirmed
//   onProblem(text)     paid but could not be applied (refund case)
// If a QR code cannot be created (e.g. under 2 minutes left on the hold) a short note is shown instead;
// the regular checkout keeps working either way.
export default function UpiQrPanel({ createQr, checkStatus = checkQrPayment, onPaid, onProblem, size = 280 }) {
  const [qr, setQr] = useState(null)
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState('')
  const [deadline, setDeadline] = useState(null)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [expired, setExpired] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const [simulating, setSimulating] = useState(false)
  const [natural, setNatural] = useState(null)
  const [showFullPoster, setShowFullPoster] = useState(false)

  const done = useRef(false)
  const polling = useRef(false)
  // Keep the latest callbacks without restarting the polling timer on every parent render
  const callbacks = useRef({ createQr, checkStatus, onPaid, onProblem })
  callbacks.current = { createQr, checkStatus, onPaid, onProblem }

  const generate = useCallback(async () => {
    setLoading(true)
    setUnavailable('')
    setExpired(false)
    setImageFailed(false)
    setNatural(null)
    try {
      const created = await callbacks.current.createQr()
      setQr(created)
      // Server-measured seconds, so a wrong PC clock does not matter
      setDeadline(Date.now() + created.secondsRemaining * 1000)
      setSecondsLeft(created.secondsRemaining)
    } catch (err) {
      setQr(null)
      setUnavailable(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    done.current = false
    generate()
    return () => {
      done.current = true
    }
  }, [generate])

  const poll = useCallback(async (current) => {
    if (!current || done.current || polling.current) return
    polling.current = true
    try {
      const result = await callbacks.current.checkStatus(current)
      if (done.current) return
      if (result.state === 'paid') {
        done.current = true
        callbacks.current.onPaid?.({ message: result.message || 'Payment successful. Thank you!' })
      } else if (result.state === 'problem') {
        done.current = true
        callbacks.current.onProblem?.(result.message, true)
      } else if (result.state === 'closed') {
        setExpired(true)
      }
    } catch {
      // Network hiccup: try again on the next tick
    } finally {
      polling.current = false
    }
  }, [])

  // Poll every 3 seconds while a live QR code is on screen
  useEffect(() => {
    if (!qr || expired) return
    const timer = setInterval(() => poll(qr), POLL_MS)
    return () => clearInterval(timer)
  }, [qr, expired, poll])

  // Countdown; one last status check when it runs out (a payment may have landed just before)
  useEffect(() => {
    if (!deadline || expired) return
    const timer = setInterval(() => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000))
      setSecondsLeft(left)
      if (left <= 0) {
        setExpired(true)
        poll(qr)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [deadline, expired, poll, qr])

  const simulatePayment = async () => {
    setSimulating(true)
    try {
      await paymentsApi.mockPayQr(qr.qrCodeId)
      await poll(qr)
    } catch (err) {
      setUnavailable(getErrorMessage(err))
    } finally {
      setSimulating(false)
    }
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1.5, py: 3 }}>
        <CircularProgress size={22} />
        <Typography color="text.secondary">Generating UPI QR code…</Typography>
      </Box>
    )
  }

  if (!qr) {
    return (
      <Alert severity="info" action={<Button color="inherit" size="small" onClick={generate}>Retry</Button>}>
        QR code not available: {unavailable}
      </Alert>
    )
  }

  const isMock = qr.provider === 'Mock'
  const isPoster = posterCropStyle(natural) !== null
  const cropStyle = showFullPoster ? null : posterCropStyle(natural)

  return (
    <Stack spacing={1.5} sx={{ alignItems: 'center', textAlign: 'center' }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
        Scan &amp; pay with any UPI app
      </Typography>
      <Typography variant="h5" sx={{ fontWeight: 700 }}>
        {formatMoney(qr.amount, qr.currency)}
      </Typography>

      <Box
        sx={{
          position: 'relative',
          width: '100%',
          maxWidth: size,
          aspectRatio: '1',
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
          overflow: 'hidden',
          bgcolor: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {isMock || !qr.imageUrl || imageFailed ? (
          <Stack sx={{ alignItems: 'center', color: 'text.disabled' }}>
            <QrCode2 sx={{ fontSize: size * 0.6 }} />
            <Typography variant="caption">{isMock ? 'Mock QR code' : 'QR image could not load'}</Typography>
          </Stack>
        ) : (
          <Box
            component="img"
            src={qr.imageUrl}
            alt={`UPI QR code for ${formatMoney(qr.amount, qr.currency)}`}
            onLoad={(e) => setNatural({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
            onError={() => setImageFailed(true)}
            sx={{
              ...(cropStyle ?? { width: '100%', height: '100%', objectFit: 'contain' }),
              opacity: !natural ? 0 : expired ? 0.15 : 1,
            }}
          />
        )}
        {expired && (
          <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(255,255,255,0.85)' }}>
            <Typography sx={{ fontWeight: 700 }}>QR code expired</Typography>
          </Box>
        )}
      </Box>

      {expired ? (
        <Button variant="outlined" size="small" onClick={generate}>
          Generate a new QR code
        </Button>
      ) : (
        <>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <CircularProgress size={14} />
            <Typography variant="body2" color="text.secondary">
              Waiting for payment · expires in {formatCountdown(secondsLeft)}
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Google Pay, PhonePe, Paytm, BHIM or your bank app. This page updates automatically once you pay.
          </Typography>
          {!isMock && qr.imageUrl && (
            <Stack direction="row" spacing={2} sx={{ justifyContent: 'center' }}>
              {isPoster && (
                <Link component="button" type="button" variant="caption" onClick={() => setShowFullPoster((v) => !v)}>
                  {showFullPoster ? 'Show large QR code' : 'Show full Razorpay image'}
                </Link>
              )}
              <Link href={qr.imageUrl} target="_blank" rel="noopener noreferrer" variant="caption">
                Open QR code in a new tab
              </Link>
            </Stack>
          )}
          {isMock && (
            <Button size="small" color="success" variant="outlined" onClick={simulatePayment} disabled={simulating}>
              {simulating ? 'Paying…' : 'Simulate QR payment (Mock)'}
            </Button>
          )}
        </>
      )}
      {unavailable && qr && <Alert severity="error">{unavailable}</Alert>}
    </Stack>
  )
}
