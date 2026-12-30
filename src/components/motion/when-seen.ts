/**
 * Reports once when an element scrolls into view, after telling that it is still waiting below the screen.
 * An element the visitor can already see, or has passed, is left alone: nothing visible may disappear just to be animated.
 */
export function whenSeen(element: Element, { waiting, seen }: { waiting?: () => void; seen: () => void }): () => void {
  let first = true;
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1);
      if (!entry) return;
      const { top } = entry.boundingClientRect;
      if (first) {
        first = false;
        if (top < innerHeight) observer.disconnect();
        else waiting?.();
      } else if (entry.isIntersecting || top < 0) {
        observer.disconnect();
        seen();
      }
    },
    { threshold: 0.1 },
  );
  observer.observe(element);
  return () => observer.disconnect();
}
