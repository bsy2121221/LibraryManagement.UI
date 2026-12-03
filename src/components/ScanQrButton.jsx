import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Tooltip } from '@mui/material'
import QrCode2 from '@mui/icons-material/QrCode2'
import { useState } from 'react'
import UpiQrPanel from './UpiQrPanel'

// "Scan QR" next to an existing PayButton: opens a dialog with a single-use UPI QR code for the exact amount.
// The QR code is created when the dialog opens; polling stops when it closes.
//   createQr()           -> UpiQrCodeDto (e.g. feesApi.createQrCode(fee.id))
//   onPaid(result)       result.message, same shape PayButton passes
//   onProblem(text)      paid but could not be applied (refund case)
//   iconOnly             compact icon button (notice bar)
export default function ScanQrButton({ createQr, onPaid, onProblem, title = 'Pay by UPI QR code', iconOnly = false, children = 'Scan QR', disabled, ...buttonProps }) {
  const [open, setOpen] = useState(false)

  const trigger = iconOnly ? (
    <Tooltip title="Pay by scanning a UPI QR code">
      <span>
        <IconButton aria-label="Pay by scanning a UPI QR code" onClick={() => setOpen(true)} disabled={disabled} {...buttonProps}>
          <QrCode2 fontSize="small" />
        </IconButton>
      </span>
    </Tooltip>
  ) : (
    <Button variant="outlined" startIcon={<QrCode2 />} onClick={() => setOpen(true)} disabled={disabled} {...buttonProps}>
      {children}
    </Button>
  )

  return (
    <>
      {trigger}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          {open && (
            <UpiQrPanel
              createQr={createQr}
              onPaid={(result) => {
                setOpen(false)
                onPaid?.(result)
              }}
              onProblem={(text, refundCase) => {
                setOpen(false)
                onProblem?.(text, refundCase)
              }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
