import { useRef, useState } from 'react';
import { createConversation, getConversation, regenerateStream, sendMessageStream } from './api';

// The open conversation: its messages, the text being typed, and sending, stopping,
// regenerating and editing a reply.
// activeId stays in App: useConversations needs it, and this hook needs useConversations'
// refreshList, so owning it here would make the two hooks wait on each other.
// pending and setPending come from useAttachments: send clears them and gives them back on a rollback.
export function useChat({ activeId, setActiveId, pending, setPending, setError, refreshList }) {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [editingMessage, setEditingMessage] = useState(false);
    const abortRef = useRef(null);

    // The conversation ends with a user message and its reply: it can be regenerated or edited
    const canRegenerate =
        !sending &&
        messages.length >= 2 &&
        messages.at(-1).role === 'assistant' &&
        messages.at(-2).role === 'user';
    // An edit needs text. A new message needs text or a ready file, and no upload still running.
    const canSend = editingMessage
        ? input.trim() !== ''
        : !pending.some((p) => p.status === 'uploading') &&
        (input.trim() !== '' || pending.some((p) => p.status === 'ready'));

    // Stops any reply and loads another conversation (App also closes the sidebar)
    async function loadConversation(id) {
        abortRef.current?.abort();
        setError('');
        setEditingMessage(false);
        setActiveId(id);
        try {
            const conv = await getConversation(id);
            setMessages(conv.messages);
        } catch (err) {
            setError(err.message);
        }
    }

    // Stops any reply and empties the screen, without asking the server for anything.
    // Used by "New chat" and when the open conversation is deleted.
    function resetChat() {
        abortRef.current?.abort();
        setEditingMessage(false);
        setActiveId(null);
        setMessages([]);
    }

    function stop() {
        abortRef.current?.abort();
    }

    function appendToLast(piece) {
        setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            next[next.length - 1] = { ...last, content: last.content + piece };
            return next;
        });
    }

    // Runs one streamed reply. `begin` shows the new messages; `rollback` puts the screen
    // back when the reply fails or is stopped (the server saves nothing in that case).
    async function runReply(streamFn, { begin, rollback }) {
        setSending(true);
        begin();

        const controller = new AbortController();
        abortRef.current = controller;

        try {
            await streamFn(controller.signal, appendToLast);
        } catch (err) {
            if (err.name === 'AbortError') {
                // Only roll back when this reply was stopped, not when another chat was opened
                if (abortRef.current === controller) rollback();
            } else {
                setError(err.message);
                rollback();
            }
        } finally {
            setSending(false);
            refreshList().catch(() => { });
        }
    }

    function startEdit() {
        setEditingMessage(true);
        setInput(messages.at(-2).content);
    }

    function cancelEdit() {
        setEditingMessage(false);
        setInput('');
    }

    // editedText is undefined for a plain regenerate
    async function regenerate(editedText) {
        if (sending || !activeId || !canRegenerate) return;
        const id = activeId;
        const previous = messages;
        const text = editedText ?? previous.at(-2).content;

        setError('');
        setEditingMessage(false);
        setInput('');

        await runReply((signal, onText) => regenerateStream(id, editedText, onText, signal), {
            begin: () =>
                setMessages([
                    ...previous.slice(0, -2),
                    { ...previous.at(-2), content: text },
                    { role: 'assistant', content: '' },
                ]),
            rollback: () => {
                setMessages(previous);
                if (editedText !== undefined) {
                    setEditingMessage(true);
                    setInput(editedText);
                }
            },
        });
    }

    async function send(e) {
        e.preventDefault();
        const text = input.trim();
        if (sending || !canSend) return;

        if (editingMessage) {
            await regenerate(text);
            return;
        }

        const files = pending.filter((p) => p.status === 'ready');
        let id = activeId;
        setError('');
        try {
            if (!id) {
                const conv = await createConversation();
                id = conv.id;
                setActiveId(id);
            }
        } catch (err) {
            setError(err.message);
            return;
        }

        // The message shows its files right away (pictures from this device, no request)
        const shown = files.map(({ id: fileId, kind, name, size, previewUrl }) => ({
            id: fileId,
            kind,
            name,
            size,
            previewUrl,
        }));
        const picked = pending;
        setInput('');
        setPending([]);
        await runReply(
            (signal, onText) => sendMessageStream(id, text, onText, signal, files.map((f) => f.id)),
            {
                begin: () =>
                    setMessages((prev) => [
                        ...prev,
                        { role: 'user', content: text, attachments: shown },
                        { role: 'assistant', content: '' },
                    ]),
                rollback: () => {
                    setMessages((prev) => prev.slice(0, -2));
                    setInput(text);
                    // Nothing was saved, so the same files can be sent again
                    setPending(picked);
                },
            },
        );
    }

    return {
        messages,
        input,
        setInput,
        sending,
        editingMessage,
        canRegenerate,
        canSend,
        loadConversation,
        resetChat,
        stop,
        startEdit,
        cancelEdit,
        regenerate,
        send,
    };
}