import { useCallback, useEffect, useMemo, useState } from "react"

import { deleteNote, deleteQuiz, fetchWeakTopics, listNotes, listQuizzes, listResults } from "@/lib/api"

export const RESULTS_LIMIT = 6

/** Copy for the error codes the dashboard can hit (SPEC §1). Branch on code, never message. */
const ERROR_COPY = {
  UNAUTHORIZED: "Your session ran out. Log in again to keep going.",
  FORBIDDEN: "That belongs to another account.",
  NOT_FOUND: "That's already gone. Refresh to catch up.",
  NETWORK_ERROR: "Can't reach the server. Check your connection and try again.",
  VALIDATION_ERROR: "Something in that form needs another look.",
  EMPTY_NOTE: "That note doesn't have any readable text in it.",
  WORD_LIMIT_EXCEEDED: "Notes can be up to 5,000 words. Trim it down and try again.",
  UNSUPPORTED_FILE_TYPE: "Upload a PDF, DOCX or TXT file, or paste the text instead.",
  FILE_TOO_LARGE: "That file is over 10 MB. Try a smaller export.",
  OCR_NOT_IMPLEMENTED: "Photos of notes aren't supported yet. Paste the text instead.",
  AI_GENERATION_FAILED: "The question writer tripped up. Give it another go.",
}

export const errorCopy = (err) => ERROR_COPY[err?.code] ?? "Something went wrong on our side. Try again in a moment."

/**
 * Loads everything the dashboard shows in parallel: notes (§4.3), quizzes
 * (§4.4), recent results and weak topics (§4.5). Mutations update local state
 * so the UI responds without a full reload.
 */
export function useDashboardData(token) {
  const [state, setState] = useState({ status: "loading", error: null })
  const [notes, setNotes] = useState([])
  const [quizzes, setQuizzes] = useState([])
  const [results, setResults] = useState([])
  const [recent, setRecent] = useState([])
  const [resultsTotal, setResultsTotal] = useState(0)
  const [topics, setTopics] = useState({ threshold: 70, weakTopics: [], allTopics: [] })
  const [mode, setMode] = useState("")
  const [resultsLoading, setResultsLoading] = useState(false)
  // Match history pages through §4.5 ?page=&limit= for the active mode filter.
  const [resultsPage, setResultsPage] = useState(1)
  const [resultsCount, setResultsCount] = useState(0)
  const [freshId, setFreshId] = useState(null)

  const request = useCallback(
    () => Promise.all([listNotes(token), listQuizzes(token), listResults(token, { limit: 20 }), fetchWeakTopics(token)]),
    [token],
  )

  const apply = useCallback(([n, q, r, w]) => {
    setNotes(n.notes)
    setQuizzes(q.quizzes)
    // The 20 newest feed the stats and strip; history shows them a page at a time.
    setResults(r.results.slice(0, RESULTS_LIMIT))
    setRecent(r.results)
    setResultsTotal(r.pagination.total)
    setResultsCount(r.pagination.total)
    setResultsPage(1)
    setTopics(w)
    setMode("")
    setState({ status: "ready", error: null })
  }, [])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    request().then(
      (res) => !cancelled && apply(res),
      (error) => !cancelled && setState({ status: "error", error }),
    )
    return () => {
      cancelled = true
    }
  }, [request, apply, token])

  const reload = useCallback(() => {
    setState({ status: "loading", error: null })
    request().then(apply, (error) => setState({ status: "error", error }))
  }, [request, apply])

  const filterResults = useCallback(
    async (next, page = 1) => {
      setMode(next)
      setResultsLoading(true)
      try {
        const r = await listResults(token, { mode: next || undefined, page, limit: RESULTS_LIMIT })
        setResults(r.results)
        setResultsPage(r.pagination.page)
        setResultsCount(r.pagination.total)
      } catch {
        /* keep the last list; the panel stays usable */
      } finally {
        setResultsLoading(false)
      }
    },
    [token],
  )

  const addNote = useCallback((note) => {
    const { extractedText: _t, userId: _u, ...summary } = note
    setNotes((list) => [summary, ...list.filter((x) => x._id !== note._id)])
  }, [])

  const addQuiz = useCallback((quiz) => {
    const { questions, userId: _u, ...rest } = quiz
    setQuizzes((list) => [{ ...rest, questionCount: questions.length }, ...list])
    setFreshId(quiz._id)
  }, [])

  const removeQuiz = useCallback(
    async (id) => {
      await deleteQuiz(token, id)
      setQuizzes((list) => list.filter((q) => q._id !== id))
    },
    [token],
  )

  const removeNote = useCallback(
    async (id) => {
      await deleteNote(token, id)
      setNotes((list) => list.filter((n) => n._id !== id))
    },
    [token],
  )

  const stats = useMemo(() => {
    const played = resultsTotal
    const acc = recent.length ? recent.reduce((s, r) => s + r.mySummary.accuracy, 0) / recent.length : 0
    const wins = recent.filter((r) => r.mySummary.rank === 1).length
    return { quizzes: quizzes.length, notes: notes.length, played, accuracy: Math.round(acc), wins }
  }, [quizzes.length, notes.length, recent, resultsTotal])

  return {
    ...state,
    reload,
    notes,
    quizzes,
    results,
    recent,
    topics,
    stats,
    mode,
    resultsLoading,
    resultsPage,
    resultsPages: Math.max(1, Math.ceil(resultsCount / RESULTS_LIMIT)),
    filterResults,
    addNote,
    addQuiz,
    removeQuiz,
    removeNote,
    freshId,
  }
}
