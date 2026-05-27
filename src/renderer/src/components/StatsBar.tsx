import type { Filter } from '../types'

type StatsBarProps = {
  pending: number
  done: number
  filter: Filter
  onFilterChange: (filter: Filter) => void
}

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'high', label: '高优先' },
  { key: 'pending', label: '未完成' }
]

export default function StatsBar({ pending, done, filter, onFilterChange }: StatsBarProps) {
  return (
    <>
      <div className="stats-row">
        <div className="stat-card pending">
          <div className="stat-value">{pending}</div>
          <div className="stat-label">待完成</div>
        </div>
        <div className="stat-card done">
          <div className="stat-value">{done}</div>
          <div className="stat-label">已完成</div>
        </div>
      </div>
      <div className="filter-row">
        {FILTERS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            className={`filter-pill ${filter === key ? 'active' : ''}`}
            onClick={() => onFilterChange(key)}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  )
}
