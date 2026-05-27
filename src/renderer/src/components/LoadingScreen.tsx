export default function LoadingScreen() {
  return (
    <div className="app-window">
      <div className="app-shell loading-screen">
        <div className="loading-logo">Daily Todo</div>
        <div className="loading-spinner" aria-hidden="true" />
        <div className="loading-text">加载中…</div>
      </div>
    </div>
  )
}
