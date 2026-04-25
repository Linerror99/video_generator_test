import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, Timer, CheckCircle, XCircle, Loader, Clapperboard } from 'lucide-react'

function ElapsedTimer({ startedAt, finalElapsed }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (finalElapsed != null) {
      setElapsed(finalElapsed)
      return
    }
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => clearInterval(id)
  }, [startedAt, finalElapsed])

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const ss = String(elapsed % 60).padStart(2, '0')
  return <span className="font-mono text-violet-300">{mm}:{ss}</span>
}

const statusSteps = [
  { id: 'pending',    label: 'Queued',     desc: 'Waiting for GPU…' },
  { id: 'generating', label: 'Generating', desc: '~9 min on L4' },
  { id: 'completed',  label: 'Done',       desc: 'Video ready' },
]

export default function VideoResult({ job }) {
  const isEmpty = !job
  const currentStepIdx = job
    ? statusSteps.findIndex(s => s.id === job.status)
    : -1

  return (
    <motion.div
      className="card p-6 flex flex-col gap-5 min-h-[480px]"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
    >
      <div className="flex items-center gap-2">
        <Clapperboard size={18} className="text-violet-400" />
        <h2 className="font-semibold text-white">Result</h2>
        {job && (
          <div className="ml-auto flex items-center gap-1.5 text-slate-500 text-sm">
            <Timer size={13} />
            <ElapsedTimer startedAt={job.startedAt} finalElapsed={job.elapsed} />
          </div>
        )}
      </div>

      {/* Empty state */}
      <AnimatePresence mode="wait">
        {isEmpty && (
          <motion.div
            key="empty"
            className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-600"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <div className="w-16 h-16 rounded-2xl bg-[#111118] border border-[#2a2a3a] flex items-center justify-center">
              <Clapperboard size={28} className="text-slate-700" />
            </div>
            <p className="text-sm">Your generated video will appear here</p>
          </motion.div>
        )}

        {/* In-progress state */}
        {job && job.status !== 'completed' && job.status !== 'failed' && (
          <motion.div
            key="progress"
            className="flex-1 flex flex-col gap-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            {/* Step tracker */}
            <div className="flex items-center gap-0">
              {statusSteps.map((step, i) => {
                const isDone  = i < currentStepIdx
                const isActive = i === currentStepIdx
                const isPending = i > currentStepIdx
                return (
                  <div key={step.id} className="flex items-center flex-1 last:flex-none">
                    <div className="flex flex-col items-center gap-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-500
                        ${isDone  ? 'bg-violet-600 text-white' : ''}
                        ${isActive ? 'bg-violet-600/20 border-2 border-violet-500 text-violet-400' : ''}
                        ${isPending ? 'bg-[#1a1a26] border border-[#2a2a3a] text-slate-600' : ''}
                      `}>
                        {isDone ? (
                          <CheckCircle size={14} />
                        ) : isActive ? (
                          <Loader size={14} className="animate-spin" />
                        ) : (
                          <span className="text-xs">{i + 1}</span>
                        )}
                      </div>
                      <span className={`text-xs font-medium ${isActive ? 'text-violet-300' : isPending ? 'text-slate-600' : 'text-slate-400'}`}>
                        {step.label}
                      </span>
                    </div>
                    {i < statusSteps.length - 1 && (
                      <div className={`flex-1 h-px mx-2 mb-4 transition-colors duration-500 ${isDone ? 'bg-violet-600' : 'bg-[#2a2a3a]'}`} />
                    )}
                  </div>
                )
              })}
            </div>

            {/* Animated placeholder */}
            <div className="flex-1 rounded-xl overflow-hidden bg-[#111118] border border-[#2a2a3a] relative flex items-center justify-center min-h-52">
              <div className="absolute inset-0 shimmer opacity-60" />
              <div className="relative flex flex-col items-center gap-3 text-slate-600">
                <div className="w-12 h-12 rounded-xl bg-[#1a1a26] flex items-center justify-center">
                  <Loader size={22} className="animate-spin text-violet-500" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-400">
                    {statusSteps[currentStepIdx]?.label ?? 'Processing'}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {statusSteps[currentStepIdx]?.desc}
                  </p>
                </div>
              </div>
            </div>

            {/* Prompt preview */}
            {job.prompt && (
              <p className="text-xs text-slate-500 line-clamp-2 italic">
                "{job.prompt}"
              </p>
            )}
          </motion.div>
        )}

        {/* Failed */}
        {job?.status === 'failed' && (
          <motion.div
            key="failed"
            className="flex-1 flex flex-col items-center justify-center gap-3"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <XCircle size={40} className="text-red-500" />
            <p className="text-sm font-medium text-red-400">Generation failed</p>
            <p className="text-xs text-slate-500 text-center max-w-xs">{job.error}</p>
          </motion.div>
        )}

        {/* Completed */}
        {job?.status === 'completed' && job?.videoUrl && (
          <motion.div
            key="done"
            className="flex-1 flex flex-col gap-3"
            initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
          >
            <div className="relative rounded-xl overflow-hidden bg-black border border-[#2a2a3a] shadow-xl shadow-violet-900/20">
              <video
                src={job.videoUrl}
                controls
                autoPlay
                loop
                className="w-full rounded-xl"
                style={{ maxHeight: '360px', objectFit: 'contain' }}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-emerald-400 text-sm font-medium">
                <CheckCircle size={14} />
                Generated in {job.elapsed ? `${job.elapsed}s` : '—'}
              </div>
              <a
                href={job.videoUrl}
                download={`wan22_${job.id?.slice(0, 8)}.mp4`}
                className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors border border-[#2a2a3a] hover:border-slate-500 px-3 py-1.5 rounded-lg"
              >
                <Download size={13} />
                Download
              </a>
            </div>

            <p className="text-xs text-slate-600 italic line-clamp-1">"{job.prompt}"</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
