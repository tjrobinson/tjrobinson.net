import fs from "fs"
import path from "path"
import sourceMapSupport from "source-map-support"
import { fileURLToPath } from "url"

export const options: sourceMapSupport.Options = {
  // source map hack to get around query param
  // import cache busting
  retrieveSourceMap(source) {
    if (source.includes(".quartz-cache")) {
      const realSource = path.resolve(fileURLToPath(source.split("?", 2)[0] + ".map"))
      // only read source maps from a .quartz-cache dir inside the project
      const projectRoot = path.resolve(".")
      if (
        !realSource.startsWith(projectRoot + path.sep) ||
        !realSource.split(path.sep).includes(".quartz-cache")
      ) {
        return null
      }
      return {
        map: fs.readFileSync(realSource, "utf8"),
      }
    } else {
      return null
    }
  },
}
