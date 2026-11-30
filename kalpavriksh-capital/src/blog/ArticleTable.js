import React, { useEffect, useId, useRef, useState } from 'react';

const EDGE_TOLERANCE = 1; // sub-pixel rounding

/** Whether the table is wider than its box, and whether there is still more to the right. */
function useHorizontalOverflow(ref) {
  const [state, setState] = useState({ scrollable: false, atEnd: false });

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const measure = () => {
      const scrollable = element.scrollWidth - element.clientWidth > EDGE_TOLERANCE;
      const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - EDGE_TOLERANCE;
      setState((current) =>
        current.scrollable === scrollable && current.atEnd === atEnd ? current : { scrollable, atEnd }
      );
    };
    measure();
    element.addEventListener('scroll', measure, { passive: true });
    const observer = window.ResizeObserver ? new window.ResizeObserver(measure) : null;
    if (observer) {
      observer.observe(element);
      if (element.firstElementChild) observer.observe(element.firstElementChild);
    }
    return () => {
      element.removeEventListener('scroll', measure);
      if (observer) observer.disconnect();
    };
  }, [ref]);

  return state;
}

/**
 * An article table inside its own sideways-scrolling box, so wide tables never break the page. The caption sits
 * outside the box so it stays put while the table scrolls.
 */
export default function ArticleTable({ node, children, ...props }) {
  const scrollerRef = useRef(null);
  const captionId = useId();
  const { scrollable, atEnd } = useHorizontalOverflow(scrollerRef);
  const parts = React.Children.toArray(children);
  const caption = parts.find((child) => child.type === 'caption');
  const body = parts.filter((child) => child !== caption);

  return (
    <figure className={`kj-table${scrollable && !atEnd ? ' kj-table--more' : ''}`}>
      {scrollable ? <p className="kj-table__hint" aria-hidden="true">Scroll sideways to see more →</p> : null}
      <div className="kj-table__box">
        <div
          ref={scrollerRef}
          className="kj-table__scroll"
          {...(scrollable ? { tabIndex: 0, role: 'region', 'aria-label': 'Scrollable table' } : {})}
        >
          <table {...props} aria-labelledby={caption ? captionId : undefined}>{body}</table>
        </div>
      </div>
      {caption ? <figcaption id={captionId}>{caption.props.children}</figcaption> : null}
    </figure>
  );
}
