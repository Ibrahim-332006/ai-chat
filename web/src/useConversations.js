import { useEffect, useState } from 'react';
import { listConversations, renameConversation } from './api';
import { groupConversations } from './groups';
import { getPins, savePins } from './sidebar';

// The conversation list, the pins (this browser only), and the filtered and grouped views of them.
// activeId keeps the open conversation visible even while it is still empty.
export function useConversations({ activeId, search, setError }) {
    const [conversations, setConversations] = useState([]);
    const [pins, setPins] = useState(getPins);

    // setError comes from useState, so it never changes: this still runs once, like before
    useEffect(() => {
        let cancelled = false;
        listConversations()
            .then((list) => {
                if (!cancelled) setConversations(list);
            })
            .catch((err) => {
                if (!cancelled) setError(err.message);
            });
        return () => {
            cancelled = true;
        };
    }, [setError]);

    async function refreshList() {
        setConversations(await listConversations());
    }

    // Used by the sidebar's rename box and by History
    async function renameTitle(id, title) {
        try {
            await renameConversation(id, title);
            await refreshList();
        } catch (err) {
            setError(err.message);
        }
    }

    // Pins live in this browser only (the server has no pin field)
    function updatePins(next) {
        savePins(next);
        setPins(next);
    }

    function togglePin(id) {
        updatePins(pins.includes(id) ? pins.filter((p) => p !== id) : [id, ...pins]);
    }

    // Empty conversations stay hidden, except the open one
    const visibleConversations = conversations.filter((c) => c.messageCount !== 0 || c.id === activeId);
    const filteredConversations = search.trim()
        ? visibleConversations.filter((c) => c.title.toLowerCase().includes(search.trim().toLowerCase()))
        : visibleConversations;

    // Pinned conversations go first in their own group; the rest keep their date groups
    const pinnedConversations = filteredConversations.filter((c) => pins.includes(c.id));
    const groupedConversations = [
        ...(pinnedConversations.length ? [{ label: 'Pinned', items: pinnedConversations }] : []),
        ...groupConversations(filteredConversations.filter((c) => !pins.includes(c.id))),
    ];

    return {
        conversations,
        visibleConversations,
        filteredConversations,
        groupedConversations,
        pins,
        refreshList,
        renameTitle,
        updatePins,
        togglePin,
    };
}
