// Release notes are plain strings; any https:// URL in one becomes a link.
const URL_PATTERN = /(https:\/\/[^\s]+)/;

export function ChangeText({ text }: { text: string }) {
  return (
    <>
      {text.split(URL_PATTERN).map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-pokemon-primary)', wordBreak: 'break-all' }}>
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
