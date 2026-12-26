/** Images and PDFs on an offer: choose them in the form, open them from the list. */
import { useEffect, useState } from 'react'
import type { ChangeEvent, Dispatch, SetStateAction } from 'react'
import { Icon } from '../ui'
import { ErrorLine } from './ApiUi'
import { Group } from './FormParts'
import { FILE_TYPES, checkFile } from './files'
import type { DraftFile } from './files'

/** Finds a file that is kept in this browser. */
type Load = (id: string) => Promise<Blob | undefined>

const sizeOf = (bytes: number) => (bytes < 1_000_000 ? Math.max(1, Math.round(bytes / 1000)) + ' KB' : (bytes / 1_000_000).toFixed(1) + ' MB')

/** One file. Its name opens it in a new tab. */
function FileRow({ f, load, onRemove }: { f: DraftFile; load?: Load; onRemove?: () => void }) {
  const [own, setOwn] = useState<string | null>()
  const { id, blob } = f
  const url = f.url ?? own
  useEffect(() => {
    if (f.url) return
    let stop = false
    let made = ''
    Promise.resolve(blob ?? load?.(id)).then(
      (b) => {
        if (stop) return
        if (b) made = URL.createObjectURL(b)
        setOwn(made || null)
      },
      () => !stop && setOwn(null),
    )
    return () => {
      stop = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [id, blob, f.url, load])
  const pdf = f.type === 'application/pdf'
  return (
    <li>
      {url && !pdf ? (
        <img src={url} alt="" />
      ) : (
        <i aria-hidden>
          <Icon name="file" />
        </i>
      )}
      <span>
        {url ? (
          <a href={url} target="_blank" rel="noreferrer">
            {f.name}
          </a>
        ) : (
          <b>{f.name}</b>
        )}
        <small>{url === null ? 'This file is no longer in this browser' : `${pdf ? 'PDF' : 'Image'}, ${sizeOf(f.size)}`}</small>
      </span>
      {onRemove && (
        <button type="button" className="gp-btn small outline" onClick={onRemove} aria-label={'Remove ' + f.name}>
          Remove
        </button>
      )}
    </li>
  )
}

export function FileList({ files, load, onRemove }: { files: DraftFile[]; load?: Load; onRemove?: (id: string) => void }) {
  return (
    <ul className="pk-files">
      {files.map((f) => (
        <FileRow key={f.id} f={f} load={load} onRemove={onRemove && (() => onRemove(f.id))} />
      ))}
    </ul>
  )
}

export function FilesField({ files, setFiles, load }: { files: DraftFile[]; setFiles: Dispatch<SetStateAction<DraftFile[]>>; load?: Load }) {
  const [error, setError] = useState('')
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = [...(e.target.files ?? [])]
    e.target.value = ''
    if (!chosen.length) return
    // One bad file does not stop the others
    const all = await Promise.allSettled(chosen.map(checkFile))
    setFiles((old) => [...old, ...all.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))])
    setError(all.flatMap((r) => (r.status === 'rejected' ? [(r.reason as Error).message] : [])).join(' '))
  }
  return (
    <Group title="Files (optional)">
      <div className="cf-pic">
        {files.length > 0 && <FileList files={files} load={load} onRemove={(id) => setFiles((old) => old.filter((f) => f.id !== id))} />}
        <div>
          <label className="cf-drop">
            <input type="file" multiple accept={FILE_TYPES.join(',')} aria-label="Choose images or PDFs" onChange={pick} />
            <span>{files.length ? 'Add more images or PDFs' : 'Choose images or PDFs'}</span>
            <small>Or drop them here. PDF, JPG, PNG or WebP, up to 10 MB each.</small>
          </label>
        </div>
        <ErrorLine>{error}</ErrorLine>
      </div>
    </Group>
  )
}
