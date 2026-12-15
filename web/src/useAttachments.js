import { useRef, useState } from 'react';
import { deleteAttachment, uploadAttachment } from './api';
import { MAX_FILES, checkFile } from './files';

// Files picked for the next message, their uploads, and the camera.
// setError comes from App, so a "too many files" error shows in the same place as before.
export function useAttachments({ setError }) {
    const fileKeyRef = useRef(0);
    // Files picked for the next message: { key, file, type, kind, name, size, previewUrl, status, id, error, controller }
    const [pending, setPending] = useState([]);
    const cameraInputRef = useRef(null);
    const [cameraOpen, setCameraOpen] = useState(false);

    // Each picked file is checked here, then uploaded on its own; a bad file shows its error in its chip
    function pickFiles(e) {
        const picked = [...e.target.files];
        e.target.value = ''; // lets the same file be picked again after removing it
        addFiles(picked);
    }

    function addFiles(picked) {
        const room = MAX_FILES - pending.length;
        if (picked.length > room) setError(`You can attach up to ${MAX_FILES} files`);

        const items = picked.slice(0, Math.max(room, 0)).map((file) => {
            const check = checkFile(file);
            fileKeyRef.current += 1;
            return {
                key: fileKeyRef.current,
                file,
                name: file.name,
                size: file.size,
                type: check.type,
                kind: check.kind ?? null,
                previewUrl: check.kind === 'image' ? URL.createObjectURL(file) : null,
                status: check.error ? 'error' : 'uploading',
                error: check.error ?? '',
                controller: new AbortController(),
            };
        });
        setPending((prev) => [...prev, ...items]);
        items.filter((item) => item.status === 'uploading').forEach(uploadPending);
    }

    function updatePending(key, changes) {
        setPending((prev) => prev.map((p) => (p.key === key ? { ...p, ...changes } : p)));
    }

    async function uploadPending(item) {
        try {
            const saved = await uploadAttachment(item.file, {
                type: item.type,
                signal: item.controller.signal,
            });
            updatePending(item.key, { status: 'ready', id: saved.id });
        } catch (err) {
            if (err.name !== 'AbortError') updatePending(item.key, { status: 'error', error: err.message });
        }
    }

    function removePending(item) {
        setPending((prev) => prev.filter((p) => p.key !== item.key));
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        if (item.status === 'uploading') item.controller.abort();
        // The server also removes unsent files after 24 hours, so a failed delete is harmless
        else if (item.status === 'ready') deleteAttachment(item.id).catch(() => { });
    }

    // Phones open their own camera app from a file input; desktops get the live preview dialog
    function openCamera() {
        if (window.matchMedia?.('(pointer: coarse)').matches) cameraInputRef.current?.click();
        else setCameraOpen(true);
    }

    // A photo from the dialog is checked and uploaded like any picked file
    function takePhoto(file) {
        setCameraOpen(false);
        addFiles([file]);
    }

    return {
        pending,
        setPending,
        cameraInputRef,
        cameraOpen,
        setCameraOpen,
        pickFiles,
        removePending,
        openCamera,
        takePhoto,
    };
}
