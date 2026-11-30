import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material'
import { useState } from 'react'
import { adminFeesApi } from '../../api/endpoints'
import { getErrorMessage } from '../../utils/errors'
import { formatDate, formatPeriod } from '../../utils/format'

export default function EditFeePeriodDialog({ fee, onClose, onSaved }) {
  const [periodStart, setPeriodStart] = useState(fee.periodStart?.slice?.(0, 10) ?? String(fee.periodStart).slice(0, 10))
  const [periodEnd, setPeriodEnd] = useState(fee.periodEnd?.slice?.(0, 10) ?? String(fee.periodEnd).slice(0, 10))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSave = async () => {
    setBusy(true)
    setError('')
    try {
      const updated = await adminFeesApi.updatePeriod(fee.id, { periodStart, periodEnd })
      onSaved(`Period updated to ${formatPeriod(updated.periodStart, updated.periodEnd)} (due ${formatDate(updated.dueDate)})`)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={() => !busy && onClose()} fullWidth maxWidth="xs">
      <DialogTitle>Edit fee period</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Period from"
            type="date"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
          />
          <TextField
            label="Period to"
            type="date"
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            helperText="Works for paid fees too. Due date is set to the period end."
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleSave} disabled={!periodStart || !periodEnd || busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
