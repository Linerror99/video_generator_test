import { useState } from 'react'
import { motion } from 'framer-motion'
import { GalleryHorizontalEnd, Download, RefreshCw, CheckCircle, XCircle, Loader, Clock } from 'lucide-react'
import { videoUrl } from '../api'

function StatusBadge({ status }) {
  const map = {
    completed:  { icon: CheckCircle, color: 'text-emerald-400 bg-emerald-900/30 border-emerald-800/50' },
    failed:     { icon: XCircle,     color: 'text-red-400 bg-red-900/30 border-red-800/50' },
    generating: { icon: Loader,      color: 'text-violet-400 bg-violet-900/30 border-violet-800/50' },
    pending:    { icon: Clock,       color: 'text-amber-400 bg-amber-900/30 border-amber-800/50' },
  }
  const cfg = map[status] ?? map.pending
  const Icon = cfg.icon
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border font-medium ${cfg.color}`}>
      <Icon size={10} className={status === 'generating' ? 'animate-spin' : ''} />
      {status}
    </span>
  )
}

function JobCard({ job, index }) {
  const [hovered, setHovered] = useState(false)

  return (
    <motion.div
      className="card overflow-hidden group cursor-default"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.04 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Thumbnail / placeholder */}
      <div className="relative aspect-video bg-[#111118] border-b border-[#2a2a3a] overflow-hidden">
        {job.status === 'completed' ? (
          <>
            <video
              src={videoUrl(job.job_id)}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              muted
              loop
              playsInline
              autoPlay={hovered}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            <a
              href={videoUrl(job.job_id)}
              download={`wan22_${job.job_id.slice(0, 8)}.mp4`}
              onClick={e => e.stopPropagation()}
              className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 hover:bg-black/90 px-2 py-1 rounded-lg flex items-center gap-1 text-xs text-white"
            >
              <Download size={11} /> Save
            </a>
          </>
        ) : (
          <div className={`w-full h-full flex items-center justify-center ${job.status === 'failed' ? '' : 'shimmer'}`}>
            <StatusBadge status={job.status} />
          </div>
        )}
      </div>

      {/* Meta */}
      <div className="p-3 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge status={job.status} />
          {job.elapsed_s && (
            <span className="text-xs text-slate-600 font-mono">{job.elapsed_s}s</span>
          )}
        </div>
        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
          {job.prompt || <span className="text-slate-600 italic">No prompt</span>}
        </p>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="uppercase tracking-wide">{job.mode ?? 't2v'}</span>
          {job.created_at && (
            <span>· {new Date(job.created_at * 1000).toLocaleString()}</span>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export default function Gallery({ jobs, onRefresh }) {
  const [refreshing, setRefreshing] = useState(false)

  const handleRefresh = async () => {
    setRefreshing(true)
    await onRefresh()
    setTimeout(() => setRefreshing(false), 600)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GalleryHorizontalEnd size={18} className="text-violet-400" />
          <h2 className="font-semibold text-white">History</h2>
          <span className="text-xs text-slate-600 bg-[#1a1a26] border border-[#2a2a3a] px-2 py-0.5 rounded-full">
            {jobs.length}
          </span>
        </div>
        <button
          onClick={handleRefresh}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-white transition-colors"
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {jobs.map((job, i) => (
          <JobCard key={job.job_id} job={job} index={i} />
        ))}
      </div>
    </div>
  )
}
