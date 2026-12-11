import { useEffect, useRef, useState } from 'react'
import './Camera.css'

// Why the camera could not open, in words the user understands
function cameraError(err) {
  if (err?.name === 'NotAllowedError') {
    return 'Camera permission was denied. Allow it in the browser and try again.'
  }
  if (err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError') {
    return 'No camera was found.'
  }
  if (err?.name === 'NotReadableError') return 'The camera is being used by another app.'
  return 'Could not open the camera.'
}

// Desktop camera: live preview, Capture, then Retake or Use photo. The photo is a JPEG File.
export default function Camera({ onCapture, onClose }) {
  const videoRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [photo, setPhoto] = useState(null)
  // The browser only gives camera access on https or localhost
  const supported = Boolean(navigator.mediaDevices?.getUserMedia)

  useEffect(() => {
    if (!supported) return
    let stream = null
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((track) => track.stop())
          return
        }
        stream = s
        if (videoRef.current) videoRef.current.srcObject = s
      })
      .catch((err) => {
        if (!cancelled) setError(cameraError(err))
      })
    // The camera turns off as soon as the dialog closes
    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [supported])

  // Escape closes the dialog, like Cancel
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // The preview of a captured photo is freed when it is replaced or the dialog closes
  useEffect(() => {
    if (!photo) return
    return () => URL.revokeObjectURL(photo.url)
  }, [photo])

  function capture() {
    const video = videoRef.current
    if (!video?.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (blob) setPhoto({ blob, url: URL.createObjectURL(blob) })
      },
      'image/jpeg',
      0.9,
    )
  }

  function confirmPhoto() {
    // photo-2026-12-10-06-45-12.jpg
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
    onCapture(new File([photo.blob], `photo-${stamp}.jpg`, { type: 'image/jpeg' }))
  }

  const message = supported ? error : 'The camera is not available here. It needs https or localhost.'

  return (
    <div className="camera-backdrop" onClick={onClose}>
      <div
        className="camera-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="camera-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="camera-title">Take a photo</h2>

        <div className="camera-view">
          {message && (
            <p className="camera-message" role="alert">
              {message}
            </p>
          )}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            hidden={Boolean(message || photo)}
            onLoadedMetadata={() => setReady(true)}
          />
          {photo && <img src={photo.url} alt="Captured photo" />}
        </div>

        <div className="camera-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          {photo ? (
            <>
              <button type="button" onClick={() => setPhoto(null)}>
                Retake
              </button>
              <button type="button" className="primary" onClick={confirmPhoto}>
                Use photo
              </button>
            </>
          ) : (
            <button
              type="button"
              className="primary"
              onClick={capture}
              disabled={!ready || Boolean(message)}
            >
              Capture
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
