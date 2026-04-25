import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Wand2, Image, ChevronDown, Upload, X, Film, Type } from 'lucide-react'

const DEFAULT_FORM = {
  prompt: '',
  mode: 't2v',
  steps: 50,
  guidance: 5.0,
  negativePrompt: '',
  imageFile: null,
}

export default function GeneratorPanel({ onGenerate, isGenerating, apiReady }) {
  const [form, setForm]               = useState(DEFAULT_FORM)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [imagePreview, setImagePreview] = useState(null)
  const fileRef = useRef(null)

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const handleImageDrop = (file) => {
    if (!file || !file.type.startsWith('image/')) return
    set('imageFile', file)
    const url = URL.createObjectURL(file)
    setImagePreview(url)
  }

  const removeImage = () => {
    set('imageFile', null)
    setImagePreview(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.prompt.trim()) return
    onGenerate(form)
  }

  const canGenerate = apiReady && !isGenerating && form.prompt.trim().length > 0
  const modeOptions = [
    { id: 't2v', label: 'Text → Video', icon: Type },
    { id: 'i2v', label: 'Image → Video', icon: Image },
  ]

  return (
    <motion.div
      className="card p-6 flex flex-col gap-5"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex items-center gap-2">
        <Wand2 size={18} className="text-violet-400" />
        <h2 className="font-semibold text-white">Generator</h2>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Mode toggle */}
        <div>
          <span className="label">Mode</span>
          <div className="flex gap-2">
            {modeOptions.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => set('mode', id)}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium border transition-all duration-150
                  ${form.mode === id
                    ? 'bg-violet-600/20 border-violet-500 text-violet-300'
                    : 'border-[#2a2a3a] text-slate-500 hover:border-slate-600 hover:text-slate-300'
                  }`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Image upload (I2V mode) */}
        <AnimatePresence>
          {form.mode === 'i2v' && (
            <motion.div
              key="image-upload"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
            >
              <span className="label">Reference Image</span>
              {imagePreview ? (
                <div className="relative rounded-xl overflow-hidden border border-[#2a2a3a]">
                  <img src={imagePreview} alt="Preview" className="w-full h-40 object-cover" />
                  <button
                    type="button"
                    onClick={removeImage}
                    className="absolute top-2 right-2 bg-black/70 hover:bg-black/90 rounded-full p-1 transition-colors"
                  >
                    <X size={14} className="text-white" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center gap-2 h-32 rounded-xl border border-dashed border-[#2a2a3a] hover:border-violet-500/60 cursor-pointer transition-colors bg-[#111118] hover:bg-violet-600/5">
                  <Upload size={20} className="text-slate-500" />
                  <span className="text-sm text-slate-500">Drop or click to upload</span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => handleImageDrop(e.target.files?.[0])}
                  />
                </label>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Prompt */}
        <div>
          <span className="label">Prompt</span>
          <textarea
            className="input-base resize-none"
            rows={4}
            placeholder="Two anthropomorphic cats in comfy boxing gear fight intensely on a spotlighted stage, cinematic lighting, dramatic shadows…"
            value={form.prompt}
            onChange={e => set('prompt', e.target.value)}
            maxLength={2000}
          />
          <div className="text-right text-xs text-slate-600 mt-1">
            {form.prompt.length}/2000
          </div>
        </div>

        {/* Advanced settings */}
        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced(v => !v)}
            className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-200 transition-colors"
          >
            <ChevronDown
              size={15}
              className={`transition-transform duration-200 ${showAdvanced ? 'rotate-180' : ''}`}
            />
            Advanced settings
          </button>

          <AnimatePresence>
            {showAdvanced && (
              <motion.div
                key="advanced"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="mt-4 flex flex-col gap-4 p-4 bg-[#111118] rounded-xl border border-[#2a2a3a]">
                  {/* Steps */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="label mb-0">Inference Steps</span>
                      <span className="text-sm font-mono text-violet-300">{form.steps}</span>
                    </div>
                    <input
                      type="range" min={20} max={100} step={5}
                      value={form.steps}
                      onChange={e => set('steps', Number(e.target.value))}
                      className="w-full accent-violet-500"
                    />
                    <div className="flex justify-between text-xs text-slate-600 mt-0.5">
                      <span>20 (fast)</span><span>100 (best)</span>
                    </div>
                  </div>

                  {/* Guidance */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="label mb-0">Guidance Scale (CFG)</span>
                      <span className="text-sm font-mono text-violet-300">{form.guidance.toFixed(1)}</span>
                    </div>
                    <input
                      type="range" min={1} max={10} step={0.5}
                      value={form.guidance}
                      onChange={e => set('guidance', Number(e.target.value))}
                      className="w-full accent-violet-500"
                    />
                    <div className="flex justify-between text-xs text-slate-600 mt-0.5">
                      <span>1 (creative)</span><span>10 (strict)</span>
                    </div>
                  </div>

                  {/* Negative prompt */}
                  <div>
                    <span className="label">Negative Prompt</span>
                    <input
                      type="text"
                      className="input-base"
                      placeholder="blur, watermark, low quality, deformed…"
                      value={form.negativePrompt}
                      onChange={e => set('negativePrompt', e.target.value)}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Submit */}
        <button type="submit" disabled={!canGenerate} className="btn-primary w-full flex items-center justify-center gap-2">
          {isGenerating ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Generating…
            </>
          ) : (
            <>
              <Film size={17} />
              Generate Video
            </>
          )}
        </button>

        {!apiReady && (
          <p className="text-xs text-amber-400/80 text-center">
            {apiReady === false ? 'API unreachable — check VITE_API_URL in .env.local' : 'Model is loading on Cloud Run…'}
          </p>
        )}
      </form>
    </motion.div>
  )
}
