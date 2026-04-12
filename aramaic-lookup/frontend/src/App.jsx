import { useState, useRef, useCallback } from 'react'
import CameraView from './components/CameraView'
import WordChips from './components/WordChips'
import ResultSheet from './components/ResultSheet'
import ManualSearch from './components/ManualSearch'
import './App.css'

// In production (Vercel) the API is on the same origin → relative path.
// In local dev, Vite proxies /api → localhost:3001.
const API_BASE = ''

async function lookupWord(word, wordId) {
  const params = new URLSearchParams()
  if (word) params.set('word', word)
  if (wordId) params.set('wordId', wordId)
  const res = await fetch(`${API_BASE}/api/lookup?${params}`)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'שגיאה בחיפוש')
  return data
}

export default function App() {
  const [mode, setMode] = useState('camera') // camera | processing | words | result | manual
  const [capturedImage, setCapturedImage] = useState(null)
  const [ocrWords, setOcrWords] = useState([])
  const [ocrProgress, setOcrProgress] = useState(0)
  const [selectedWord, setSelectedWord] = useState('')
  const [definition, setDefinition] = useState(null) // { found, aramaic, translation, adjacent }
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const workerRef = useRef(null)

  const runOcr = useCallback(async (imageDataUrl) => {
    setMode('processing')
    setOcrProgress(0)
    setError(null)
    try {
      const { createWorker } = await import('tesseract.js')
      const worker = await createWorker('heb', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setOcrProgress(Math.round(m.progress * 100))
          }
        },
      })
      workerRef.current = worker
      const { data } = await worker.recognize(imageDataUrl)
      await worker.terminate()
      workerRef.current = null

      // Extract Hebrew/Aramaic tokens, filter noise, deduplicate
      const raw = data.text || ''
      const words = [...new Set(
        raw
          .split(/[\s,،.;:!?()\[\]{}"'״׳\n\r\-–—/\\|0-9]+/)
          .map(w => w.replace(/[^\u05B0-\u05EA]+/g, '').trim())
          .filter(w =>
            w.length >= 2 &&   // לא קצר מדי
            w.length <= 12 &&  // לא ארוך מדי — רעש OCR
            /[\u05D0-\u05EA]/.test(w)  // חייב לכלול אות עברית
          )
      )]

      setOcrWords(words)
      if (words.length > 0) {
        setMode('words')
      } else {
        setError('לא זוהו מילים — נסה צילום ברור יותר')
        setMode('camera')
      }
    } catch (err) {
      console.error(err)
      setError('שגיאה בזיהוי טקסט: ' + err.message)
      setMode('camera')
    }
  }, [])

  const handleCapture = useCallback((imageDataUrl) => {
    setCapturedImage(imageDataUrl)
    runOcr(imageDataUrl)
  }, [runOcr])

  const handleWordSelect = useCallback(async (word, wordId) => {
    setSelectedWord(word)
    setIsLoading(true)
    setError(null)
    setDefinition(null)
    setMode('result')
    try {
      const result = await lookupWord(word, wordId)
      setDefinition(result)
      if (!result.found) setError('המילה לא נמצאה במילון')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const reset = useCallback(() => {
    setCapturedImage(null)
    setOcrWords([])
    setDefinition(null)
    setSelectedWord('')
    setError(null)
    setMode('camera')
  }, [])

  const goBack = useCallback(() => {
    if (ocrWords.length > 0) setMode('words')
    else reset()
  }, [ocrWords, reset])

  return (
    <div className="app">
      <header className="app-header">
        <button className="btn-icon" onClick={mode !== 'camera' ? goBack : undefined} aria-label="חזרה">
          {mode !== 'camera' ? '←' : 'א'}
        </button>
        <h1 className="app-title">מילון ארמי</h1>
        <button
          className="btn-icon"
          onClick={() => setMode(m => m === 'manual' ? 'camera' : 'manual')}
          aria-label="חיפוש ידני"
        >
          ✎
        </button>
      </header>

      <main className="app-main">
        {/* Camera + processing + word selection */}
        {(mode === 'camera' || mode === 'processing' || mode === 'words') && (
          <>
            <CameraView
              onCapture={handleCapture}
              active={mode === 'camera'}
              capturedImage={mode !== 'camera' ? capturedImage : null}
            />

            {mode === 'processing' && (
              <div className="overlay-processing">
                <div className="spinner" />
                <p className="processing-text">מזהה טקסט... {ocrProgress}%</p>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${ocrProgress}%` }} />
                </div>
              </div>
            )}

            {mode === 'words' && (
              <WordChips words={ocrWords} onSelect={handleWordSelect} onRetake={reset} />
            )}
          </>
        )}

        {/* Definition result */}
        {mode === 'result' && (
          <ResultSheet
            word={selectedWord}
            definition={definition}
            isLoading={isLoading}
            error={error}
            onWordSelect={handleWordSelect}
            onBack={goBack}
          />
        )}

        {/* Manual search overlay */}
        {mode === 'manual' && (
          <ManualSearch
            onSearch={(w) => { handleWordSelect(w); setMode('result') }}
            onClose={() => setMode('camera')}
          />
        )}

        {/* Error toast (outside of result view) */}
        {error && mode !== 'result' && mode !== 'manual' && (
          <div className="toast error" role="alert">{error}</div>
        )}
      </main>
    </div>
  )
}
