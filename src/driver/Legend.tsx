import type { ReactNode } from 'react'
import { T } from '../i18n'
import { LabelPill } from './EVHome'

/** "What do the labels mean?" One line per label, same colours as on the map. */
export function Legend({ onClose }: { onClose: () => void }) {
  const rows: [ReactNode, string][] = [
    [
      <span className="d-st partner demo" key="p">
        <span>
          <i className="g">G</i>
          <b>៛675</b>
        </span>
      </span>,
      'Grab partner. You pay the Grab price shown. Each station sets its own.',
    ],
    [
      <span className="d-st charge demo" key="n">
        <span>
          <b>៛750</b>
        </span>
      </span>,
      'Not a Grab partner. You pay the normal price.',
    ],
    [<LabelPill key="r" l={{ kind: 'roaming', text: 'ROAMING', tone: 'blue' }} />, "Another network's charger. Start and pay in UnifyCharge as usual. The receipt takes a moment."],
    [<LabelPill key="f" l={{ kind: 'fits', text: 'Fits your EV', tone: 'green' }} />, 'Has a plug for your motorbike, tuk-tuk or car.'],
    [<LabelPill key="x" l={{ kind: 'nofit', text: 'No plug for your EV', tone: 'red' }} />, "You can't charge here. Shown faded on the map."],
  ]
  return (
    <div className="d-scrim" onClick={onClose}>
      <div className="d-bsheet" role="dialog" aria-label="Map labels" onClick={(e) => e.stopPropagation()}>
        <span className="d-grab" />
        <h3 className="d-tryh"><T>What the labels mean</T></h3>
        <ul className="d-legend">
          {rows.map(([k, text]) => (
            <li key={text}>
              <span className="d-legend-k">{k}</span>
              <span><T>{text}</T></span>
            </li>
          ))}
        </ul>
        <p className="d-muted d-fine"><T>Grab price only at Grab partner stations. Sample data.</T></p>
        <button className="d-btn" onClick={onClose}>
          <T>Got it</T>
        </button>
      </div>
    </div>
  )
}
