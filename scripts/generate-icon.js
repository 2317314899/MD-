const { PNG } = require('pngjs')
const { writeFileSync, existsSync, mkdirSync } = require('fs')
const { join } = require('path')

const size = 256
const png = new PNG({ width: size, height: size })

const bgR = 0xff
const bgG = 0xff
const bgB = 0xff
const accentR = 0x09
const accentG = 0x69
const accentB = 0xda
const textR = 0x1f
const textG = 0x23
const textB = 0x28

function drawRect(x, y, w, h, r, g, b, a = 255) {
  for (let dy = y; dy < y + h && dy < size; dy++) {
    for (let dx = x; dx < x + w && dx < size; dx++) {
      if (dx >= 0 && dy >= 0) {
        const i = (dy * size + dx) * 4
        png.data[i] = r
        png.data[i + 1] = g
        png.data[i + 2] = b
        png.data[i + 3] = a
      }
    }
  }
}

// Draw a simple "M" shape representing Markdown
// Background
drawRect(0, 0, size, size, bgR, bgG, bgB)

// Left bar of M
const left = 64
const right = 192
const mid = 128
const top = 56
const bottom = 200
const thick = 24

drawRect(left, top, thick, bottom - top, accentR, accentG, accentB)
drawRect(right - thick, top, thick, bottom - top, accentR, accentG, accentB)
// Left diagonal
for (let y = top; y <= mid; y++) {
  const x = left + thick + ((y - top) / (mid - top)) * (mid - left - thick)
  drawRect(Math.round(x), y, thick, 1, accentR, accentG, accentB)
}
// Right diagonal
for (let y = top; y <= mid; y++) {
  const x = mid + ((y - top) / (mid - top)) * (right - thick - mid)
  drawRect(Math.round(x), y, thick, 1, accentR, accentG, accentB)
}

const resourcesDir = join(__dirname, '..', 'resources')
if (!existsSync(resourcesDir)) {
  mkdirSync(resourcesDir)
}

const buffer = PNG.sync.write(png)
writeFileSync(join(resourcesDir, 'icon.png'), buffer)
console.log('Icon generated: resources/icon.png')
