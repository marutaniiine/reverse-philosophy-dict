import { useState, useEffect, useCallback } from 'react'
import type { Concept } from './data/concepts'
import { concepts } from './data/concepts'
import './App.css'

type Screen = 'home' | 'quiz' | 'result' | 'glossary' | 'detail'

interface QuizState {
  question: Concept
  hintLevel: 0 | 1 | 2
  answered: boolean
  correct: boolean
  userAnswer: string
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function getChoices(correct: Concept, all: Concept[]): Concept[] {
  const others = shuffleArray(all.filter(c => c.id !== correct.id)).slice(0, 3)
  return shuffleArray([correct, ...others])
}

const QUIZ_COUNT = 10

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [quizList, setQuizList] = useState<{ question: Concept; choices: Concept[] }[]>([])
  const [current, setCurrent] = useState(0)
  const [quizState, setQuizState] = useState<QuizState | null>(null)
  const [score, setScore] = useState(0)
  const [hintUsed, setHintUsed] = useState(0)
  const [results, setResults] = useState<{ concept: Concept; correct: boolean; hintUsed: number }[]>([])
  const [selectedDetail, setSelectedDetail] = useState<Concept | null>(null)
  const [prevScreen, setPrevScreen] = useState<Screen>('home')
  const [glossarySearch, setGlossarySearch] = useState('')
  const [filterCat, setFilterCat] = useState('')
  const [difficulty, setDifficulty] = useState<1 | 2 | 3 | 0>(0)
  const [animIn, setAnimIn] = useState(false)

  const categories = [...new Set(concepts.map(c => c.category))]

  const startQuiz = useCallback(() => {
    const pool = difficulty === 0 ? concepts : concepts.filter(c => c.difficulty <= difficulty)
    const usable = pool.length >= QUIZ_COUNT ? pool : concepts
    const selected = shuffleArray(usable).slice(0, QUIZ_COUNT)
    const list = selected.map(q => ({ question: q, choices: getChoices(q, usable) }))
    setQuizList(list)
    setCurrent(0)
    setScore(0)
    setHintUsed(0)
    setResults([])
    const first = list[0]
    setQuizState({
      question: first.question,
      hintLevel: 0,
      answered: false,
      correct: false,
      userAnswer: ''
    })
    setScreen('quiz')
    setAnimIn(true)
  }, [difficulty])

  const handleAnswer = useCallback((choice: Concept) => {
    if (!quizState || quizState.answered) return
    const correct = choice.id === quizState.question.id
    setQuizState(prev => prev ? { ...prev, answered: true, correct, userAnswer: choice.id } : null)
    if (correct) setScore(s => s + 1)
    setResults(prev => [...prev, { concept: quizState.question, correct, hintUsed: quizState.hintLevel }])
  }, [quizState])

  const showHint = useCallback(() => {
    if (!quizState || quizState.hintLevel >= 2 || quizState.answered) return
    setHintUsed(h => h + 1)
    setQuizState(prev => prev ? { ...prev, hintLevel: (prev.hintLevel + 1) as 0 | 1 | 2 } : null)
  }, [quizState])

  const nextQuestion = useCallback(() => {
    const next = current + 1
    if (next >= QUIZ_COUNT) {
      setScreen('result')
      return
    }
    setCurrent(next)
    const q = quizList[next]
    setQuizState({
      question: q.question,
      hintLevel: 0,
      answered: false,
      correct: false,
      userAnswer: ''
    })
    setAnimIn(false)
    requestAnimationFrame(() => setAnimIn(true))
  }, [current, quizList])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (screen === 'quiz' && quizState?.answered && e.key === 'Enter') {
        nextQuestion()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [screen, quizState, nextQuestion])

  const filteredGlossary = concepts.filter(c => {
    const matchSearch = glossarySearch === '' ||
      c.term.includes(glossarySearch) ||
      c.termEn.toLowerCase().includes(glossarySearch.toLowerCase()) ||
      c.explanation.includes(glossarySearch)
    const matchCat = filterCat === '' || c.category === filterCat
    return matchSearch && matchCat
  })

  const diffLabel = (d: 1 | 2 | 3) => ['★', '★★', '★★★'][d - 1]

  const openDetail = (concept: Concept, from: Screen) => {
    setSelectedDetail(concept)
    setPrevScreen(from)
    setScreen('detail')
  }

  if (screen === 'detail' && selectedDetail) {
    const related = concepts.filter(c => selectedDetail.related.includes(c.id))
    return (
      <div className="app">
        <div className="detail-view">
          <button className="back-btn" onClick={() => { setScreen(prevScreen); setSelectedDetail(null) }}>← 戻る</button>
          <div className="detail-header">
            <div className="detail-category-badge">{selectedDetail.category}</div>
            <h1 className="detail-term">{selectedDetail.term}</h1>
            <p className="detail-term-en">{selectedDetail.termEn}</p>
            <div className="detail-meta">
              <span className="meta-item">✦ {selectedDetail.proposedBy}</span>
              <span className="meta-item">◷ {selectedDetail.era}</span>
              <span className="meta-item">{diffLabel(selectedDetail.difficulty)} 難易度{selectedDetail.difficulty}</span>
            </div>
          </div>
          <div className="detail-body">
            <h2>解説</h2>
            <p className="detail-explanation">{selectedDetail.explanation}</p>
            <h2>3つのヒント</h2>
            <div className="hints-list">
              {selectedDetail.hints.map((hint, i) => (
                <div key={i} className={`hint-item hint-lv-${i + 1}`}>
                  <span className="hint-label">ヒント{i + 1}</span>
                  <p>{hint}</p>
                </div>
              ))}
            </div>
            {related.length > 0 && (
              <>
                <h2>関連概念</h2>
                <div className="related-list">
                  {related.map(r => (
                    <button key={r.id} className="related-chip" onClick={() => openDetail(r, 'detail')}>
                      {r.term}<span className="related-en"> {r.termEn}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (screen === 'glossary') {
    return (
      <div className="app">
        <div className="glossary-view">
          <div className="glossary-header">
            <button className="back-btn" onClick={() => setScreen('home')}>← ホームへ</button>
            <h1>哲学概念図鑑</h1>
            <p className="glossary-sub">{concepts.length}の概念を収録</p>
          </div>
          <div className="glossary-controls">
            <input
              className="search-input"
              placeholder="概念名・英語名・解説で検索..."
              value={glossarySearch}
              onChange={e => setGlossarySearch(e.target.value)}
            />
            <div className="cat-filters">
              <button className={`cat-btn ${filterCat === '' ? 'active' : ''}`} onClick={() => setFilterCat('')}>すべて</button>
              {categories.map(c => (
                <button key={c} className={`cat-btn ${filterCat === c ? 'active' : ''}`} onClick={() => setFilterCat(c)}>{c}</button>
              ))}
            </div>
          </div>
          <div className="glossary-grid">
            {filteredGlossary.map(c => (
              <div key={c.id} className="glossary-card" onClick={() => openDetail(c, 'glossary')}>
                <div className="gc-category">{c.category}</div>
                <h3 className="gc-term">{c.term}</h3>
                <p className="gc-en">{c.termEn}</p>
                <div className="gc-footer">
                  <span className="gc-diff">{diffLabel(c.difficulty)}</span>
                  <span className="gc-era">{c.era}</span>
                </div>
              </div>
            ))}
          </div>
          {filteredGlossary.length === 0 && (
            <div className="no-results">「{glossarySearch}」に一致する概念が見つかりませんでした</div>
          )}
        </div>
      </div>
    )
  }

  if (screen === 'result') {
    const pct = Math.round((score / QUIZ_COUNT) * 100)
    const rank = pct >= 90 ? { label: 'ソフィスト', color: '#f0c040', msg: '詭弁なし！真の哲学者の境地' } :
      pct >= 70 ? { label: 'ダイアレクティコス', color: '#7c9ef8', msg: '弁証法的思考の使い手' } :
      pct >= 50 ? { label: 'フィロソフォス', color: '#7ecf8a', msg: '知を愛する者。もう少しで到達できる' } :
      { label: 'アポリア', color: '#f07890', msg: '行き詰まりから哲学は始まる。諦めるな' }

    return (
      <div className="app">
        <div className="result-view">
          <div className="result-rank" style={{ color: rank.color }}>
            <div className="rank-label">称号獲得</div>
            <div className="rank-title">{rank.label}</div>
          </div>
          <div className="score-display">
            <span className="score-num">{score}</span>
            <span className="score-div"> / {QUIZ_COUNT}</span>
          </div>
          <p className="rank-msg">{rank.msg}</p>
          <div className="score-bar-wrap">
            <div className="score-bar" style={{ width: `${pct}%`, background: rank.color }} />
          </div>
          <div className="hint-penalty">ヒント使用回数: {hintUsed}回</div>

          <div className="result-list">
            {results.map((r, i) => (
              <div key={i} className={`result-item ${r.correct ? 'correct' : 'wrong'}`}>
                <span className="ri-icon">{r.correct ? '✓' : '✗'}</span>
                <span className="ri-term">{r.concept.term}</span>
                <span className="ri-en">{r.concept.termEn}</span>
                {r.hintUsed > 0 && <span className="ri-hint">ヒント{r.hintUsed}</span>}
                <button className="ri-detail" onClick={() => openDetail(r.concept, 'result')}>詳細</button>
              </div>
            ))}
          </div>

          <div className="result-actions">
            <button className="btn-primary" onClick={startQuiz}>もう一度</button>
            <button className="btn-secondary" onClick={() => setScreen('home')}>ホームへ</button>
          </div>
        </div>
      </div>
    )
  }

  if (screen === 'quiz' && quizState) {
    const q = quizList[current]
    const progress = ((current + 1) / QUIZ_COUNT) * 100

    return (
      <div className="app">
        <div className="quiz-view">
          <div className="quiz-header">
            <div className="progress-wrap">
              <div className="progress-bar" style={{ width: `${progress}%` }} />
            </div>
            <div className="quiz-meta">
              <span className="qnum">Q{current + 1} / {QUIZ_COUNT}</span>
              <span className="qscore">正解: {score}</span>
              <button
                className={`hint-btn ${quizState.hintLevel >= 2 || quizState.answered ? 'disabled' : ''}`}
                onClick={showHint}
                disabled={quizState.hintLevel >= 2 || quizState.answered}
              >
                ヒント {quizState.hintLevel}/2
              </button>
            </div>
          </div>

          <div className={`quiz-body ${animIn ? 'anim-in' : ''}`}>
            <div className="hint-area">
              <div className="hint-block active">
                <span className="hb-label">ヒント1（説明）</span>
                <p>{quizState.question.hints[0]}</p>
              </div>
              {quizState.hintLevel >= 1 && (
                <div className="hint-block hint-lv-2 anim-slide">
                  <span className="hb-label">ヒント2（具体例）</span>
                  <p>{quizState.question.hints[1]}</p>
                </div>
              )}
              {quizState.hintLevel >= 2 && (
                <div className="hint-block hint-lv-3 anim-slide">
                  <span className="hb-label">ヒント3（誤用例・注意点）</span>
                  <p>{quizState.question.hints[2]}</p>
                </div>
              )}
            </div>

            <div className="choices">
              {q.choices.map(c => {
                let cls = 'choice-btn'
                if (quizState.answered) {
                  if (c.id === quizState.question.id) cls += ' correct'
                  else if (c.id === quizState.userAnswer) cls += ' wrong'
                  else cls += ' dimmed'
                }
                return (
                  <button key={c.id} className={cls} onClick={() => handleAnswer(c)} disabled={quizState.answered}>
                    <span className="choice-term">{c.term}</span>
                    <span className="choice-en">{c.termEn}</span>
                  </button>
                )
              })}
            </div>

            {quizState.answered && (
              <div className={`feedback anim-slide ${quizState.correct ? 'fb-correct' : 'fb-wrong'}`}>
                <div className="fb-title">{quizState.correct ? '正解！' : '不正解…'}</div>
                <div className="fb-term">正解: <strong>{quizState.question.term}</strong> ({quizState.question.termEn})</div>
                <p className="fb-exp">{quizState.question.explanation}</p>
                <div className="fb-actions">
                  <button className="btn-detail" onClick={() => openDetail(quizState.question, 'quiz')}>詳細を見る</button>
                  <button className="btn-next" onClick={nextQuestion}>
                    {current + 1 >= QUIZ_COUNT ? '結果を見る' : '次の問題 →'} <span className="enter-hint">Enter</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Home
  return (
    <div className="app">
      <div className="home-view">
        <div className="home-hero">
          <div className="hero-icon">φ</div>
          <h1 className="hero-title">逆引き哲学辞書</h1>
          <p className="hero-sub">説明を読んで哲学概念の名前を当てよう</p>
        </div>

        <div className="home-card">
          <h2>難易度を選ぶ</h2>
          <div className="diff-select">
            {([0, 1, 2, 3] as const).map(d => (
              <button
                key={d}
                className={`diff-btn ${difficulty === d ? 'active' : ''}`}
                onClick={() => setDifficulty(d)}
              >
                {d === 0 ? 'すべて' : d === 1 ? '★ 入門' : d === 2 ? '★★ 標準' : '★★★ 上級'}
              </button>
            ))}
          </div>
          <div className="pool-info">
            対象: {difficulty === 0 ? concepts.length : concepts.filter(c => c.difficulty <= difficulty).length}概念
          </div>
        </div>

        <div className="home-actions">
          <button className="btn-start" onClick={startQuiz}>クイズを始める</button>
          <button className="btn-glossary" onClick={() => setScreen('glossary')}>概念図鑑を見る</button>
        </div>

        <div className="home-stats">
          <div className="stat-item">
            <div className="stat-num">{concepts.length}</div>
            <div className="stat-label">収録概念</div>
          </div>
          <div className="stat-item">
            <div className="stat-num">{QUIZ_COUNT}</div>
            <div className="stat-label">出題数</div>
          </div>
          <div className="stat-item">
            <div className="stat-num">3</div>
            <div className="stat-label">ヒントレベル</div>
          </div>
        </div>
      </div>
    </div>
  )
}
