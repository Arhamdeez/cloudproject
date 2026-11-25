import { getUrl, remove, uploadData } from 'aws-amplify/storage'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../../amplify/data/resource'
import { currentIdentityId } from './session'

const client = generateClient<Schema>()

export type PhotoRecord = {
  id: string
  title: string
  caption: string | null
  imageKey: string
  ownerUsername: string | null
  createdAt: string | null
  url: string | null
}

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const MAX_BYTES = 8 * 1024 * 1024

function requirePhoto(photo: Schema['Photo']['type']): PhotoRecord | null {
  if (!photo.id || !photo.title || !photo.imageKey) {
    return null
  }

  return {
    id: photo.id,
    title: photo.title,
    caption: photo.caption ?? null,
    imageKey: photo.imageKey,
    ownerUsername: photo.ownerUsername ?? null,
    createdAt: photo.createdAt ?? null,
    url: null,
  }
}

async function withPreview(photo: PhotoRecord): Promise<PhotoRecord> {
  try {
    const result = await getUrl({ path: photo.imageKey })
    return { ...photo, url: result.url.toString() }
  } catch {
    return photo
  }
}

export async function listPhotos(): Promise<PhotoRecord[]> {
  const photos: PhotoRecord[] = []
  let nextToken: string | undefined

  for (let page = 0; page < 5; page += 1) {
    const response = await client.models.Photo.list(nextToken ? { nextToken } : {})
    if (response.errors?.length) {
      throw new Error(response.errors.map((error) => error.message).join('\n'))
    }

    for (const item of response.data) {
      const record = requirePhoto(item)
      if (record) {
        photos.push(record)
      }
    }

    if (!response.nextToken) {
      break
    }
    nextToken = response.nextToken
  }

  const withUrls = await Promise.all(photos.map((photo) => withPreview(photo)))
  return withUrls.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
}

export function validateImage(file: File): string | null {
  if (!ACCEPTED_TYPES.has(file.type)) {
    return 'Use a JPEG, PNG, WebP, or GIF.'
  }
  if (file.size > MAX_BYTES) {
    return 'Images must be 8 MB or smaller.'
  }
  return null
}

export async function uploadPhoto(input: {
  file: File
  title: string
  caption: string
  username: string
}): Promise<void> {
  const problem = validateImage(input.file)
  if (problem) {
    throw new Error(problem)
  }

  const identityId = await currentIdentityId()
  const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
  const imageKey = `photos/${identityId}/${crypto.randomUUID()}-${safeName}`

  await uploadData({
    path: imageKey,
    data: input.file,
    options: {
      contentType: input.file.type,
    },
  }).result

  const created = await client.models.Photo.create({
    title: input.title.trim(),
    caption: input.caption.trim() || undefined,
    imageKey,
    ownerUsername: input.username,
  })

  if (created.errors?.length || !created.data) {
    await remove({ path: imageKey }).catch(() => undefined)
    throw new Error(
      created.errors?.map((error) => error.message).join('\n') ||
        'The photo record could not be saved.',
    )
  }
}

export async function deletePhoto(photo: PhotoRecord): Promise<void> {
  const deleted = await client.models.Photo.delete({ id: photo.id })
  if (deleted.errors?.length) {
    throw new Error(deleted.errors.map((error) => error.message).join('\n'))
  }

  await remove({ path: photo.imageKey }).catch(() => undefined)
}
