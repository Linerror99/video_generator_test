import { motion } from 'framer-motion'
import { Clapperboard, Cpu, Circle } from 'lucide-react'

const statusConfig = {
  unknown: { color: 'text-slate-500', dot: 'bg-slate-500', label: 'Connecting…' },
  loading: { color: 'text-amber-400', dot: 'bg-amber-400 animate-pulse', label: 'Loading model…' },
  ready:   { color: 'text-emerald-400', dot: 'bg-emerald-400', label: 'Ready' },
  error:   { color: 'text-red-400', dot: 'bg-red-500 animate-pulse', label: 'Unreachable' },
}

export default function Header({ apiStatus, gpuInfo }) {
  const cfg = statusConfig[apiStatus] ?? statusConfig.unknown

  return (
    <header className="sticky top-0 z-50 border-b border-[#2a2a3a] bg-[#0a0a0f]/80 backdrop-blur-xl">
      <div className="max-w-[1400px] mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <motion.div
          className="flex items-center gap-3"
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-900/50">
            <Clapperboard size={16} className="text-white" />
          </div>
          <div>
            <span className="font-semibold text-white tracking-tight">Wan2.2</span>
            <span className="text-slate-400 font-light ml-1.5 text-sm">Studio</span>
          </div>
          <span className="hidden sm:inline text-xs text-slate-600 font-mono border border-[#2a2a3a] px-2 py-0.5 rounded-full">
            TI2V-5B · 720P
          </span>
        </motion.div>

        {/* Status */}
        <motion.div
          className="flex items-center gap-4"
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
        >
          {gpuInfo && (
            <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500">
              <Cpu size={13} />
              <span className="font-mono">{gpuInfo}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
            <span className={`text-sm font-medium ${cfg.color}`}>{cfg.label}</span>
          </div>
        </motion.div>
      </div>
    </header>
  )
}
