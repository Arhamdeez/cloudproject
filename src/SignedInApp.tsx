import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ADMINS_GROUP } from '../amplify/groups'
import { deletePhoto, listPhotos, uploadPhoto, type PhotoRecord } from './lib/photos'
import { fetchProfile, type ProfileResponse } from './lib/profile'
import { loadSession } from './lib/session'

type SignedInAppProps = {
  username: string
  onSignOut: () => void
}

export function SignedInApp({ username, onSignOut }: SignedInAppProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState(username)
  const [groups, setGroups] = useState<string[]>([])
  const [photos, setPhotos] = useState<PhotoRecord[]>([])
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const [title, setTitle] = useState('')
  const [caption, setCaption] = useState('')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setError(null)
    setProfileError(null)
    const session = await loadSession(username)
    setEmail(session.email)
    setGroups(session.groups)

    const [photoResult, profileResult] = await Promise.allSettled([
      listPhotos(),
      fetchProfile(),
    ])

    if (photoResult.status === 'fulfilled') {
      setPhotos(photoResult.value)
    } else {
      setError(
        photoResult.reason instanceof Error
          ? photoResult.reason.message
          : 'The gallery could not be loaded.',
      )
    }

    if (profileResult.status === 'fulfilled') {
      setProfile(profileResult.value)
    } else {
      setProfileError(
        profileResult.reason instanceof Error
          ? profileResult.reason.message
          : 'The REST API could not be reached.',
      )
    }
  }, [username])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        await refresh()
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [refresh])

  async function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file) {
      setNotice('Choose an image first.')
      return
    }
    if (!title.trim()) {
      setNotice('Give the picture a title.')
      return
    }

    setUploading(true)
    setNotice(null)
    setError(null)
    try {
      await uploadPhoto({ file, title, caption, username })
      setTitle('')
      setCaption('')
      if (fileRef.current) {
        fileRef.current.value = ''
      }
      await refresh()
      setNotice('Uploaded to S3 and saved through AppSync.')
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  async function onDelete(photo: PhotoRecord) {
    const confirmed = window.confirm(`Delete “${photo.title}”?`)
    if (!confirmed) {
      return
    }

    setError(null)
    try {
      await deletePhoto(photo)
      await refresh()
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Delete failed.')
    }
  }

  const isAdmin = groups.includes(ADMINS_GROUP)

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <p className="eyebrow">FAST-NU Lahore · BCS 9A · Fall 2026</p>
          <h1>Atelier</h1>
        </div>
        <div className="identity">
          <div>
            <strong>{email}</strong>
            <span>{username}</span>
          </div>
          <div className="pills">
            {groups.length === 0 ? <em>No group on this token</em> : null}
            {groups.map((group) => (
              <span
                className={group === ADMINS_GROUP ? 'pill admin' : 'pill'}
                key={group}
              >
                {group}
              </span>
            ))}
          </div>
          <button className="text-button" type="button" onClick={() => void refresh()}>
            Refresh session
          </button>
          <button className="text-button" type="button" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </header>

      <div className="workspace">
        <main>
          <form className="upload" onSubmit={(event) => void onUpload(event)}>
            <div>
              <label htmlFor="photo">Picture</label>
              <input
                ref={fileRef}
                id="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
              />
            </div>
            <div>
              <label htmlFor="title">Title</label>
              <input
                id="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={80}
                placeholder="Evening on the canal"
              />
            </div>
            <div>
              <label htmlFor="caption">Caption</label>
              <input
                id="caption"
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                maxLength={160}
                placeholder="Optional"
              />
            </div>
            <button className="primary" type="submit" disabled={uploading}>
              {uploading ? 'Uploading…' : 'Add to the wall'}
            </button>
          </form>

          {notice ? <p className="notice">{notice}</p> : null}
          {error ? <p className="error">{error}</p> : null}

          {loading ? <p className="status">Loading the wall…</p> : null}

          {!loading && photos.length === 0 ? (
            <section className="empty">
              <h2>Nothing on the wall yet</h2>
              <p>
                The first upload goes to S3, then AppSync stores the title and the
                object key.
              </p>
            </section>
          ) : null}

          <section className="grid">
            {photos.map((photo) => {
              const mine = photo.ownerUsername === username
              const canDelete = mine || isAdmin
              return (
                <article className="card" key={photo.id}>
                  {photo.url ? (
                    <img src={photo.url} alt={photo.title} />
                  ) : (
                    <div className="missing">Preview unavailable</div>
                  )}
                  <div className="card-body">
                    <h2>{photo.title}</h2>
                    {photo.caption ? <p>{photo.caption}</p> : null}
                    <footer>
                      <span>{photo.ownerUsername ?? 'Unknown'}</span>
                      {canDelete ? (
                        <button type="button" onClick={() => void onDelete(photo)}>
                          Delete
                        </button>
                      ) : null}
                    </footer>
                  </div>
                </article>
              )
            })}
          </section>
        </main>

        <aside className="proof">
          <p className="eyebrow">REST proof</p>
          <h2>GET /profile</h2>
          <p>
            API Gateway checks the Cognito ID token before this Lambda runs. The request
            id below is the line to find in CloudWatch.
          </p>
          {profileError ? <p className="error">{profileError}</p> : null}
          {profile ? <pre>{JSON.stringify(profile, null, 2)}</pre> : null}
          {!profile && !profileError ? (
            <p className="status">Waiting for the REST API…</p>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
