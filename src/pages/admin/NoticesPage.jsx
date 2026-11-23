import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Paper,
  Snackbar,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import Add from '@mui/icons-material/Add'
import Campaign from '@mui/icons-material/Campaign'
import Delete from '@mui/icons-material/Delete'
import Edit from '@mui/icons-material/Edit'
import { useCallback, useEffect, useState } from 'react'
import { adminNoticesApi } from '../../api/endpoints'
import { getErrorMessage } from '../../utils/errors'
import { formatDate } from '../../utils/format'

const MAX_LENGTH = 300
const EMPTY = { message: '', startDate: '', endDate: '', isActive: true, sortOrder: 0 }

// Today as "yyyy-MM-dd" in the browser's time zone (the API decides with the library's date)
function todayText() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function statusChip(notice) {
  if (notice.isShowingNow) return <Chip size="small" color="success" label="Showing now" />
  if (!notice.isActive) return <Chip size="small" label="Off" />
  if (notice.endDate && notice.endDate < todayText()) return <Chip size="small" color="default" variant="outlined" label="Ended" />
  return <Chip size="small" color="info" variant="outlined" label="Scheduled" />
}

function dateRange(n) {
  if (!n.startDate && !n.endDate) return 'Always'
  if (n.startDate && n.endDate) return `${formatDate(n.startDate)} – ${formatDate(n.endDate)}`
  return n.startDate ? `From ${formatDate(n.startDate)}` : `Until ${formatDate(n.endDate)}`
}

// Admin: important notices shown to everyone in the rotating bar above the website navbar
export default function NoticesPage() {
  const [notices, setNotices] = useState(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [editing, setEditing] = useState(null) // null = closed, {} = new, notice = edit
  const [deleting, setDeleting] = useState(null)

  const load = useCallback(async () => {
    try {
      setNotices(await adminNoticesApi.getAll())
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const toggleActive = async (notice) => {
    setError('')
    try {
      await adminNoticesApi.update(notice.id, { ...toRequest(notice), isActive: !notice.isActive })
      await load()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const confirmDelete = async () => {
    setError('')
    try {
      await adminNoticesApi.remove(deleting.id)
      setDeleting(null)
      setToast('Notice deleted')
      await load()
    } catch (err) {
      setDeleting(null)
      setError(getErrorMessage(err))
    }
  }

  return (
    <>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Notice bar
          </Typography>
          <Typography color="text.secondary">
            Important notices shown to everyone above the website menu, e.g. &quot;Library closed on 5 Dec for maintenance&quot;. More than one
            notice rotates every few seconds.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<Add />} onClick={() => setEditing({})}>
          New notice
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!notices ? (
        !error && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress />
          </Box>
        )
      ) : notices.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 6, textAlign: 'center' }}>
          <Campaign color="disabled" sx={{ fontSize: 48 }} />
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            No notices yet. The bar is hidden until you add one.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Notice</TableCell>
                <TableCell>Shown</TableCell>
                <TableCell align="center">Order</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">On</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {notices.map((n) => (
                <TableRow key={n.id} hover>
                  <TableCell sx={{ maxWidth: 480, whiteSpace: 'pre-line' }}>{n.message}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{dateRange(n)}</TableCell>
                  <TableCell align="center">{n.sortOrder}</TableCell>
                  <TableCell>{statusChip(n)}</TableCell>
                  <TableCell align="center">
                    <Switch size="small" checked={n.isActive} onChange={() => toggleActive(n)} inputProps={{ 'aria-label': 'Show this notice' }} />
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => setEditing(n)}>
                        <Edit fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" onClick={() => setDeleting(n)}>
                        <Delete fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Alert severity="info" sx={{ mt: 2 }}>
        Students with an overdue fee also see their overdue message (with a Pay now button) first in the same bar. That text is set under Settings →
        Student notices.
      </Alert>

      {editing && (
        <NoticeDialog
          notice={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setToast(editing.id ? 'Notice updated' : 'Notice added')
            setEditing(null)
            await load()
          }}
        />
      )}

      <Dialog open={!!deleting} onClose={() => setDeleting(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete notice?</DialogTitle>
        <DialogContent>
          <Typography sx={{ whiteSpace: 'pre-line' }}>{deleting?.message}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            To hide it only for now, switch it off instead.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={confirmDelete}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!toast} autoHideDuration={3000} onClose={() => setToast('')} message={toast} />
    </>
  )
}

function toRequest(form) {
  return {
    message: form.message.trim(),
    startDate: form.startDate || null,
    endDate: form.endDate || null,
    isActive: form.isActive,
    sortOrder: Number(form.sortOrder) || 0,
  }
}

function NoticeDialog({ notice, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...(notice.id
      ? {
          message: notice.message,
          startDate: notice.startDate ?? '',
          endDate: notice.endDate ?? '',
          isActive: notice.isActive,
          sortOrder: notice.sortOrder,
        }
      : {}),
  }))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const messageLength = form.message.trim().length
  const dateError = form.startDate && form.endDate && form.endDate < form.startDate ? '"Show until" cannot be before "Show from".' : ''
  const orderError = form.sortOrder === '' || +form.sortOrder < 0 || +form.sortOrder > 1000 ? 'Between 0 and 1000.' : ''
  const invalid = messageLength < 3 || messageLength > MAX_LENGTH || !!dateError || !!orderError

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const body = toRequest(form)
      if (notice.id) await adminNoticesApi.update(notice.id, body)
      else await adminNoticesApi.create(body)
      await onSaved()
    } catch (err) {
      setError(getErrorMessage(err))
      setSaving(false)
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{notice.id ? 'Edit notice' : 'New notice'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Notice text"
            value={form.message}
            onChange={set('message')}
            multiline
            minRows={2}
            autoFocus
            required
            placeholder="Library will be closed on 5 December for maintenance."
            error={messageLength > MAX_LENGTH}
            helperText={`${messageLength}/${MAX_LENGTH} characters. Keep it short - it is shown in one line on most screens.`}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Show from"
              type="date"
              value={form.startDate}
              onChange={set('startDate')}
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
              helperText="Empty = straight away"
            />
            <TextField
              label="Show until"
              type="date"
              value={form.endDate}
              onChange={set('endDate')}
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
              error={!!dateError}
              helperText={dateError || 'Empty = until you switch it off'}
            />
          </Stack>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <TextField
              label="Order"
              type="number"
              value={form.sortOrder}
              onChange={set('sortOrder')}
              sx={{ width: 140 }}
              error={!!orderError}
              helperText={orderError || 'Lower shows first'}
            />
            <FormControlLabel
              control={<Switch checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />}
              label="Show on website"
            />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleSave} disabled={invalid || saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
