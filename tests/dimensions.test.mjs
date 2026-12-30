import assert from 'node:assert/strict'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { loadMainModule, makeTempDir } from './support/load.mjs'

let files
let root

function png(width, height) {
  const buffer = Buffer.alloc(33)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0)
  buffer.writeUInt32BE(13, 8)
  buffer.write('IHDR', 12, 'ascii')
  buffer.writeUInt32BE(width, 16)
  buffer.writeUInt32BE(height, 20)
  return buffer
}

function gif(width, height) {
  const buffer = Buffer.alloc(13)
  buffer.write('GIF89a', 0, 'ascii')
  buffer.writeUInt16LE(width, 6)
  buffer.writeUInt16LE(height, 8)
  return buffer
}

function bmp(width, height) {
  const buffer = Buffer.alloc(54)
  buffer.write('BM', 0, 'ascii')
  buffer.writeInt32LE(width, 18)
  buffer.writeInt32LE(height, 22)
  return buffer
}

function jpeg(width, height) {
  const app0 = Buffer.alloc(18)
  app0[0] = 0xff
  app0[1] = 0xe0
  app0.writeUInt16BE(16, 2)

  const sof = Buffer.alloc(19)
  sof[0] = 0xff
  sof[1] = 0xc0
  sof.writeUInt16BE(17, 2)
  sof[4] = 8
  sof.writeUInt16BE(height, 5)
  sof.writeUInt16BE(width, 7)

  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.from([0xff, 0xda])])
}

function webpVp8x(width, height) {
  const buffer = Buffer.alloc(30)
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(22, 4)
  buffer.write('WEBP', 8, 'ascii')
  buffer.write('VP8X', 12, 'ascii')
  buffer.writeUInt32LE(10, 16)
  const w = width - 1
  const h = height - 1
  buffer[24] = w & 0xff
  buffer[25] = (w >> 8) & 0xff
  buffer[26] = (w >> 16) & 0xff
  buffer[27] = h & 0xff
  buffer[28] = (h >> 8) & 0xff
  buffer[29] = (h >> 16) & 0xff
  return buffer
}

function webpVp8l(width, height) {
  const buffer = Buffer.alloc(32)
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(22, 4)
  buffer.write('WEBP', 8, 'ascii')
  buffer.write('VP8L', 12, 'ascii')
  buffer.writeUInt32LE(10, 16)
  buffer[20] = 0x2f
  const bits = ((width - 1) | ((height - 1) << 14)) >>> 0
  buffer.writeUInt32LE(bits, 21)
  return buffer
}

function webpVp8(width, height) {
  const buffer = Buffer.alloc(32)
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(22, 4)
  buffer.write('WEBP', 8, 'ascii')
  buffer.write('VP8 ', 12, 'ascii')
  buffer.writeUInt32LE(10, 16)
  buffer[23] = 0x9d
  buffer[24] = 0x01
  buffer[25] = 0x2a
  buffer.writeUInt16LE(width & 0x3fff, 26)
  buffer.writeUInt16LE(height & 0x3fff, 28)
  return buffer
}

before(async () => {
  files = await loadMainModule('files')
  root = await makeTempDir('photo-sorter-dim-')
})

after(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('readDimensions', () => {
  it('membaca header PNG, GIF, BMP, JPEG', async () => {
    const cases = [
      ['a.png', png(1920, 1080), { width: 1920, height: 1080 }],
      ['a.gif', gif(320, 240), { width: 320, height: 240 }],
      ['a.bmp', bmp(800, 600), { width: 800, height: 600 }],
      ['a-neg.bmp', bmp(800, -600), { width: 800, height: 600 }],
      ['a.jpg', jpeg(4000, 3000), { width: 4000, height: 3000 }],
      ['a.jpeg', jpeg(600, 800), { width: 600, height: 800 }]
    ]
    await mkdir(join(root, 'basic'), { recursive: true })
    for (const [name, buffer, expected] of cases) {
      const path = join(root, 'basic', name)
      await writeFile(path, buffer)
      const result = await files.readDimensions(path)
      assert.deepEqual(result, expected, `${name} salah`)
    }
  })

  it('membaca header WebP varian VP8X, VP8L, VP8', async () => {
    await mkdir(join(root, 'webp'), { recursive: true })
    const cases = [
      ['x.webp', webpVp8x(1024, 768), { width: 1024, height: 768 }],
      ['l.webp', webpVp8l(800, 600), { width: 800, height: 600 }],
      ['y.webp', webpVp8(640, 480), { width: 640, height: 480 }]
    ]
    for (const [name, buffer, expected] of cases) {
      const path = join(root, 'webp', name)
      await writeFile(path, buffer)
      const result = await files.readDimensions(path)
      assert.deepEqual(result, expected, `${name} salah`)
    }
  })

  it('mengembalikan null untuk file rusak atau hilang (tanpa error)', async () => {
    await mkdir(join(root, 'broken'), { recursive: true })
    const broken = ['rusak.jpg', 'rusak.png', 'rusak.gif', 'rusak.bmp', 'rusak.webp', 'rusak.avif']
    for (const name of broken) {
      const path = join(root, 'broken', name)
      await writeFile(path, 'ini bukan gambar')
      assert.equal(await files.readDimensions(path), null, `${name} seharusnya null`)
    }
    assert.equal(await files.readDimensions(join(root, 'broken', 'tidak-ada.jpg')), null)
  })

  it('meng-cache hasil per path', async () => {
    const path = join(root, 'cache.jpg')
    await mkdir(root, { recursive: true })
    await writeFile(path, jpeg(111, 222))
    assert.deepEqual(await files.readDimensions(path), { width: 111, height: 222 })

    await writeFile(path, jpeg(333, 444))
    assert.deepEqual(await files.readDimensions(path), { width: 111, height: 222 })
  })
})
