import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import PhotoCamera from '@mui/icons-material/PhotoCamera'
import Save from '@mui/icons-material/Save'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { authApi, profileApi } from '../api/endpoints'
import { getErrorMessage, getFieldErrors } from '../utils/errors'
import { formatDate } from '../utils/format'
import { initials, toDateInputValue, uploadUrl } from '../utils/uploads'

const toForm = (user) => ({
  fullName: user.fullName ?? '',
  email: user.email ?? '',
  address: user.address ?? '',
})

export default function ProfilePage() {
  const { user, isAdmin, updateUser } = useAuth()
  const photoInputRef = useRef(null)
  const [form, setForm] = useState(null)
  const [profile, setProfile] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [loading, setLoading] = useState(true)
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [passwordError, setPasswordError] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)

  const applyProfile = useCallback(
    (data) => {
      setProfile(data)
      setForm(toForm(data))
      setFieldErrors({})
      updateUser(data)
    },
    [updateUser],
  )

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const me = await authApi.me()
        if (cancelled) return
        applyProfile(me)
        setError('')
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [applyProfile])

  if (loading || !form || !profile) {
    return error ? (
      <Alert severity="error">{error}</Alert>
    ) : (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    )
  }

  const isDirty = JSON.stringify(form) !== JSON.stringify(toForm(profile))

  const setField = (field) => (event) => {
    setForm((f) => ({ ...f, [field]: event.target.value }))
    setFieldErrors((e) => ({ ...e, [field]: undefined }))
  }

  const fieldProps = (field) => ({
    value: form[field],
    onChange: setField(field),
    error: !!fieldErrors[field],
    helperText: fieldErrors[field],
    fullWidth: true,
  })

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      applyProfile(
        await profileApi.update({
          fullName: form.fullName,
          email: form.email.trim() || null,
          address: form.address.trim() || null,
        }),
      )
      setToast('Profile saved')
    } catch (err) {
      setFieldErrors(getFieldErrors(err))
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handlePhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadingPhoto(true)
    setError('')
    try {
      applyProfile(await profileApi.uploadPhoto(file))
      setToast('Photo updated')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleChangePassword = async () => {
    setPasswordError('')
    if (passwordForm.newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.')
      return
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      return
    }
    setPasswordBusy(true)
    try {
      await profileApi.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      })
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setToast('Password changed. Other devices have been logged out.')
    } catch (err) {
      setPasswordError(getErrorMessage(err))
    } finally {
      setPasswordBusy(false)
    }
  }

  return (
    <Box sx={{ maxWidth: 640, mx: isAdmin ? 0 : 'auto' }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
        My profile
      </Typography>
      {error && (
        <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Avatar src={uploadUrl(profile.photoUrl) || undefined} sx={{ width: 80, height: 80 }}>
              {initials(profile.fullName || user?.fullName)}
            </Avatar>
            <Box>
              <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={handlePhoto} />
              <Button size="small" startIcon={<PhotoCamera />} onClick={() => photoInputRef.current?.click()} disabled={uploadingPhoto}>
                {uploadingPhoto ? 'Uploading…' : profile.photoUrl ? 'Change photo' : 'Add photo'}
              </Button>
              {profile.createdAt && (
                <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5 }}>
                  Joined {formatDate(toDateInputValue(profile.createdAt))}
                </Typography>
              )}
            </Box>
          </Stack>
          <TextField label="Full name" required {...fieldProps('fullName')} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Mobile (login)"
              value={profile.mobile ?? ''}
              disabled
              fullWidth
              helperText={isAdmin ? 'Contact support if you need to change the admin login mobile.' : 'Only the library admin can change your mobile number.'}
            />
            <TextField label="Email" {...fieldProps('email')} />
          </Stack>
          {!isAdmin && (
            <TextField
              label="Gender"
              value={profile.gender ?? ''}
              disabled
              fullWidth
              helperText="Only the library admin can change gender."
            />
          )}
          <TextField
            label="Address"
            multiline
            minRows={2}
            required={!isAdmin}
            {...fieldProps('address')}
          />
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
            <Button
              onClick={() => {
                setForm(toForm(profile))
                setFieldErrors({})
              }}
              disabled={!isDirty || saving}
            >
              Discard
            </Button>
            <Button variant="contained" startIcon={<Save />} onClick={handleSave} disabled={!isDirty || saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </Stack>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3, mt: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
          Change password
        </Typography>
        <Stack spacing={2}>
          {passwordError && (
            <Alert severity="error" onClose={() => setPasswordError('')}>
              {passwordError}
            </Alert>
          )}
          <TextField
            label="Current password"
            type="password"
            value={passwordForm.currentPassword}
            onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))}
            fullWidth
            autoComplete="current-password"
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="New password"
              type="password"
              value={passwordForm.newPassword}
              onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
              fullWidth
              helperText="At least 8 characters"
              autoComplete="new-password"
            />
            <TextField
              label="Confirm new password"
              type="password"
              value={passwordForm.confirmPassword}
              onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              fullWidth
              autoComplete="new-password"
            />
          </Stack>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              onClick={handleChangePassword}
              disabled={
                passwordBusy ||
                !passwordForm.currentPassword ||
                !passwordForm.newPassword ||
                !passwordForm.confirmPassword
              }
            >
              {passwordBusy ? 'Saving…' : 'Update password'}
            </Button>
          </Box>
        </Stack>
      </Paper>

      <Snackbar open={!!toast} autoHideDuration={4000} onClose={() => setToast('')} message={toast} />
    </Box>
  )
}
