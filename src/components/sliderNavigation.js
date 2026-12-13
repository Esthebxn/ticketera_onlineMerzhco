export function nextSlide(current, step, count) {
  return {
    active: (current + step + count) % count,
    previous: current,
    direction: Math.sign(step),
  };
}

// Keep the outgoing image during a transition, and preload only the two neighbors.
export function slideIndexes(active, previous, count) {
  const indexes = new Set([active, (active + 1) % count, (active + count - 1) % count]);
  if (previous !== null && previous < count) indexes.add(previous);
  return [...indexes];
}
