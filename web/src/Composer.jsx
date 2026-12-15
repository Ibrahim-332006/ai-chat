import { useRef } from 'react';
import { PendingFiles } from './Attachments';
import Camera from './Camera';
import { AttachIcon, CameraIcon, SendIcon, StopIcon } from './Icons';
import { ACCEPT, MAX_FILES } from './files';

// The editing banner, the picked files, the camera dialog and the composer card.
// No state of its own: everything comes from App and useAttachments as props.
// A fragment, so the DOM stays exactly as it was inside <main>.
export default function Composer({
    input,
    onInputChange,
    onSubmit,
    onStop,
    sending,
    canSend,
    editingMessage,
    onCancelEdit,
    pending,
    onPickFiles,
    onRemoveFile,
    cameraInputRef,
    cameraOpen,
    onOpenCamera,
    onTakePhoto,
    onCloseCamera,
}) {
    const fileInputRef = useRef(null);

    return (
        <>
            {editingMessage && (
                <div className="editing">
                    <span>Editing your last message</span>
                    <button type="button" onClick={onCancelEdit}>
                        Cancel
                    </button>
                </div>
            )}

            <PendingFiles files={pending} onRemove={onRemoveFile} />

            {cameraOpen && <Camera onCapture={onTakePhoto} onClose={onCloseCamera} />}

            {/* A card: the text on top, then a tools row (attach and camera at the start, send/stop at the end).
                The text comes first in the DOM too, so Tab reaches it before the buttons */}
            <form className="composer" onSubmit={onSubmit}>
                <textarea
                    value={input}
                    dir="auto"
                    rows={1}
                    onChange={(e) => onInputChange(e.target.value)}
                    onKeyDown={(e) => {
                        // Enter sends, Shift+Enter adds a new line
                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            e.currentTarget.form.requestSubmit();
                        }
                    }}
                    placeholder="Type a message…"
                    maxLength={2000}
                />
                <div className="composer-toolbar">
                    <div className="composer-tools">
                        <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept={ACCEPT}
                            hidden
                            onChange={onPickFiles}
                        />
                        <button
                            type="button"
                            className="composer-btn attach"
                            aria-label="Attach files"
                            title={`Attach files (max ${MAX_FILES})`}
                            disabled={sending || editingMessage || pending.length >= MAX_FILES}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <AttachIcon />
                        </button>
                        <input
                            ref={cameraInputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            hidden
                            onChange={onPickFiles}
                        />
                        <button
                            type="button"
                            className="composer-btn attach"
                            aria-label="Take a photo"
                            title="Take a photo"
                            disabled={sending || editingMessage || pending.length >= MAX_FILES}
                            onClick={onOpenCamera}
                        >
                            <CameraIcon />
                        </button>
                    </div>
                    {sending ? (
                        <button
                            key="stop"
                            type="button"
                            className="composer-btn stop"
                            aria-label="Stop generating"
                            title="Stop"
                            onClick={onStop}
                        >
                            <StopIcon />
                        </button>
                    ) : (
                        <button
                            key="send"
                            type="submit"
                            className="composer-btn"
                            aria-label="Send message"
                            title="Send (Enter)"
                            disabled={!canSend}
                        >
                            <SendIcon />
                        </button>
                    )}
                </div>
            </form>
        </>
    );
}