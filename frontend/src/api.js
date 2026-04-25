import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000, // 30 s for submit; polling handles the rest
})

/** Submit a generation job. Returns { job_id } */
export async function submitGeneration({ prompt, mode, steps, guidance, negativePrompt, imageFile }) {
  const form = new FormData()
  form.append('prompt', prompt)
  form.append('mode', mode)
  form.append('steps', String(steps))
  form.append('guidance', String(guidance))
  form.append('negative_prompt', negativePrompt || '')
  if (imageFile) form.append('image', imageFile)

  const { data } = await client.post('/generate', form)
  return data
}

/** Poll job status. Returns { job_id, status, video_url?, elapsed_s?, error? } */
export async function getStatus(jobId) {
  const { data } = await client.get(`/status/${jobId}`)
  return data
}

/** List all past jobs */
export async function listJobs() {
  const { data } = await client.get('/jobs')
  return data.jobs ?? []
}

/** Health check. Returns { status: 'ready' | 'loading', gpu, ... } */
export async function healthCheck() {
  const { data } = await client.get('/health')
  return data
}

/** Full URL to stream a completed video */
export function videoUrl(jobId) {
  return `${BASE_URL}/video/${jobId}`
}
