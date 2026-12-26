/** Images and PDFs on an offer. A partner's are on the server; those of Grab staff's packages are in the browser (partner-management/src/fileStore.ts). */
import { useCallback, useEffect, useState } from 'react'
import { server } from '../api'
import { sayError } from '../useApi'

/** What the lists keep about a file. */
export type FileInfo = { id: string; name: string; type: string; size: number }
/** A file to show. A new one has its `blob` until it is saved, one on the server has its `url`. */
export type DraftFile = FileInfo & { blob?: Blob; url?: string }

export const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
const BIGGEST = 10_000_000 // also in backend/server/offer-files.mjs

/** Checks a chosen file, so a broken one is found now and not when somebody opens it. */
export async function checkFile(file: File): Promise<DraftFile> {
  if (!FILE_TYPES.includes(file.type)) throw new Error(`${file.name} is not a PDF, JPG, PNG or WebP.`)
  if (file.size > BIGGEST) throw new Error(`${file.name} is over 10 MB. Choose a smaller one.`)
  const opens =
    file.type === 'application/pdf'
      ? (await file.slice(0, 1024).text()).includes('%PDF-')
      : await createImageBitmap(file).then(
          (picture) => {
            picture.close()
            return true
          },
          () => false,
        )
  if (!opens) throw new Error(`${file.name} does not open. Choose another one.`)
  return { id: crypto.randomUUID(), name: file.name, type: file.type, size: file.size, blob: file }
}

export const onServer = (f: FileInfo): DraftFile => ({ ...f, url: '/api/offer/file?id=' + f.id })

/** The files on partners' offers that this account may open: offer id -> files. Undefined until the server answers. */
export function useOfferFiles() {
  const [got, setGot] = useState<{ files: Record<string, DraftFile[]>; error?: string }>()
  const [n, setN] = useState(0)
  useEffect(() => {
    let stop = false
    server<{ files: (FileInfo & { offer_id: string })[] }>('/offer/files').then(
      ({ files }) => {
        if (stop) return
        const by: Record<string, DraftFile[]> = {}
        for (const f of files) (by[f.offer_id] ??= []).push(onServer(f))
        setGot({ files: by })
      },
      (e) => !stop && setGot((old) => ({ files: old?.files ?? {}, error: sayError(e) })),
    )
    return () => {
      stop = true
    }
  }, [n])
  return { files: got?.files, error: got?.error, reload: useCallback(() => setN((x) => x + 1), []) }
}
