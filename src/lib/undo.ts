// Undo offers travel as a window event so any code (lib or page) can offer one; UndoToast shows it.
export type UndoOffer = { label: string; undo: () => PromiseLike<unknown> }
export const UNDO_EVENT = 'undo-offer'

/** Shows "<label> – Rückgängig" for a few seconds; the newest offer replaces the previous one. */
export function offerUndo(label: string, undo: UndoOffer['undo']) {
  window.dispatchEvent(new CustomEvent<UndoOffer>(UNDO_EVENT, { detail: { label, undo } }))
}
