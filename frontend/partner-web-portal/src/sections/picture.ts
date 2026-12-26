const WIDEST = 1000

/** Reads a chosen picture and makes it small enough to keep in this browser. */
export async function readPicture(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP picture.')
  if (file.size > 10_000_000) throw new Error('This picture is over 10 MB. Choose a smaller one.')
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error('This picture does not open. Choose another one.')
  })
  const scale = Math.min(1, WIDEST / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#fff' // JPG has no see-through parts
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  return canvas.toDataURL('image/jpeg', 0.8)
}
