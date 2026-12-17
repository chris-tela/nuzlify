import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

interface FaqItem {
  question: string;
  answer: string;
  /**
   * Optional rich rendering for answers that need structure (lists, platform
   * split, etc.). When set it replaces `answer` in the UI; `answer` is still
   * the plain-text version used for the FAQPage JSON-LD, so keep them in sync.
   */
  answerNode?: ReactNode;
}

interface FaqAccordionProps {
  items: FaqItem[];
}

function FaqRow({
  item,
  isOpen,
  onToggle,
}: {
  item: FaqItem;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);

  // Measure the real content height so long answers aren't clipped by a fixed
  // max-height, while still animating open/closed.
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => setContentHeight(el.scrollHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      style={{
        backgroundColor: 'var(--color-bg-card)',
        border: '2px solid var(--color-border)',
        borderTop: isOpen ? '3px solid #9333EA' : '2px solid var(--color-border)',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        transition: 'box-shadow 300ms ease, border-color 300ms ease',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = '0 0 20px rgba(147, 51, 234, 0.3)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = 'none';
      }}
    >
      {/* Only the header toggles, so answer text stays selectable/tappable. */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '20px 24px',
          gap: '16px',
          cursor: 'pointer',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: '0.85rem',
            color: 'var(--color-text-primary)',
            lineHeight: 1.6,
          }}
        >
          {item.question}
        </span>
        <span
          style={{
            fontSize: '0.85rem',
            color: 'var(--color-text-secondary)',
            transition: 'transform 300ms ease',
            transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
            flexShrink: 0,
          }}
        >
          &#9656;
        </span>
      </div>
      <div
        style={{
          maxHeight: isOpen ? `${contentHeight}px` : '0',
          opacity: isOpen ? 1 : 0,
          overflow: 'hidden',
          transition: 'max-height 300ms ease, opacity 300ms ease',
        }}
      >
        <div
          ref={contentRef}
          style={{
            padding: '0 24px 20px',
            color: 'var(--color-text-secondary)',
            fontSize: '0.95rem',
            lineHeight: 1.7,
          }}
        >
          {item.answerNode ?? item.answer}
        </div>
      </div>
    </div>
  );
}

export function FaqAccordion({ items }: FaqAccordionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {items.map((item, index) => (
        <FaqRow
          key={index}
          item={item}
          isOpen={openIndex === index}
          onToggle={() => setOpenIndex(openIndex === index ? null : index)}
        />
      ))}
    </div>
  );
}
