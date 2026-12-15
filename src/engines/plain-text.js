// For engines that only take text: text files are pasted in, images and PDF are only named
function textFile(file) {
    return `--- file: ${file.name} ---\n${file.data.toString('utf8')}\n--- end of file ---`;
}

function describeFile(file) {
    if (file.kind === 'text') return textFile(file);
    return `[attached ${file.kind === 'pdf' ? 'PDF' : 'image'}: ${file.name}]`;
}

// messages: [{ role, content, files? }] → [{ role, content: string }]
function toPlainText(messages) {
    return messages.map(({ role, content, files = [] }) => ({
        role,
        content: [...files.map(describeFile), content].filter(Boolean).join('\n\n'),
    }));
}

module.exports = { textFile, toPlainText };
