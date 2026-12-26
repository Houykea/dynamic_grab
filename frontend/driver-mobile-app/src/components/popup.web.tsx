import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { PopupBody, type Props } from './popup-body'

/** In a browser the popup stays inside the phone (see device-frame) and does not cover the test panel. */
export function Popup({ onClose, children }: Props) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])
  return createPortal(<PopupBody onClose={onClose}>{children}</PopupBody>, document.getElementById('phone') ?? document.body)
}
