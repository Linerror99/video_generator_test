import { useState, useEffect, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Header from './components/Header'
import GeneratorPanel from './components/GeneratorPanel'
import VideoResult from './components/VideoResult'
import Gallery from './components/Gallery'
import { submitGeneration, getStatus, listJobs, videoUrl, healthCheck } from './api'

const POLL_INTERVAL_MS = 5_000

export default function App() {
  const [apiStatus, setApiStatus]   = useState('unknown')  // 'unknown' | 'loading' | 'ready' | 'error'
  const [gpuInfo, setGpuInfo]       = useState(null)
  const [activeJob, setActiveJob]   = useState(null)       // { id, status, prompt, elapsed, videoUrl, error }
  const [history, setHistory]       = useState([])
  const [historyLoaded, setHistoryLoaded] = useState(false)

  // ── Health poll ───────────────────────────────────────────────────────────
  useEffect(() => {
    const check = async () => {
      try {
        const h = await healthCheck()
        setApiStatus(h.status === 'ready' ? 'ready' : 'loading')
        setGpuInfo(h.gpu)
      } catch {
        setApiStatus('error')
      }
    }
    check()
    const id = setInterval(check, 15_000)
    return () => clearInterval(id)
  }, [])

  // ── Load past jobs on mount ───────────────────────────────────────────────
  const refreshHistory = useCallback(async () => {
    try {
      const jobs = await listJobs()
      setHistory(jobs)
      setHistoryLoaded(true)
    } catch {
      setHistoryLoaded(true)
    }
  }, [])

  useEffect(() => { refreshHistory() }, [refreshHistory])

  // ── Poll active job ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!activeJob || ['completed', 'failed'].includes(activeJob.status)) return

    const id = setInterval(async () => {
      try {
        const status = await getStatus(activeJob.id)
        setActiveJob(prev => ({
          ...prev,
          status: status.status,
          elapsed: status.elapsed_s,
          videoUrl: status.video_url ? videoUrl(prev.id) : null,
          error: status.error ?? null,
        }))
        if (['completed', 'failed'].includes(status.status)) {
          clearInterval(id)
          refreshHistory()
        }
      } catch {
        // keep polling
      }
    }, POLL_INTERVAL_MS)

    return () => clearInterval(id)
  }, [activeJob?.id, activeJob?.status, refreshHistory])

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleGenerate = async (formValues) => {
    try {
      const { job_id } = await submitGeneration(formValues)
      setActiveJob({
        id: job_id,
        status: 'pending',
        prompt: formValues.prompt,
        mode: formValues.mode,
        elapsed: null,
        videoUrl: null,
        error: null,
        startedAt: Date.now(),
      })
    } catch (err) {
      alert(`Failed to submit: ${err?.response?.data?.detail ?? err.message}`)
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header apiStatus={apiStatus} gpuInfo={gpuInfo} />

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 py-8 flex flex-col gap-8">
        {/* Generator + Result row */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <GeneratorPanel
            onGenerate={handleGenerate}
            isGenerating={activeJob?.status === 'pending' || activeJob?.status === 'generating'}
            apiReady={apiStatus === 'ready'}
          />
          <VideoResult job={activeJob} />
        </div>

        {/* Gallery */}
        <AnimatePresence>
          {historyLoaded && history.length > 0 && (
            <motion.div
              key="gallery"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <Gallery jobs={history} onRefresh={refreshHistory} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}
