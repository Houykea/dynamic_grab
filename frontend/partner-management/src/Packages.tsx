/**
 * Grab staff: package offers, designed and first built by yiyi. A package has the same fields as a bank's loan offer
 * or an EV maker's model, plus a photo, a poster, and images or PDFs. The list is kept in this browser; "Roll out" only marks it.
 * The offers partners send through the API are the other tab (PartnerOffers.tsx).
 */
import { useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../../partner-web-portal/src/store'
import { partnerName } from '../../partner-web-portal/src/data'
import type { EvModel, LoanProduct } from '../../partner-web-portal/src/api'
import { Badge, Drawer, Empty, Icon, PageHead, Panel } from '../../partner-web-portal/src/ui'
import { FormDrawer, Group, PictureField } from '../../partner-web-portal/src/sections/FormParts'
import { EvFields, LoanFields } from '../../partner-web-portal/src/sections/OfferFields'
import { FileList, FilesField } from '../../partner-web-portal/src/sections/FileParts'
import type { DraftFile } from '../../partner-web-portal/src/sections/files'
import { evForm, loanForm, readEv, readLoan } from '../../partner-web-portal/src/sections/offerForm'
import { EvPreview, LoanPreview, PartnerOffers } from './PartnerOffers'
import { lineOf, stateOf, usePartnerOffers, useRollouts } from './offers'
import { loadPackages, storePackages } from './packageStore'
import type { Pkg } from './packageStore'
import { dropFiles, keepFiles, readFile } from './fileStore'

const fileIds = (list: Pkg[]) => list.flatMap((p) => p.files?.map((f) => f.id) ?? [])
const nameOf = (p: Pkg) => (p.kind === 'loan' ? p.loan.name : p.ev.model_name)

/** Where a package stands, and what stops it from going to drivers. */
function standing(p: Pkg): { label: string; tone: 'green' | 'amber' | 'grey'; why?: string } {
  if (!(p.kind === 'loan' ? p.loan : p.ev).is_active) return { label: 'Not active', tone: 'grey', why: 'This package is not active. Edit it and tick Active to roll it out.' }
  if (p.rolledOut) return { label: 'Rolled out', tone: 'green' }
  if (!p.photo || !p.poster) return { label: 'Needs pictures', tone: 'amber', why: 'Add a photo and a poster before you roll it out.' }
  return { label: 'Ready', tone: 'amber' }
}

export function AdminPackages() {
  const { db, toast } = usePortal()
  const [list, setList] = useState(loadPackages)
  const [edit, setEdit] = useState<Pkg | 'new' | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [tab, setTab] = useState<'partners' | 'staff'>('partners')
  const fromPartners = usePartnerOffers()
  const rollouts = useRollouts()
  const toCheck = fromPartners.offers.filter((o) => stateOf(o, rollouts.rolled) === 'check').length
  const open = list.find((p) => p.id === openId)
  /** False when this browser has no room left. */
  const save = (next: Pkg[]) => {
    if (!storePackages(next)) return false
    setList(next)
    const kept = new Set(fileIds(next))
    // A file that stays behind only takes room
    dropFiles(fileIds(list).filter((id) => !kept.has(id))).catch(() => {})
    return true
  }
  const roll = (p: Pkg, rolledOut: boolean) => {
    save(list.map((x) => (x.id === p.id ? { ...x, rolledOut } : x)))
    toast(nameOf(p) + (rolledOut ? ' is marked as rolled out' : ' is no longer rolled out'))
    setOpenId(null)
  }

  return (
    <>
      <PageHead
        title="Package offers"
        sub="What a driver can choose: a vehicle from an EV maker, rented or bought with a bank loan."
        actions={
          <button className="gp-btn" onClick={() => setEdit('new')}>
            <Icon name="plus" size={17} /> Add package
          </button>
        }
      />
      <div className="pk-tabs" role="group" aria-label="Whose offers">
        <button aria-pressed={tab === 'partners'} onClick={() => setTab('partners')}>
          From partners {toCheck > 0 && <em>{toCheck} to check</em>}
        </button>
        <button aria-pressed={tab === 'staff'} onClick={() => setTab('staff')}>
          Made by Grab staff <span>{list.length}</span>
        </button>
      </div>
      {tab === 'partners' ? (
        <PartnerOffers {...fromPartners} rollouts={rollouts} />
      ) : (
        <Panel flush>
          {list.length ? (
            <div className="px-scroll">
              <table className="px-table ax-static">
                <thead>
                  <tr>
                    <th scope="col">Package</th>
                    <th scope="col">Partner</th>
                    <th scope="col">Type</th>
                    <th scope="col">Driver pays</th>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className="gp-sr">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((p) => {
                    const line = lineOf(p)
                    const now = standing(p)
                    const name = nameOf(p)
                    return (
                      <tr key={p.id}>
                        <th scope="row">
                          <span className="pk-name">
                            {p.photo ? <img src={p.photo} alt="" /> : <i aria-hidden />}
                            {name}
                          </span>
                        </th>
                        <td>{partnerName(db, p.kind === 'loan' ? p.loan.bank_id : p.ev.maker_id)}</td>
                        <td>
                          <Badge tone={p.kind === 'loan' ? 'green' : 'blue'}>{p.kind === 'loan' ? 'Loan' : 'EV'}</Badge>
                        </td>
                        <td>
                          {line.main}
                          <small>{line.note}</small>
                        </td>
                        <td>
                          <Badge tone={now.tone}>{now.label}</Badge>
                        </td>
                        <td>
                          <div className="pk-acts">
                            <button className="gp-btn small" onClick={() => setOpenId(p.id)} aria-label={'Preview ' + name}>
                              Preview
                            </button>
                            <button className="gp-btn small outline" onClick={() => setEdit(p)} aria-label={'Edit ' + name}>
                              Edit
                            </button>
                            <button className="gp-btn small outline" onClick={() => save(list.filter((x) => x.id !== p.id))} aria-label={'Remove ' + name}>
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No packages yet">Add one to offer an EV or a loan to drivers.</Empty>
          )}
        </Panel>
      )}
      {open && (
        <PackagePreview
          p={open}
          evs={[...fromPartners.offers, ...list].flatMap((x) => (x.kind === 'ev' ? [x.ev] : []))}
          onRoll={(on) => roll(open, on)}
          onEdit={() => {
            setOpenId(null)
            setEdit(open)
          }}
          onClose={() => setOpenId(null)}
        />
      )}
      {edit && (
        <PackageForm
          p={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onSave={(p) => {
            if (!save(edit === 'new' ? [...list, p] : list.map((x) => (x.id === p.id ? p : x)))) return false
            toast(edit === 'new' ? 'Package added' : 'Package saved')
            setEdit(null)
            setTab('staff')
            return true
          }}
        />
      )}
    </>
  )
}

function PackagePreview({ p, evs, onRoll, onEdit, onClose }: { p: Pkg; evs: EvModel[]; onRoll: (on: boolean) => void; onEdit: () => void; onClose: () => void }) {
  const now = standing(p)
  return (
    <Drawer
      title={nameOf(p)}
      sub="Made by Grab staff"
      onClose={onClose}
      footer={
        <>
          <button className="gp-btn outline" onClick={onEdit}>
            {now.why && !(p.photo && p.poster) ? 'Add pictures' : 'Edit'}
          </button>
          {p.rolledOut ? (
            <button className="gp-btn outline" onClick={() => onRoll(false)}>
              Undo roll out
            </button>
          ) : (
            <button className="gp-btn" disabled={!!now.why} onClick={() => onRoll(true)}>
              Roll out to driver app
            </button>
          )}
        </>
      }
    >
      <p>
        <Badge tone={now.tone}>{now.label}</Badge>
      </p>
      {now.why && <p className="gd-muted">{now.why}</p>}
      {p.poster && (
        <figure className="pk-pic">
          <figcaption>Poster</figcaption>
          <img src={p.poster} alt={'Poster for ' + nameOf(p)} />
        </figure>
      )}
      {p.photo && (
        <figure className="pk-pic">
          <figcaption>Photo</figcaption>
          <img src={p.photo} alt={'Photo for ' + nameOf(p)} />
        </figure>
      )}
      {!!p.files?.length && (
        <section className="pk-pic">
          <h3>Files</h3>
          <FileList files={p.files} load={readFile} />
        </section>
      )}
      {p.kind === 'loan' ? <LoanPreview l={p.loan} evs={evs} heading="Details" /> : <EvPreview m={p.ev} heading="Details" />}
    </Drawer>
  )
}

const TYPES: { kind: Pkg['kind']; title: string; text: string }[] = [
  { kind: 'loan', title: 'Bank loan', text: 'Same fields as a bank’s loan offer' },
  { kind: 'ev', title: 'EV', text: 'Same fields as an EV maker’s model' },
]

function PackageForm({ p, onClose, onSave }: { p: Pkg | null; onClose: () => void; onSave: (p: Pkg) => boolean }) {
  const { db } = usePortal()
  const [kind, setKind] = useState<Pkg['kind']>(p?.kind ?? 'loan')
  const [loan, setLoan] = useState(() => loanForm(p?.kind === 'loan' ? p.loan : null))
  const [ev, setEv] = useState(() => evForm(p?.kind === 'ev' ? p.ev : null))
  const [partnerId, setPartnerId] = useState(p ? (p.kind === 'loan' ? p.loan.bank_id : p.ev.maker_id) : '')
  const [photo, setPhoto] = useState(p?.photo)
  const [poster, setPoster] = useState(p?.poster)
  const [files, setFiles] = useState<DraftFile[]>(p?.files ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const partners = db.partners.filter((x) => x.type === (kind === 'loan' ? 'bank' : 'oem'))
  const partner = partners.find((x) => x.id === partnerId) ?? partners[0]
  const who = kind === 'loan' ? 'bank' : 'EV maker'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!partner) return setError(`Add ${kind === 'loan' ? 'a bank' : 'an EV maker'} on the Partners page first.`)
    const id = p?.id ?? crypto.randomUUID()
    const base = { id, photo, poster, files: files.map(({ id, name, type, size }) => ({ id, name, type, size })), rolledOut: p?.rolledOut }
    const updated_at = new Date().toISOString()
    let next: Pkg
    if (kind === 'loan') {
      const read = readLoan(loan)
      if (!read.body) return setError(read.error)
      const full: LoanProduct = { ...read.body, id, bank_id: partner.id, bank_name: partner.name, updated_at }
      next = { ...base, kind, loan: full }
    } else {
      const read = readEv(ev)
      if (!read.body) return setError(read.error)
      const full: EvModel = { ...read.body, id, maker_id: partner.id, maker_name: partner.name, updated_at }
      next = { ...base, kind, ev: full }
    }
    const noRoom = 'This browser has no room left. Remove an old package or use fewer pictures and files.'
    setBusy(true)
    try {
      await keepFiles(files)
    } catch {
      setBusy(false)
      return setError(noRoom)
    }
    if (onSave(next)) return
    dropFiles(files.filter((f) => f.blob).map((f) => f.id)).catch(() => {})
    setBusy(false)
    setError(noRoom)
  }

  return (
    <FormDrawer title={p ? 'Edit package' : 'Add a package'} save={p ? 'Save changes' : 'Add package'} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Group title="The package">
        {!p && (
          <div className="pk-types" role="group" aria-label="Type of package">
            {TYPES.map((t) => (
              <button
                key={t.kind}
                type="button"
                className="pk-type"
                aria-pressed={kind === t.kind}
                onClick={() => {
                  setKind(t.kind)
                  setError('')
                }}
              >
                <b>{t.title}</b>
                <span>{t.text}</span>
              </button>
            ))}
          </div>
        )}
        <label className="gp-field">
          <span>{kind === 'loan' ? 'Bank' : 'EV maker'}</span>
          <select value={partner?.id ?? ''} onChange={(e) => setPartnerId(e.target.value)}>
            {!partner && <option value="">No {who} yet</option>}
            {partners.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      </Group>
      <Group title="Pictures">
        <PictureField label="Photo" hint="The EV or the offer. JPG, PNG or WebP." value={photo} onChange={setPhoto} />
        <PictureField label="Poster" hint="A wide banner for the home page. JPG, PNG or WebP." value={poster} onChange={setPoster} />
      </Group>
      <FilesField files={files} setFiles={setFiles} load={readFile} />
      {kind === 'loan' ? <LoanFields f={loan} setF={setLoan} /> : <EvFields f={ev} setF={setEv} />}
    </FormDrawer>
  )
}
