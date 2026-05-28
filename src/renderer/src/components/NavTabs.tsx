import type { AppPage } from '../types'

type NavTabsProps = {
  active: AppPage
  onChange: (page: AppPage) => void
}

const TABS: { id: AppPage; label: string }[] = [
  { id: 'home', label: '今日' },
  // { id: 'history', label: '历史' },
  { id: 'summary', label: '总结' }
]

export default function NavTabs({ active, onChange }: NavTabsProps) {
  return (
    <nav className="nav-tabs" aria-label="页面导航">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`nav-tab ${active === tab.id ? 'active' : ''}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  )
}
