/**
 * The main colour of what's in the middle of a photo, as #RRGGBB: a starting point for the dot customers click.
 * Similar pixels are grouped, and the biggest group is averaged, so folds and logos hardly change the result.
 */
export async function photoColour(photo: Blob): Promise<string> {
  const bitmap = await createImageBitmap(photo)
  const size = 60
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  // The middle 40% of the photo, where the product is rather than the background.
  ctx.drawImage(bitmap, bitmap.width * 0.3, bitmap.height * 0.3, bitmap.width * 0.4, bitmap.height * 0.4, 0, 0, size, size)
  bitmap.close()
  return mainColour(ctx.getImageData(0, 0, size, size).data)
}

/** The average of the most common kind of colour in RGBA pixels. */
export function mainColour(pixels: ArrayLike<number>): string {
  const groups = new Map<number, [count: number, r: number, g: number, b: number]>()
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]]
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const group = groups.get(key) ?? [0, 0, 0, 0]
    groups.set(key, [group[0] + 1, group[1] + r, group[2] + g, group[3] + b])
  }
  const [count, ...sums] = [...groups.values()].reduce((best, group) => (group[0] > best[0] ? group : best))
  return `#${sums
    .map((sum) =>
      Math.round(sum / count)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`.toUpperCase()
}
