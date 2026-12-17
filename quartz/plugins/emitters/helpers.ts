import path from "path"
import fs from "fs"
import { BuildCtx } from "../../util/ctx"
import { FilePath, FullSlug, joinSegments } from "../../util/path"
import { Readable } from "stream"

type WriteOptions = {
  ctx: BuildCtx
  slug: FullSlug
  ext: `.${string}` | ""
  content: string | Buffer | Readable
}

export const write = async ({ ctx, slug, ext, content }: WriteOptions): Promise<FilePath> => {
  const pathToPage = joinSegments(ctx.argv.output, slug + ext) as FilePath
  // slugs come from content file names, so make sure one can't escape the output dir
  const outputDir = path.resolve(ctx.argv.output)
  const target = path.resolve(pathToPage)
  if (!target.startsWith(outputDir + path.sep)) {
    throw new Error(`Refusing to write outside the output directory: ${pathToPage}`)
  }
  await fs.promises.mkdir(path.dirname(target), { recursive: true })
  await fs.promises.writeFile(target, content)
  return pathToPage
}
