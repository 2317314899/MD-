const { readFileSync, writeFileSync } = require('fs')
const { join } = require('path')

const pngPath = join(__dirname, '..', 'resources', 'icon.png')
const icoPath = join(__dirname, '..', 'resources', 'icon.ico')

const pngData = readFileSync(pngPath)
const pngSize = pngData.length

// ICO format: header (6 bytes) + 1 directory entry (16 bytes) + PNG data
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0)   // reserved
header.writeUInt16LE(1, 2)   // type: ICO
header.writeUInt16LE(1, 4)   // count: 1 image

const entry = Buffer.alloc(16)
entry.writeUInt8(0, 0)       // width (0 = 256px)
entry.writeUInt8(0, 1)       // height (0 = 256px)
entry.writeUInt8(0, 2)       // color palette count
entry.writeUInt8(0, 3)       // reserved
entry.writeUInt16LE(0, 4)    // planes (0 for PNG)
entry.writeUInt16LE(0, 6)    // bits per pixel (0 for PNG)
entry.writeUInt32LE(pngSize, 8)  // image size
entry.writeUInt32LE(22, 12)  // image offset (6 + 16 = 22)

const ico = Buffer.concat([header, entry, pngData])
writeFileSync(icoPath, ico)
console.log(`ICO created: ${icoPath} (${ico.length} bytes)`)
