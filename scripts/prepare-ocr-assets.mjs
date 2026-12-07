import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const tesseract = dirname(require.resolve('tesseract.js/package.json'))
const core = dirname(createRequire(join(tesseract, 'package.json')).resolve('tesseract.js-core/package.json'))

export function prepareOcrAssets() {
  const output = fileURLToPath(new URL('../public/ocr/', import.meta.url))
  mkdirSync(output, { recursive: true })
  for (const file of ['worker.min.js', 'worker.min.js.LICENSE.txt']) {
    copyFileSync(join(tesseract, 'dist', file), join(output, file))
  }
  for (const variant of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
    const file = `tesseract-core-${variant}.wasm.js`
    copyFileSync(join(core, file), join(output, file))
  }
  for (const lang of ['eng', 'chi_sim']) {
    const file = `${lang}.traineddata.gz`
    const model = dirname(require.resolve(`@tesseract.js-data/${lang}/package.json`))
    copyFileSync(join(model, '4.0.0_best_int', file), join(output, file))
  }
  copyFileSync(join(tesseract, 'LICENSE.md'), join(output, 'tesseract.LICENSE.txt'))
  copyFileSync(join(core, 'LICENSE'), join(output, 'tesseract-core.LICENSE.txt'))
}
