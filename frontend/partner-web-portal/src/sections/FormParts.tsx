/** The parts of the side forms: loan offers, EV models, and Grab staff's packages. */
import { useState } from 'react'
import type { ChangeEvent, FormEvent, InputHTMLAttributes, ReactNode } from 'react'
import { Drawer } from '../ui'
import { ErrorLine } from './ApiUi'
import { readPicture } from './picture'

/** One box to fill in. The unit sits inside the box, so the label stays short. */
export function Field({ label, unit, before, hint, ...input }: { label: string; unit?: string; before?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="gp-field">
      <span>{label}</span>
      <span className="cf-box">
        {before && <i>{before}</i>}
        <input {...input} />
        {unit && <i>{unit}</i>}
      </span>
      {hint && <small>{hint}</small>}
    </label>
  )
}
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cf-group">
      <h3>{title}</h3>
      {children}
    </section>
  )
}
/** Choose a picture and see it. `value` is the picture itself, made smaller, as a data address. */
export function PictureField({ label, hint, value, onChange }: { label: string; hint: string; value?: string; onChange: (picture?: string) => void }) {
  const [error, setError] = useState('')
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      onChange(await readPicture(file))
      setError('')
    } catch (x) {
      setError((x as Error).message)
    }
  }
  return (
    <div className="cf-pic">
      <b>{label}</b>
      {value && <img src={value} alt={label + ' you chose'} />}
      <div>
        <label className={value ? 'gp-btn small outline' : 'cf-drop'}>
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={(value ? 'Change ' : 'Choose ') + label.toLowerCase()} onChange={pick} />
          {value ? 'Change' : <span>Choose a picture</span>}
          {!value && <small>{hint}</small>}
        </label>
        {value && (
          <button type="button" className="gp-btn small outline" onClick={() => onChange(undefined)} aria-label={'Remove ' + label.toLowerCase()}>
            Remove
          </button>
        )}
      </div>
      <ErrorLine>{error}</ErrorLine>
    </div>
  )
}
export function ActiveBox({ on, set, text }: { on: boolean; set: (on: boolean) => void; text: string }) {
  return (
    <label className="cf-active">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      <span>
        <b>Active</b>
        <small>{text}</small>
      </span>
    </label>
  )
}
/** The side panel these forms share: the fields scroll, the buttons stay in view. */
export function FormDrawer(p: { title: string; save: string; busy?: boolean; error: string; onSubmit: (e: FormEvent) => void; onClose: () => void; children: ReactNode }) {
  return (
    <Drawer
      title={p.title}
      onClose={p.onClose}
      footer={
        <>
          <ErrorLine>{p.error}</ErrorLine>
          <button type="button" className="gp-btn outline" onClick={p.onClose}>
            Cancel
          </button>
          <button className="gp-btn" form="side-form" disabled={p.busy}>
            {p.save}
          </button>
        </>
      }
    >
      <form id="side-form" className="cf-form" onSubmit={p.onSubmit} noValidate>
        {p.children}
      </form>
    </Drawer>
  )
}
