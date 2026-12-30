export interface ListState {
  open: boolean;
  /** Index of the highlighted option. */
  active: number;
}

/** What a key does to the dropdown, or null when the key is not the dropdown's business. */
export function pressKey(key: string, { open, active }: ListState, count: number): (ListState & { choose: boolean }) | null {
  if (!open) return ["ArrowDown", "ArrowUp", "Enter", " "].includes(key) ? { open: true, active, choose: false } : null;
  const move = (to: number) => ({ open: true, active: Math.min(Math.max(to, 0), count - 1), choose: false });
  switch (key) {
    case "ArrowDown": return move(active + 1);
    case "ArrowUp": return move(active - 1);
    case "Home": return move(0);
    case "End": return move(count - 1);
    case "Enter":
    case " ":
    case "Tab": return { open: false, active, choose: true };
    case "Escape": return { open: false, active, choose: false };
    default: return null;
  }
}

/** The next option after `from` that starts with the typed text, wrapping around; -1 when none does. */
export function findByText(labels: string[], typed: string, from: number): number {
  const wanted = typed.toLowerCase();
  for (let i = 1; i <= labels.length; i++) {
    const index = (from + i) % labels.length;
    if (labels[index]!.toLowerCase().startsWith(wanted)) return index;
  }
  return -1;
}
