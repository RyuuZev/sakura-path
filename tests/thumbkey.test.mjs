import assert from 'node:assert/strict'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { loadMainModule, loadSharedModule, makeTempDir } from './support/load.mjs'

let thumbs
let shared
let userData
let root

before(async () => {
  userData = await makeTempDir('photo-sorter-userdata-')
  process.env.PHOTO_SORTER_TEST_USERDATA = userData
  thumbs = await loadMainModule('thumbnails')
  shared = await loadSharedModule('types')
  root = join(userData, 'thumbs')
})

after(async () => {
  await rm(userData, { recursive: true, force: true })
  delete process.env.PHOTO_SORTER_TEST_USERDATA
})

describe('thumbFileName', () => {
  it('deterministik dan berformat <20hex>-<bucket>.jpg', () => {
    const key = thumbs.thumbFileName('C:\\foto\\a.jpg', 1700000000123, 4096, 'grid')
    assert.match(key, /^[0-9a-f]{20}-grid\.jpg$/)
    assert.equal(key, thumbs.thumbFileName('C:\\foto\\a.jpg', 1700000000123, 4096, 'grid'))
    assert.equal(thumbs.thumbFileName('C:\\foto\\a.jpg', 1700000000123.4, 4096, 'grid'), key)
  })

  it('berubah saat path, mtime, size, atau bucket berbeda', () => {
    const base = thumbs.thumbFileName('C:\\foto\\a.jpg', 1000, 100, 'grid')
    assert.notEqual(thumbs.thumbFileName('C:\\foto\\b.jpg', 1000, 100, 'grid'), base)
    assert.notEqual(thumbs.thumbFileName('C:\\foto\\a.jpg', 2000, 100, 'grid'), base)
    assert.notEqual(thumbs.thumbFileName('C:\\foto\\a.jpg', 1000, 200, 'grid'), base)
    assert.notEqual(thumbs.thumbFileName('C:\\foto\\a.jpg', 1000, 100, 'strip'), base)
    assert.notEqual(thumbs.thumbFileName('C:\\foto\\a.jpg', 1000, 100, 'preview'), base)
  })
})

describe('thumbsDir', () => {
  it('berada di bawah userData/thumbs', () => {
    assert.equal(thumbs.thumbsDir(), join(userData, 'thumbs'))
  })
})

describe('stats dan clear cache', () => {
  it('menghitung .jpg lalu membersihkan semuanya', async () => {
    assert.deepEqual(await thumbs.thumbsStats(), { files: 0, bytes: 0 })

    await mkdir(root, { recursive: true })
    await writeFile(join(root, 'a-grid.jpg'), Buffer.alloc(10))
    await writeFile(join(root, 'b-strip.jpg'), Buffer.alloc(25))
    await writeFile(join(root, 'sementara.tmp'), Buffer.alloc(3))

    assert.deepEqual(await thumbs.thumbsStats(), { files: 2, bytes: 35 })

    const cleared = await thumbs.clearThumbs()
    assert.deepEqual(cleared, { files: 3, bytes: 38 })
    assert.deepEqual(await readdir(root), [])
    assert.deepEqual(await thumbs.thumbsStats(), { files: 0, bytes: 0 })
  })
})

describe('startPrepare', () => {
  it('langsung memanggil onDone saat daftar kosong', () => {
    let done = 0
    thumbs.startPrepare([], ['strip'], () => {}, () => {
      done += 1
    })
    assert.equal(done, 1)
  })
})

describe('thumbUrl / photoUrl', () => {
  it('base64url tanpa padding dan bisa dikembalikan ke path asal', () => {
    const path = 'C:\\Foto Liburan\\pantai (1).jpg'
    const url = shared.thumbUrl(path, 'preview')
    assert.ok(url.startsWith('thumb://img/preview/'))
    const segment = url.slice('thumb://img/preview/'.length)
    assert.match(segment, /^[A-Za-z0-9_-]+$/)
    const decoded = Buffer.from(segment.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
    assert.equal(decoded, path)

    const photo = shared.photoUrl(path)
    assert.ok(photo.startsWith('photo://img/'))
    assert.equal(photo.slice('photo://img/'.length), segment)
  })

  it('THUMB_SIZES sesuai bucket yang disepakati', () => {
    assert.deepEqual(shared.THUMB_SIZES, { strip: 256, grid: 512, preview: 2560 })
  })

  it('isImageFile mengenali ekstensi gambar (case-insensitive)', () => {
    for (const name of ['a.jpg', 'b.JPEG', 'c.png', 'd.webp', 'e.gif', 'f.bmp', 'g.avif']) {
      assert.equal(shared.isImageFile(name), true, name)
    }
    for (const name of ['a.txt', 'b.heic', 'c.mp4', 'jpg']) {
      assert.equal(shared.isImageFile(name), false, name)
    }
  })
})
