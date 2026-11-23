import { Alert, Box, Button, Container, Link, Paper, Stack, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import { Navigate, Link as RouterLink, useLocation, useNavigate } from 'react-router-dom'
import { bookingsApi } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { resetOverdueNotice } from '../components/OverdueNoticeDialog'
import { getErrorMessage } from '../utils/errors'

// Admin -> admin area; student who already has a seat -> home page; otherwise -> pick a seat
async function landingPage(user) {
  if (user.role === 'Admin') return '/admin'
  try {
    const booking = await bookingsApi.me()
    return booking?.status === 'Active' ? '/' : '/seats'
  } catch {
    return '/seats'
  }
}

export default function LoginPage() {
  const { login, isLoggedIn, isAdmin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from

  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Navigation after a successful login (below) happens before this re-render, so this only catches
  // a student/admin who opens /login while already logged in
  if (isLoggedIn && !busy) {
    return <Navigate to={from || (isAdmin ? '/admin' : '/')} replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      resetOverdueNotice() // show the important overdue popup again after every login
      const user = await login(mobile.trim(), password)
      navigate(from || (await landingPage(user)), { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Container maxWidth="xs" sx={{ py: 8 }}>
      <Paper variant="outlined" sx={{ p: 4 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
          Log in
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          {location.state?.message || 'Use your registered mobile number.'}
        </Typography>

        <Box component="form" onSubmit={handleSubmit} noValidate>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Mobile number"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
              autoComplete="tel"
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              required
              autoFocus
            />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <Button type="submit" variant="contained" size="large" disabled={busy || !mobile || !password}>
              {busy ? 'Logging in…' : 'Log in'}
            </Button>
            <Typography variant="body2" align="center">
              New student?{' '}
              <Link component={RouterLink} to="/register" state={location.state}>
                Register here
              </Link>
            </Typography>
          </Stack>
        </Box>
      </Paper>
    </Container>
  )
}
