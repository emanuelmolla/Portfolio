import Image from 'next/image'
import type { Media } from '@/lib/models'

export function Banner({ media }: { media: Media }) {
  return (
    <figure className="mb-12">
      <div className="relative aspect-[16/6] w-full overflow-hidden rounded-md bg-[var(--raised)]">
        <Image
          src={media.url}
          alt={media.alt}
          fill
          sizes="(min-width: 1024px) 60rem, 100vw"
          placeholder={media.blurDataURL ? 'blur' : 'empty'}
          blurDataURL={media.blurDataURL ?? undefined}
          priority
          className="object-cover"
        />
      </div>
      {media.caption && (
        <figcaption className="mt-3 text-sm text-[var(--muted)]">
          {media.caption}
        </figcaption>
      )}
    </figure>
  )
}

function ProjectImage({ media }: { media: Media }) {
  return (
    <figure className="clean-project-cover">
      <Image
        src={media.url}
        alt={media.alt}
        width={media.width}
        height={media.height}
        sizes="(min-width: 1024px) 960px, calc(100vw - 48px)"
        placeholder={media.blurDataURL ? 'blur' : 'empty'}
        blurDataURL={media.blurDataURL ?? undefined}
      />
      {media.caption && <figcaption>{media.caption}</figcaption>}
    </figure>
  )
}

/**
 * The tilts, written out as literal class strings.
 *
 * Tailwind reads source files as plain text and never evaluates them, so a
 * class assembled at runtime (`rotate-[${n}deg]`) is a string it has never
 * seen: the rule is simply absent from the compiled stylesheet, the element
 * renders square, and nothing warns you. Spelling every class out in full is
 * the only version that survives the build. The index into this array is the
 * part that is allowed to be dynamic.
 *
 * Five values, cycled. An even count would pair each tilt with its mirror and
 * the stack would read as a pattern rather than as a pile of photographs.
 */
const TILTS = [
  'rotate-[-1.6deg]',
  'rotate-[1.1deg]',
  'rotate-[-0.7deg]',
  'rotate-[1.8deg]',
  'rotate-[-1.2deg]',
] as const

const NUDGES = [
  'sm:translate-x-0',
  'sm:translate-x-4',
  'sm:-translate-x-3',
  'sm:translate-x-2',
  'sm:-translate-x-4',
] as const

/**
 * One screenshot, lying slightly crooked.
 *
 * Deliberately NOT the desktop theme's Viewer. That one is an application
 * window with a filmstrip, a selection and a status line, because in that
 * theme a set of screenshots is a folder you opened. This theme has no windows
 * and no state: the images are objects set down on the page, and the whole
 * interaction is a disclosure triangle. Straightening on hover is the only
 * motion, and it is the motion of picking one up.
 */
function Plate({ media, index }: { media: Media; index: number }) {
  const tilt = TILTS[index % TILTS.length]
  const nudge = NUDGES[index % NUDGES.length]
  /* A phone screenshot blown up to the width of a browser screenshot is the
     single ugliest thing a gallery can do, and it is what happens by default.
     Portrait plates take a narrow column and fan across the row instead. */
  const portrait = media.height > media.width

  return (
    <figure
      className={`clean-plate ${portrait ? 'clean-plate-portrait' : ''} ${tilt} ${nudge} transition-transform duration-300 ease-out hover:rotate-0 focus-within:rotate-0 motion-reduce:transition-none`}
    >
      <Image
        src={media.url}
        alt={media.alt}
        width={media.width}
        height={media.height}
        sizes={
          portrait
            ? '(min-width: 640px) 272px, 60vw'
            : '(min-width: 1024px) 860px, calc(100vw - 48px)'
        }
        placeholder={media.blurDataURL ? 'blur' : 'empty'}
        blurDataURL={media.blurDataURL ?? undefined}
      />
      {media.caption && <figcaption>{media.caption}</figcaption>}
    </figure>
  )
}

/**
 * The stack. A plain `<details>`, so it works with JavaScript switched off and
 * costs this theme no client bundle at all, which is the point of this theme.
 */
export function Plates({ images }: { images: Media[] }) {
  if (images.length === 0) return null

  return (
    <details className="clean-gallery clean-plates">
      <summary>
        {images.length === 1
          ? '1 more screenshot'
          : `${images.length} more screenshots`}
      </summary>
      <div className="clean-plate-stack">
        {images.map((media, index) => (
          <Plate key={media.url} media={media} index={index} />
        ))}
      </div>
    </details>
  )
}

/** Show the actual application immediately; extra images use native disclosure. */
export function Screenshots({ images }: { images: Media[] }) {
  const unique = images.filter(
    (image, index) =>
      images.findIndex((other) => other.url === image.url) === index
  )
  const [lead, ...rest] = unique
  if (!lead) return null

  return (
    <div className="mb-12">
      <ProjectImage media={lead} />
      <Plates images={rest} />
    </div>
  )
}
