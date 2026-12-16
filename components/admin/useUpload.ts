'use client'

import { useCallback, useState } from 'react'

/**
 * Talking to /api/admin/upload.
 *
 * A hook rather than a component, because two very different controls need it:
 * the single cover-image field and the multi-file gallery. Sharing the fetch and
 * the state without sharing the markup is the whole reason this is not a component.
 *
 * ONE REQUEST PER FILE, not one request for the whole selection. The endpoint
 * accepts either, but a single multipart body only reports progress for the
 * aggregate, so dropping six screenshots would draw one bar that sits at nothing
 * and then jumps. Per-file requests give a real bar each, let a finished file
 * appear while the rest are still going, and make a rejected file name itself.
 * Three at a time, because the browser caps connections per host anyway, so a
 * queue that respects the cap finishes in the same wall-clock time without six
 * half-done uploads.
 *
 * XMLHttpRequest rather than fetch, for the one thing fetch still cannot do:
 * upload progress events. fetch streams the response, not the request.
 */

export interface UploadedImage {
  url: string
  width: number
  height: number
  bytes: number
  format: string
  /** A tiny inlined JPEG generated server-side. Null if it could not be made. */
  blurDataURL: string | null
}

/** One file in flight, keyed so the UI can draw a row per file. */
export interface UploadTask {
  id: number
  name: string
  /** 0 to 100. Sits at 100 while the server is still working on it. */
  percent: number
  state: 'waiting' | 'sending' | 'done' | 'failed'
  error?: string
}

const CONCURRENCY = 3

let taskCounter = 0

interface ApiResponse {
  images?: UploadedImage[]
  errors?: string[]
  error?: string
}

function send(file: File, onProgress: (percent: number) => void): Promise<ApiResponse> {
  return new Promise((resolve) => {
    const form = new FormData()
    form.append('file', file)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/admin/upload')

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }

    xhr.onload = () => {
      // A body that is not JSON means something other than the route answered:
      // a proxy refusing the size, or an auth redirect serving HTML.
      try {
        const data = JSON.parse(xhr.responseText) as ApiResponse
        if (xhr.status >= 200 && xhr.status < 300) resolve(data)
        else resolve({ error: data.error ?? `Upload failed (${xhr.status}).` })
      } catch {
        resolve({ error: `Upload failed (${xhr.status}).` })
      }
    }

    xhr.onerror = () => resolve({ error: 'The upload could not reach the server.' })
    xhr.onabort = () => resolve({ error: 'Upload cancelled.' })
    xhr.ontimeout = () => resolve({ error: 'The upload timed out.' })

    xhr.send(form)
  })
}

export function useUpload() {
  const [tasks, setTasks] = useState<UploadTask[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const patch = useCallback((id: number, next: Partial<UploadTask>) => {
    setTasks((current) => current.map((task) => (task.id === id ? { ...task, ...next } : task)))
  }, [])

  /**
   * Resolves once every file has either landed or failed, with the ones that
   * landed. A caller that drops six and gets four back has four to show and a
   * message about the other two, which beats losing all six.
   */
  const upload = useCallback(
    async (files: FileList | File[]): Promise<UploadedImage[]> => {
      const list = Array.from(files)
      if (list.length === 0) return []

      setError(null)
      setBusy(true)

      const queued: UploadTask[] = list.map((file) => ({
        id: (taskCounter += 1),
        name: file.name,
        percent: 0,
        state: 'waiting',
      }))
      setTasks((current) => [...current, ...queued])

      // Indexed rather than pushed, so the results come back in the order the
      // files were chosen. A gallery is an ordered thing and "whichever upload
      // finished first" is not an order anybody picked.
      const landed = new Array<UploadedImage | null>(list.length).fill(null)
      const failures: string[] = []
      let cursor = 0

      const worker = async () => {
        for (;;) {
          const index = cursor
          cursor += 1
          if (index >= list.length) return

          const task = queued[index]
          patch(task.id, { state: 'sending' })

          const data = await send(list[index], (percent) => patch(task.id, { percent }))
          const [image] = data.images ?? []

          if (image) {
            landed[index] = image
            patch(task.id, { state: 'done', percent: 100 })
          } else {
            const message = data.error ?? data.errors?.[0] ?? 'The upload returned nothing.'
            failures.push(`${list[index].name}: ${message}`)
            patch(task.id, { state: 'failed', error: message })
          }
        }
      }

      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, list.length) }, worker))

      if (failures.length) setError(failures.join(' '))
      setBusy(false)

      // A file that landed is already drawn as a row by the caller, so its task
      // entry has nothing left to say. Failures stay until the next upload: a
      // row that vanished without explaining itself reads as a bug.
      setTasks((current) => current.filter((task) => task.state === 'failed'))

      return landed.filter((image): image is UploadedImage => image !== null)
    },
    [patch]
  )

  const dismiss = useCallback(() => {
    setTasks((current) => current.filter((task) => task.state !== 'failed'))
    setError(null)
  }, [])

  return { upload, tasks, busy, error, dismiss }
}
