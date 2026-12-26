import { useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../store'
import { server } from '../api'
import { useSend } from '../useApi'
import { PageHead } from '../ui'
import { ErrorLine } from './ApiUi'

/* ---------------- your own password ---------------- */
export function Password() {
  const { session, toast } = usePortal()
  const { busy, error, setError, send } = useSend()
  const [f, setF] = useState({ current: '', password: '', again: '' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (f.password !== f.again) return setError('The two new passwords are not the same.')
    if (!(await send(() => server('/password', { current: f.current, password: f.password })))) return
    toast('Password changed')
    setF({ current: '', password: '', again: '' })
  }
  return (
    <>
      <PageHead title="Change password" sub={`Signed in as ${session!.login}. Other devices are signed out.`} />
      <form className="ob-card-lg ob-narrow" onSubmit={submit}>
        <label className="gp-field">
          <span>Current password</span>
          <input type="password" autoComplete="current-password" required value={f.current} onChange={set('current')} />
        </label>
        <label className="gp-field">
          <span>New password</span>
          <input type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={set('password')} />
          <small>8 characters or more</small>
        </label>
        <label className="gp-field">
          <span>New password again</span>
          <input type="password" autoComplete="new-password" required value={f.again} onChange={set('again')} />
        </label>
        <ErrorLine>{error}</ErrorLine>
        <div>
          <button className="gp-btn" disabled={busy}>
            Change password
          </button>
        </div>
      </form>
    </>
  )
}
