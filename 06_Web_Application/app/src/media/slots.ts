// Replaceable footage slots for the homepage. To swap one, put a file with the slot's name in this
// folder: <name>.mp4 or <name>.webm (played muted and looped) and <name>.webp/.jpg/.png (still,
// and the video's poster). No code changes. See README.md for what each slot shows.
const files = import.meta.glob('./*.{webp,jpg,png,mp4,webm}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const pick = (name: string, extensions: string[]) => extensions.map((e) => files[`./${name}.${e}`]).find(Boolean)

export type Slot = { image?: string; video?: string }

export const slot = (name: 'heat' | 'site'): Slot => ({
  image: pick(name, ['webp', 'jpg', 'png']),
  video: pick(name, ['webm', 'mp4']),
})
