import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import Attachments from './Attachments';
import Logo from './Logo';

// The messages of the open conversation, or the logo when there are none.
// copiedIndex is local state; everything else comes from App as props.
export default function MessageList({
    messages,
    sending,
    canRegenerate,
    editingMessage,
    onRegenerate,
    onEdit,
    onError,
}) {
    const [copiedIndex, setCopiedIndex] = useState(null);
    const bottomRef = useRef(null);

    // Keep the newest message in view while replies stream in
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    async function copyReply(text, index) {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedIndex(index);
            setTimeout(() => setCopiedIndex(null), 1500);
        } catch {
            onError('Could not copy to the clipboard');
        }
    }

    return (
        <div className="messages">
            {messages.length === 0 && (
                // Only the logo is shown; screen readers still hear the name
                <div className="empty-state" role="img" aria-label="AxI">
                    <Logo size={64} />
                </div>
            )}
            {messages.map((m, i) => {
                const streaming = sending && i === messages.length - 1;
                const isLastReply = canRegenerate && i === messages.length - 1;
                const isLastQuestion = canRegenerate && i === messages.length - 2;
                return (
                    <div key={i} className={`message ${m.role}`} dir="auto">
                        <Attachments files={m.attachments} />
                        {m.content ? (
                            m.role === 'assistant' ? (
                                <Markdown>{m.content}</Markdown>
                            ) : (
                                m.content
                            )
                        ) : streaming ? (
                            <span className="typing-dots">
                                <span></span>
                                <span></span>
                                <span></span>
                            </span>
                        ) : (
                            ''
                        )}

                        {m.role === 'assistant' && m.content && !streaming && (
                            <div className="actions">
                                <button
                                    className="copy"
                                    type="button"
                                    onClick={() => copyReply(m.content, i)}
                                >
                                    {copiedIndex === i ? 'Copied' : 'Copy'}
                                </button>
                                {isLastReply && (
                                    <button
                                        className="copy"
                                        type="button"
                                        onClick={() => onRegenerate()}
                                    >
                                        Regenerate
                                    </button>
                                )}
                            </div>
                        )}
                        {isLastQuestion && !editingMessage && (
                            <div className="actions">
                                <button className="copy" type="button" onClick={onEdit}>
                                    Edit
                                </button>
                            </div>
                        )}
                    </div>
                );
            })}
            <div ref={bottomRef} />
        </div>
    );
}