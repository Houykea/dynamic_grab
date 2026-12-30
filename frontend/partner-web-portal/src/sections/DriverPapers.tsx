/** The papers that come from the driver, on one application: photos in the app first, then the originals at the bank. */
import { useEffect, useState } from 'react'
import { server } from '../api'
import { usePortal } from '../store'
import { useApi } from '../useApi'
import type { ApiApplication, List, LoanProduct } from '../api'
import { usd } from '../data'
import { papersOf } from '../papers'
import { Icon } from '../ui'

/** What the driver sent from the app. Each opens full size in a new tab. */
function Photos({ id }: { id: string }) {
  const [photos, setPhotos] = useState<{ id: string; slot: string }[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    server<{ papers: { id: string; slot: string }[] }>('/papers?application=' + id).then(
      (r) => setPhotos(r.papers),
      (e: Error) => setError(e.message),
    )
  }, [id])
  if (error) return <small>{error}</small>
  if (!photos) return null
  if (!photos.length) return <small>No photos arrived. Check the originals.</small>
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {photos.map((p) => (
        <a key={p.id} href={'/api/paper?id=' + p.id} target="_blank" rel="noreferrer" title={p.slot}>
          <img src={'/api/paper?id=' + p.id} alt={p.slot} width={72} height={56} style={{ objectFit: 'cover', borderRadius: 8 }} />
        </a>
      ))}
    </div>
  )
}

export function DriverPapers({ a }: { a: ApiApplication }) {
  const { me } = usePortal()
  const seen = !!a.loan && me!.type !== 'oem'
  // Grab reads the bank's own list of offers
  const { data } = useApi<List<LoanProduct>>(seen ? '/v1/loan-products' : null, me!.type === 'admin' ? a.portal?.bankId : undefined)
  const papers = papersOf(data?.data.find((p) => p.id === a.loan?.product_id)?.documents_needed ?? [])
  if (!seen || !papers.length) return null
  const first = a.ev_model.price_usd - a.loan!.amount_usd
  const photos = papers.filter((p) => p.photo)
  const originals = papers.filter((p) => p.original)
  const signing = a.status === 'approved' || a.status === 'ordered'
  return (
    <>
      <h3 className="gp-dh">Papers from the driver</h3>
      <div className="dp">
        {photos.length > 0 && (
          <section>
            <b>Photos in the app</b>
            <ul>
              {photos.map((p) => (
                <li key={p.id}>{p.label}</li>
              ))}
            </ul>
            {me!.type === 'bank' && (a.status === 'rejected' || a.status === 'cancelled' ? <small>The photos closed with this request.</small> : <Photos id={a.id} />)}
          </section>
        )}
        {originals.length > 0 && a.status !== 'rejected' && a.status !== 'cancelled' && (
          <section>
            <b>{me!.type === 'bank' ? 'Brings to you after your yes' : 'Brings to the bank after its yes'}</b>
            <ul>
              {originals.map((p) => (
                <li key={p.id}>{p.label}</li>
              ))}
              {first > 0 && <li>First payment: {usd(first)}</li>}
            </ul>
          </section>
        )}
      </div>
      {signing && me!.type === 'bank' && (
        <div className="ax-act">
          <h3>When the driver comes to sign</h3>
          <ol className="dp-steps">
            <li>Compare the original papers with the driver.</li>
            <li>Agree how the first payment{first > 0 ? ` of ${usd(first)}` : ''} is paid: to you or to {a.ev_model.maker_name}.</li>
            <li>Sign the loan contract together.</li>
          </ol>
          <p className="dp-back">
            <Icon name="shield" size={17} /> Give the ID card and family book back. The driver app tells drivers not to leave them.
          </p>
        </div>
      )}
    </>
  )
}
