import { useEffect, useMemo, useRef, useState } from 'react'
import {
  clampCropRect,
  createInitialCropRect,
  cropImageToIcon,
  loadImage,
  rotateImageDataUrl,
  type CropRect
} from '../utils/iconImage'

type ImageCropModalProps = {
  open: boolean
  imageSrc: string | null
  onConfirm: (croppedDataUrl: string) => void
  onCancel: () => void
}

const VIEWPORT_SIZE = 280

type DisplayMetrics = {
  width: number
  height: number
  scale: number
  offsetX: number
  offsetY: number
}

function getDisplayMetrics(naturalWidth: number, naturalHeight: number): DisplayMetrics {
  const scale = Math.min(VIEWPORT_SIZE / naturalWidth, VIEWPORT_SIZE / naturalHeight)
  const width = naturalWidth * scale
  const height = naturalHeight * scale
  return {
    width,
    height,
    scale,
    offsetX: (VIEWPORT_SIZE - width) / 2,
    offsetY: (VIEWPORT_SIZE - height) / 2
  }
}

function naturalToDisplay(
  naturalX: number,
  naturalY: number,
  metrics: DisplayMetrics
): { x: number; y: number } {
  return {
    x: metrics.offsetX + naturalX * metrics.scale,
    y: metrics.offsetY + naturalY * metrics.scale
  }
}

export default function ImageCropModal({ open, imageSrc, onConfirm, onCancel }: ImageCropModalProps) {
  const [workingSrc, setWorkingSrc] = useState<string | null>(null)
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 })
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, size: 0 })
  const [processing, setProcessing] = useState(false)
  const [rotating, setRotating] = useState(false)
  const dragRef = useRef<{ mode: 'move' | 'resize'; startX: number; startY: number; startCrop: CropRect } | null>(
    null
  )

  const metrics = useMemo(() => {
    if (!naturalSize.width || !naturalSize.height) return null
    return getDisplayMetrics(naturalSize.width, naturalSize.height)
  }, [naturalSize])

  const displayCrop = useMemo(() => {
    if (!metrics) return null
    const topLeft = naturalToDisplay(crop.x, crop.y, metrics)
    return {
      left: topLeft.x,
      top: topLeft.y,
      size: crop.size * metrics.scale
    }
  }, [crop, metrics])

  useEffect(() => {
    if (!open || !imageSrc) {
      setWorkingSrc(null)
      return
    }
    setWorkingSrc(imageSrc)
  }, [open, imageSrc])

  useEffect(() => {
    if (!open || !workingSrc) return

    let cancelled = false
    loadImage(workingSrc)
      .then((image) => {
        if (cancelled) return
        setNaturalSize({ width: image.width, height: image.height })
        setCrop(createInitialCropRect(image.width, image.height))
      })
      .catch(() => {
        if (!cancelled) onCancel()
      })

    return () => {
      cancelled = true
    }
  }, [open, workingSrc, onCancel])

  useEffect(() => {
    if (!open) return

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onCancel()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  useEffect(() => {
    function onPointerMove(event: PointerEvent): void {
      const drag = dragRef.current
      if (!drag || !metrics) return

      const deltaX = (event.clientX - drag.startX) / metrics.scale
      const deltaY = (event.clientY - drag.startY) / metrics.scale

      if (drag.mode === 'move') {
        setCrop(
          clampCropRect(
            {
              ...drag.startCrop,
              x: drag.startCrop.x + deltaX,
              y: drag.startCrop.y + deltaY
            },
            naturalSize.width,
            naturalSize.height
          )
        )
        return
      }

      const startBottom = drag.startCrop.y + drag.startCrop.size
      const startRight = drag.startCrop.x + drag.startCrop.size
      const nextSize = Math.max(24, drag.startCrop.size + Math.max(deltaX, deltaY))
      setCrop(
        clampCropRect(
          {
            x: startRight - nextSize,
            y: startBottom - nextSize,
            size: nextSize
          },
          naturalSize.width,
          naturalSize.height
        )
      )
    }

    function onPointerUp(): void {
      dragRef.current = null
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [metrics, naturalSize.height, naturalSize.width])

  if (!open || !workingSrc || !metrics || !displayCrop) return null

  async function handleRotate(clockwise: boolean): Promise<void> {
    setRotating(true)
    try {
      const rotated = await rotateImageDataUrl(workingSrc, clockwise)
      setWorkingSrc(rotated)
    } finally {
      setRotating(false)
    }
  }

  async function handleConfirm(): Promise<void> {
    setProcessing(true)
    try {
      const cropped = await cropImageToIcon(workingSrc, crop)
      onConfirm(cropped)
    } finally {
      setProcessing(false)
    }
  }

  function startMove(event: React.PointerEvent<HTMLDivElement>): void {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      mode: 'move',
      startX: event.clientX,
      startY: event.clientY,
      startCrop: crop
    }
  }

  function startResize(event: React.PointerEvent<HTMLButtonElement>): void {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      mode: 'resize',
      startX: event.clientX,
      startY: event.clientY,
      startCrop: crop
    }
  }

  return (
    <div className="crop-overlay" onClick={onCancel}>
      <div className="crop-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="crop-header">
          <div>
            <div className="crop-title">裁剪图标</div>
            <div className="crop-subtitle">拖动方框选择区域，可旋转或缩放后确认</div>
          </div>
        </div>

        <div className="crop-toolbar">
          <button
            type="button"
            className="btn-ghost"
            disabled={rotating || processing}
            onClick={() => void handleRotate(false)}
          >
            向左旋转
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={rotating || processing}
            onClick={() => void handleRotate(true)}
          >
            向右旋转
          </button>
        </div>

        <div className="crop-viewport">
          <img
            className="crop-image"
            src={workingSrc}
            alt=""
            draggable={false}
            style={{
              width: metrics.width,
              height: metrics.height,
              left: metrics.offsetX,
              top: metrics.offsetY
            }}
          />
          <div
            className="crop-box"
            style={{
              left: displayCrop.left,
              top: displayCrop.top,
              width: displayCrop.size,
              height: displayCrop.size
            }}
            onPointerDown={startMove}
          >
            <button
              type="button"
              className="crop-handle"
              title="缩放选区"
              onPointerDown={startResize}
            />
          </div>
        </div>

        <div className="crop-actions">
          <button type="button" className="btn-ghost" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={processing || rotating}
            onClick={() => void handleConfirm()}
          >
            {processing ? '处理中…' : '使用此区域'}
          </button>
        </div>
      </div>
    </div>
  )
}
