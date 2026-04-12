export default function ResultSheet({
  word,
  definition,
  isLoading,
  error,
  onWordSelect,
  onBack,
}) {
  return (
    <div className="result-sheet">
      {/* Header */}
      <div className="result-header">
        <button className="btn-back" onClick={onBack} aria-label="חזרה">←</button>
        <h2 className="result-search-word">{word}</h2>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="result-loading">
          <div className="spinner spinner-gold" />
          <p>מחפש במילון...</p>
        </div>
      )}

      {/* Error */}
      {!isLoading && error && (
        <div className="result-error">
          <span className="result-error-icon">⚠</span>
          <p>{error}</p>
        </div>
      )}

      {/* Definition found */}
      {!isLoading && !error && definition?.found && (
        <div className="definition-card">
          {/* Aramaic headword */}
          <div className="def-headword">{definition.aramaic}</div>

          {/* Translation */}
          <section className="def-section def-translation">
            <div className="def-section-title">תרגום</div>
            <p className="def-translation-text">{definition.translation}</p>
          </section>

          {/* Navigation — adjacent words */}
          {definition.adjacent?.length > 0 && (
            <section className="def-section">
              <div className="def-section-title">ערכים סמוכים</div>
              <div className="adjacent-grid">
                {definition.adjacent.map((item, i) => (
                  <button
                    key={item.wordId || i}
                    className="adjacent-chip"
                    onClick={() => onWordSelect(item.word, item.wordId)}
                  >
                    {item.word}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Not found */}
      {!isLoading && !error && definition && !definition.found && (
        <div className="result-empty">
          <div className="result-empty-icon">🔍</div>
          <p>המילה <strong>{word}</strong> לא נמצאה במילון</p>
          <p className="result-empty-sub">נסה לחפש צורה בסיסית של המילה</p>
        </div>
      )}
    </div>
  )
}
