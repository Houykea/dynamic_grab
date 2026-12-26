/** Grey shapes in the place of what is loading, so the page does not jump when the data arrives. */
import type { ReactNode } from 'react'

export const Bone = ({ w = '70%', h = 12 }: { w?: number | string; h?: number }) => <span className="sk" style={{ width: w, height: h }} aria-hidden />

/** Screen readers hear "Loading" once instead of the shapes. */
function Skeleton({ children }: { children: ReactNode }) {
  return (
    <div className="sk-group" role="status">
      <span className="gp-sr">Loading</span>
      {children}
    </div>
  )
}
const times = (n: number) => Array.from({ length: n }, (_, i) => i)
const WIDTHS = ['72%', '54%', '64%', '46%', '60%']

const Stats = () => (
  <div className="gp-stats" aria-hidden>
    {times(4).map((i) => (
      <div key={i} className="gp-stat">
        <Bone w="55%" />
        <Bone w={64} h={26} />
        <Bone w="70%" h={10} />
      </div>
    ))}
  </div>
)
const Chips = ({ n }: { n: number }) => (
  <div className="sk-chips" aria-hidden>
    {times(n).map((i) => (
      <Bone key={i} w={i ? 96 : 60} h={34} />
    ))}
  </div>
)
const Rows = ({ cols, rows }: { cols: number; rows: number }) => (
  <div className="sk-table" aria-hidden>
    {times(rows + 1).map((r) => (
      <div key={r} className="sk-row" style={{ gridTemplateColumns: `1.4fr repeat(${cols - 1}, 1fr)` }}>
        {times(cols).map((c) => (
          <Bone key={c} w={WIDTHS[(r + c) % WIDTHS.length]} h={r ? 13 : 9} />
        ))}
      </div>
    ))}
  </div>
)
const FactRows = ({ n }: { n: number }) => (
  <div className="sk-facts" aria-hidden>
    {times(n).map((i) => (
      <div key={i}>
        <Bone w={90 + (i % 3) * 20} />
        <Bone w={70 + (i % 2) * 40} />
      </div>
    ))}
  </div>
)

export const TableSkeleton = ({ cols = 5, rows = 4 }: { cols?: number; rows?: number }) => (
  <Skeleton>
    <Rows cols={cols} rows={rows} />
  </Skeleton>
)
export const FactsSkeleton = ({ n = 5 }: { n?: number }) => (
  <Skeleton>
    <FactRows n={n} />
  </Skeleton>
)
/** A form or a block of code. */
export const BlockSkeleton = ({ h = 44 }: { h?: number }) => (
  <Skeleton>
    <Bone w="100%" h={h} />
  </Skeleton>
)
/** Loan offers and EV models. */
export const OffersSkeleton = () => (
  <Skeleton>
    <div className="of-list" aria-hidden>
      {times(2).map((i) => (
        <div key={i} className="of-card">
          <div className="of-head">
            <Bone w={180} h={18} />
          </div>
          <div className="of-figures">
            {times(4).map((k) => (
              <div key={k}>
                <Bone w="50%" h={10} />
                <Bone w="65%" h={24} />
              </div>
            ))}
          </div>
          <div className="of-rules">
            <FactRows n={3} />
            <FactRows n={2} />
          </div>
        </div>
      ))}
    </div>
  </Skeleton>
)
/** Numbers on top, a table below. */
export const PortfolioSkeleton = () => (
  <Skeleton>
    <Stats />
    <Rows cols={7} rows={6} />
  </Skeleton>
)
/** The bank's applications: the list, and the chosen one beside it. */
export const ApplicationsSkeleton = () => (
  <Skeleton>
    <Stats />
    <Chips n={7} />
    <div className="px-cols">
      <div className="px-wide">
        <Rows cols={5} rows={7} />
      </div>
      <div className="px-card px-narrow ax-detail">
        <Bone w="50%" h={18} />
        <Bone w="100%" h={150} />
        <FactRows n={6} />
      </div>
    </div>
  </Skeleton>
)
/** The EV maker's board. */
export const BoardSkeleton = () => (
  <Skeleton>
    <Stats />
    <Chips n={3} />
    <div className="ax-board" aria-hidden>
      {[1, 2, 2, 1, 2, 3].map((n, i) => (
        <div key={i} className="px-lane">
          <Bone w="60%" h={14} />
          {times(n).map((k) => (
            <div key={k} className="px-lead sk-card">
              <Bone w="75%" />
              <Bone w="60%" h={10} />
              <Bone w="50%" h={10} />
              <Bone w={96} h={28} />
            </div>
          ))}
        </div>
      ))}
    </div>
  </Skeleton>
)
/** Grab's drivers page. */
export const DriversSkeleton = () => (
  <Skeleton>
    <Chips n={7} />
    <Rows cols={5} rows={8} />
  </Skeleton>
)
/** Grab's dashboard. */
export const DashboardSkeleton = () => (
  <Skeleton>
    <div className="gd-tiles" aria-hidden>
      {times(4).map((i) => (
        <div key={i} className="gd-tile sk-card">
          <Bone w="60%" />
          <Bone w={48} h={24} />
          <Bone w="50%" h={10} />
        </div>
      ))}
    </div>
    <div className="gd-cols" aria-hidden>
      {[2, 8].map((n) => (
        <div key={n} className="gd-card">
          <Bone w="35%" h={16} />
          <FactRows n={n} />
        </div>
      ))}
    </div>
    <Rows cols={5} rows={5} />
  </Skeleton>
)
