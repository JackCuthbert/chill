import { readFileSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'

// iOS rounds icon corners itself and turns transparent corners black, so the PNGs fill the square.
const svg = readFileSync('public/favicon.svg', 'utf8').replace(' rx="7"', '')

const sizes = { 'apple-touch-icon.png': 180, 'icon-512.png': 512 }

for (const [file, size] of Object.entries(sizes)) {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } })
    .render()
    .asPng()
  writeFileSync(`public/${file}`, png)
  console.log(`public/${file}: ${size}px`)
}
