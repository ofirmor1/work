import { useEffect, useRef, useState, useCallback } from 'react'

export default function CameraView({ onCapture, active, capturedImage }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const [hasPermission, setHasPermission] = useState(null)
  const [cameraError, setCameraError] = useState(null)
  const [flash, setFlash] = useState(false)

  const startCamera = useCallback(async () => {
    setCameraError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      setHasPermission(true)
    } catch (err) {
      console.error(err)
      setHasPermission(false)
      setCameraError(
        err.name === 'NotAllowedError'
          ? 'גישה למצלמה נדחתה — אנא אפשר גישה בהגדרות'
          : 'לא ניתן לפתוח את המצלמה: ' + err.message
      )
    }
  }, [])

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
  }, [])

  useEffect(() => {
    if (active) {
      startCamera()
    } else {
      stopCamera()
    }
    return stopCamera
  }, [active, startCamera, stopCamera])

  const capture = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return
    const video = videoRef.current
    const canvas = canvasRef.current
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92)
    setFlash(true)
    setTimeout(() => setFlash(false), 200)
    onCapture(dataUrl)
  }, [onCapture])

  // Captured image view
  if (capturedImage) {
    return (
      <div className="camera-container">
        <img src={capturedImage} alt="צילום" className="captured-img" />
      </div>
    )
  }

  // Permission denied / error
  if (hasPermission === false) {
    return (
      <div className="camera-container camera-error-view">
        <div className="camera-error-icon">📷</div>
        <p className="camera-error-text">{cameraError}</p>
        <button className="btn-primary" onClick={startCamera}>נסה שוב</button>
      </div>
    )
  }

  return (
    <div className="camera-container">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="camera-video"
      />
      {flash && <div className="capture-flash" />}

      {/* Viewfinder overlay */}
      <div className="viewfinder">
        <div className="vf-corner vf-tl" />
        <div className="vf-corner vf-tr" />
        <div className="vf-corner vf-bl" />
        <div className="vf-corner vf-br" />
        <p className="vf-hint">כוון את הטקסט הארמי למסגרת</p>
      </div>

      {/* Capture button */}
      <div className="camera-controls">
        <button
          className="btn-capture"
          onClick={capture}
          disabled={hasPermission === null}
          aria-label="צלם"
        >
          <span className="btn-capture-inner" />
        </button>
      </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </div>
  )
}
