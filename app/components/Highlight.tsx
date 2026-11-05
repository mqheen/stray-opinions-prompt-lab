// Renders a prompt with {{placeholders}} marked.
export function Highlight({ text }: { text: string }) {
    return (
        <>
            {text.split(/(\{\{[^}]*\}\})/g).map((part, i) =>
                part.startsWith('{{') ? <span key={i} className="ph">{part}</span> : part
            )}
        </>
    );
}
