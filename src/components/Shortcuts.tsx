import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

const PAGES = ['/heute', '/woche', '/monat', '/statistik', '/rueckblick']
const HELP: [string, string][] = [
  ['1 – 5', 'Heute, Woche, Monat, Statistik, Rückblick'],
  ['n', 'Neue Aufgabe (Eingabefeld der Seite)'],
  ['/', 'Suche'],
  ['?', 'Diese Übersicht'],
]

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

/** Global keyboard shortcuts for the PC; ignored while typing or with modifier keys. */
export default function Shortcuts() {
  const navigate = useNavigate()
  const [help, setHelp] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector('dialog[open]')) return
      const page = PAGES[Number(e.key) - 1]
      if (page) navigate(page)
      else if (e.key === '/') navigate('/suche')
      else if (e.key === 'n') document.querySelector<HTMLElement>('[data-shortcut=new]')?.focus()
      else if (e.key === '?') setHelp(true)
      else return
      e.preventDefault() // e.g. keep "/" and "n" out of the field that just got focus
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  useEffect(() => {
    if (help) dialog.current?.showModal()
  }, [help])

  if (!help) return null
  return (
    <dialog
      ref={dialog}
      onClose={() => setHelp(false)}
      aria-labelledby="shortcuts-title"
      className="m-auto rounded-xl bg-white p-5 text-gray-900 backdrop:bg-black/40 dark:bg-gray-900 dark:text-gray-100"
    >
      <h2 id="shortcuts-title" className="mb-3 text-lg font-semibold">
        Tastenkürzel
      </h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {HELP.map(([key, what]) => (
          <div key={key} className="contents">
            <dt>
              <kbd className="rounded border border-gray-300 px-1.5 font-mono dark:border-gray-600">{key}</kbd>
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <form method="dialog" className="mt-4 text-right">
        <button className="rounded-md bg-blue-600 px-4 py-1.5 text-white">OK</button>
      </form>
    </dialog>
  )
}
