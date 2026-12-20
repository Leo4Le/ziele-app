import { useEffect, useRef, useState } from 'react'
import { SYNCED } from '../lib/offline'
import { UNDO_EVENT, type UndoOffer as Offer } from '../lib/undo'

export default function UndoToast() {
  const [offer, setOffer] = useState<Offer | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const show = (e: Event) => {
      setOffer((e as CustomEvent<Offer>).detail)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setOffer(null), 6000)
    }
    window.addEventListener(UNDO_EVENT, show)
    return () => {
      window.removeEventListener(UNDO_EVENT, show)
      window.clearTimeout(timer.current)
    }
  }, [])

  if (!offer) return null
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-20 z-20 mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg bg-gray-900 px-4 py-3 text-sm text-white shadow-lg md:bottom-6 dark:bg-gray-100 dark:text-gray-900"
    >
      <span className="truncate">{offer.label}</span>
      <button
        onClick={async () => {
          setOffer(null)
          await offer.undo()
          window.dispatchEvent(new Event(SYNCED)) // pages reload and show the restored row
        }}
        className="font-semibold text-blue-300 dark:text-blue-700"
      >
        Rückgängig
      </button>
    </div>
  )
}
