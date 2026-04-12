export default function WordChips({ words, onSelect, onRetake }) {
  return (
    <div className="word-chips-panel">
      <div className="word-chips-header">
        <h2 className="word-chips-title">בחר מילה לחיפוש</h2>
        <p className="word-chips-sub">זוהו {words.length} מילים</p>
      </div>

      <div className="word-chips-grid">
        {words.map((word, i) => (
          <button
            key={i}
            className="word-chip"
            onClick={() => onSelect(word)}
          >
            {word}
          </button>
        ))}
      </div>

      <button className="btn-outline" onClick={onRetake}>
        ↩ צלם שוב
      </button>
    </div>
  )
}
