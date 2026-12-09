import { useEffect, useState } from 'react'
import { getAttachmentBlob } from './api'

// 2048 -> "2 KB", 1572864 -> "1.5 MB"
function formatSize(bytes) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// PDF and text files: a card with the name and size. Clicking downloads the file.
function FileCard({ file, unavailable = false }) {
    const [error, setError] = useState('')

    async function download() {
        setError('')
        try {
            const blob = await getAttachmentBlob(file.id)
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = file.name
            link.click()
            // Give the browser a moment to start the download before freeing the memory
            setTimeout(() => URL.revokeObjectURL(url), 1000)
        } catch (err) {
            setError(err.message)
        }
    }

    const label = file.kind === 'pdf' ? 'PDF' : file.kind === 'image' ? 'IMG' : 'TXT'
    return (
        <button
            type="button"
            className={`attachment-file ${unavailable ? 'unavailable' : ''}`}
            aria-label={unavailable ? `${file.name} (not available)` : `Download ${file.name}`}
            title={file.name}
            disabled={unavailable}
            onClick={download}
        >
            <span className="attachment-icon" aria-hidden="true">
                {label}
            </span>
            <span className="attachment-meta">
                <span className="attachment-name" dir="auto">
                    {file.name}
                </span>
                <span className={error ? 'attachment-error' : 'attachment-size'}>
                    {unavailable ? 'Not available' : error || formatSize(file.size)}
                </span>
            </span>
        </button>
    )
}

// Images need the token, so they are fetched as a blob and shown with an object URL.
// A file picked on this device (previewUrl) is shown right away, without a request.
function AttachmentImage({ file }) {
    const [url, setUrl] = useState(file.previewUrl ?? null)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (file.previewUrl) return
        const controller = new AbortController()
        let objectUrl = null
        getAttachmentBlob(file.id, controller.signal)
            .then((blob) => {
                if (controller.signal.aborted) return
                objectUrl = URL.createObjectURL(blob)
                setUrl(objectUrl)
            })
            .catch((err) => {
                if (err.name !== 'AbortError') setFailed(true)
            })
        // Leaving the screen stops the request and frees the image memory
        return () => {
            controller.abort()
            if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
    }, [file.id, file.previewUrl])

    if (failed) return <FileCard file={file} unavailable />
    if (!url) {
        return <span className="attachment-image loading" role="img" aria-label={`Loading ${file.name}`} />
    }
    return (
        <a className="attachment-image" href={url} target="_blank" rel="noopener noreferrer" title={file.name}>
            <img src={url} alt={file.name} />
        </a>
    )
}

// The files of one message, shown above its text
export default function Attachments({ files }) {
    if (!files?.length) return null
    return (
        <div className="attachments">
            {files.map((file) =>
                file.kind === 'image' ? (
                    <AttachmentImage key={file.id} file={file} />
                ) : (
                    <FileCard key={file.id} file={file} />
                ),
            )}
        </div>
    )
}