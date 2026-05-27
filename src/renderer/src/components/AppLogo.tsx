import type { CSSProperties } from 'react'
import type { IconSettings } from '../types'

type AppLogoProps = {
  icon: IconSettings
}

function shapeRadius(icon: IconSettings): string {
  if (icon.shape === 'circle') return '999px'
  if (icon.shape === 'square') return '4px'
  return '10px'
}

export default function AppLogo({ icon }: AppLogoProps) {
  const radius = shapeRadius(icon)

  const frameStyle: CSSProperties = {
    width: icon.size,
    height: icon.size,
    borderRadius: radius
  }

  if (icon.mode === 'image' && icon.imageData) {
    return (
      <img
        className="app-logo app-logo-image"
        src={icon.imageData}
        alt=""
        draggable={false}
        style={frameStyle}
      />
    )
  }

  const style: CSSProperties = {
    ...frameStyle,
    background: `linear-gradient(135deg, ${icon.colorStart} 0%, ${icon.colorEnd} 100%)`,
    fontSize: Math.max(11, Math.round(icon.size * 0.46))
  }

  return (
    <div className="app-logo" style={style}>
      {(icon.letter || 'T').slice(0, 2).toUpperCase()}
    </div>
  )
}
