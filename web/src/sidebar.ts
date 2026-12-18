// Helpers for the sidebar: pinned conversations (kept on this device only) and Markdown export
const PINS_KEY = 'axi-pins';

export function getPins(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(PINS_KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function savePins(ids: string[]): void {
  try {
    if (ids.length) localStorage.setItem(PINS_KEY, JSON.stringify(ids));
    else localStorage.removeItem(PINS_KEY);
  } catch {
    // Storage can be blocked (e.g. private mode); the pins still apply for this visit
  }
}

// The only fields conversationToMarkdown needs; the rest of each conversation is kept as it is
interface Attachment {
  name?: string;
}

interface Message {
  role: string;
  content?: string;
  attachments?: Attachment[];
}

interface ConversationForExport {
  title?: string;
  messages?: Message[];
}

export function conversationToMarkdown(conversation: ConversationForExport): string {
  const lines = [`# ${conversation.title || 'Conversation'}`, ''];
  for (const message of conversation.messages ?? []) {
    lines.push(message.role === 'user' ? '## You' : '## AxI', '');
    for (const file of message.attachments ?? []) lines.push(`- Attachment: ${file.name ?? 'file'}`);
    if (message.attachments?.length) lines.push('');
    lines.push(message.content ?? '', '');
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

// Saves text as a .md download, made in the browser (no request to the server)
export function downloadMarkdown(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Freed on the next tick, after the browser has started the download
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// Windows does not allow \ / : * ? " < > | in file names, or a name that ends in a dot
export function exportFileName(title: string | undefined): string {
  const safe = (title ?? '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .replace(/[. ]+$/, '');
  return `${safe || 'conversation'}.md`;
}
