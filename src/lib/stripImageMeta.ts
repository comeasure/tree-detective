import sharp from 'sharp'

/**
 * Re-encode the upload to JPEG without EXIF/GPS/device metadata
 * before any third-party (PlantNet) upload.
 * Default sharp output omits input EXIF unless withMetadata() is used.
 */
export async function stripImageMetadata(image: Blob): Promise<{
  blob: Blob
  filename: string
}> {
  const input = Buffer.from(await image.arrayBuffer())

  const clean = await sharp(input, {
    limitInputPixels: 4096 * 4096,
    failOn: 'none',
  })
    // Bake orientation into pixels, then drop orientation/EXIF tags
    .rotate()
    .resize({
      width: 2048,
      height: 2048,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({
      quality: 85,
      mozjpeg: true,
    })
    .toBuffer()

  return {
    blob: new Blob([new Uint8Array(clean)], { type: 'image/jpeg' }),
    filename: 'tree.jpg',
  }
}
