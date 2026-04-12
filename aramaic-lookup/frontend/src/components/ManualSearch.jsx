import { useState, useRef, useEffect } from 'react'

export default function ManualSearch({ onSearch, onClose }) {
  const [query, setQuery] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    const word = query.trim()
    if (word) {
      onSearch(word)
      onClose()
    }
  }

  return (
    <div className="manual-search-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="manual-search-card">
        <div className="manual-search-header">
          <h2 className="manual-search-title">חיפוש ידני</h2>
          <button className="btn-icon" onClick={onClose} aria-label="סגור">✕</button>
        </div>
        <p className="manual-search-sub">הקלד מילה בארמית או עברית</p>
        <form onSubmit={handleSubmit} className="manual-search-form">
          <input
            ref={inputRef}
            className="manual-search-input"
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="כתוב כאן..."
            dir="rtl"
            autoComplete="off"
            autoCorrect="off"
          />
          <button
            type="submit"
            className="btn-primary"
            disabled={!query.trim()}
          >
            חפש
          </button>
        </form>
      </div>
    </div>
  )
}
