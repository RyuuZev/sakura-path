import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { loadMainModule, makeTempDir } from './support/load.mjs'

let files
let root

before(async () => {
  files = await loadMainModule('files')
  root = await makeTempDir('photo-sorter-files-')
})

after(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('scanFolder', () => {
  it('mengurutkan alami, hanya file gambar, subfolder diabaikan', async () => {
    const dir = join(root, 'scan')
    await mkdir(join(dir, 'sub'), { recursive: true })
    const names = ['foto10.jpg', 'foto2.jpg', 'Foto1.JPG', 'anim.gif', 'catatan.txt', '.DS_Store']
    for (const name of names) await writeFile(join(dir, name), 'x')
    await mkdir(join(dir, 'album.jpg'), { recursive: true })

    const result = await files.scanFolder(dir)
    assert.deepEqual(
      result.map((photo) => photo.name),
      ['anim.gif', 'Foto1.JPG', 'foto2.jpg', 'foto10.jpg']
    )
    assert.ok(result.every((photo) => photo.size > 0 && photo.mtime > 0))
    assert.equal(result.find((photo) => photo.name === 'Foto1.JPG').ext, '.jpg')
    assert.ok(result.every((photo) => photo.path.startsWith(dir)))
  })

  it('menolak folder yang tidak ada', async () => {
    await assert.rejects(() => files.scanFolder(join(root, 'tidak-ada')))
  })
})

describe('movePhoto', () => {
  it('memindahkan file ke folder tujuan dan membuat folder jika belum ada', async () => {
    const dir = join(root, 'move-basic')
    const src = join(dir, 'src')
    await mkdir(src, { recursive: true })
    const from = join(src, 'foto.jpg')
    const toDir = join(dir, 'target', 'nested')
    await writeFile(from, 'data')

    const outcome = await files.movePhoto(from, toDir)
    assert.equal(outcome.ok, true)
    assert.equal(outcome.path, join(toDir, 'foto.jpg'))
    assert.deepEqual(await readdir(src), [])
    assert.deepEqual(await readdir(toDir), ['foto.jpg'])
  })

  it('memberi nama bentrok "foto (1).jpg", "foto (2).jpg"', async () => {
    const dir = join(root, 'move-conflict')
    const src = join(dir, 'src')
    const dst = join(dir, 'dst')
    await mkdir(src, { recursive: true })
    await mkdir(dst, { recursive: true })
    await writeFile(join(dst, 'foto.jpg'), 'lama')

    await writeFile(join(src, 'foto.jpg'), 'baru-1')
    const first = await files.movePhoto(join(src, 'foto.jpg'), dst)
    assert.equal(first.ok, true)
    assert.equal(first.path, join(dst, 'foto (1).jpg'))

    await writeFile(join(src, 'foto.jpg'), 'baru-2')
    const second = await files.movePhoto(join(src, 'foto.jpg'), dst)
    assert.equal(second.ok, true)
    assert.equal(second.path, join(dst, 'foto (2).jpg'))

    const names = (await readdir(dst)).sort()
    assert.deepEqual(names, ['foto (1).jpg', 'foto (2).jpg', 'foto.jpg'])
  })

  it('menolak tujuan yang sama dengan folder sumber', async () => {
    const dir = join(root, 'move-same')
    await mkdir(dir, { recursive: true })
    const file = join(dir, 'foto.jpg')
    await writeFile(file, 'x')

    const outcome = await files.movePhoto(file, dir)
    assert.equal(outcome.ok, false)
    assert.match(outcome.reason, /sudah berada di folder tujuan/i)
  })

  it('menolak sumber yang hilang', async () => {
    const outcome = await files.movePhoto(join(root, 'entah', 'hilang.jpg'), join(root, 'x'))
    assert.equal(outcome.ok, false)
    assert.match(outcome.reason, /tidak ditemukan/i)
  })
})

describe('renameTargetFolder', () => {
  it('mengganti nama folder dan mengembalikan path baru', async () => {
    const dir = join(root, 'rename-ok')
    const target = join(dir, 'lama')
    await mkdir(target, { recursive: true })

    const outcome = await files.renameTargetFolder(target, '  Baru  ')
    assert.equal(outcome.ok, true)
    assert.equal(outcome.path, join(dir, 'Baru'))
    assert.deepEqual(await readdir(dir), ['Baru'])
  })

  it('menolak karakter terlarang, nama kosong, dan nama reserved Windows', async () => {
    const dir = join(root, 'rename-invalid')
    const target = join(dir, 'folder')
    await mkdir(target, { recursive: true })

    for (const bad of ['a<b', 'a/b', 'a:b', 'a?b', 'a*b', 'a|b', 'a"b', '..\\x']) {
      const outcome = await files.renameTargetFolder(target, bad)
      assert.equal(outcome.ok, false, `seharusnya ditolak: ${bad}`)
    }

    const empty = await files.renameTargetFolder(target, '   ')
    assert.equal(empty.ok, false)

    // Input di-trim lebih dulu, jadi spasi di akhir tidak pernah lolos ke validasi.
    for (const reserved of ['CON', 'nul', 'COM1', 'folder.']) {
      const outcome = await files.renameTargetFolder(target, reserved)
      assert.equal(outcome.ok, false, `seharusnya ditolak: ${reserved}`)
    }
  })

  it('menolak jika nama baru sudah dipakai folder lain', async () => {
    const dir = join(root, 'rename-conflict')
    const target = join(dir, 'satu')
    await mkdir(join(dir, 'dua'), { recursive: true })
    await mkdir(target, { recursive: true })

    const outcome = await files.renameTargetFolder(target, 'dua')
    assert.equal(outcome.ok, false)
    assert.match(outcome.reason, /Sudah ada folder/)
  })

  it('mengembalikan path yang sama jika nama tidak berubah (case-insensitive)', async () => {
    const dir = join(root, 'rename-same')
    const target = join(dir, 'Liburan')
    await mkdir(target, { recursive: true })

    const outcome = await files.renameTargetFolder(target, 'Liburan')
    assert.equal(outcome.ok, true)
    assert.equal(outcome.path, target)
  })
})

describe('hashFiles', () => {
  it('menghitung sha1 tiap file dan melaporkan progres berurutan', async () => {
    const dir = join(root, 'hash')
    await mkdir(dir, { recursive: true })
    const samples = [
      ['a.jpg', 'alpha'],
      ['b.jpg', 'beta'],
      ['c.jpg', 'gamma']
    ]
    for (const [name, content] of samples) await writeFile(join(dir, name), content)

    const paths = samples.map(([name]) => join(dir, name))
    const missing = join(dir, 'hilang.jpg')
    const progress = []
    const result = await files.hashFiles([...paths, missing], (path, done, total) => {
      progress.push({ path, done, total })
    })

    for (const [name, content] of samples) {
      const expected = createHash('sha1').update(content).digest('hex')
      assert.equal(result[join(dir, name)], expected)
    }
    assert.equal(result[missing], '')
    assert.equal(progress.length, 4)
    assert.deepEqual(
      progress.map((entry) => entry.done).sort((a, b) => a - b),
      [1, 2, 3, 4]
    )
    assert.ok(progress.every((entry) => entry.total === 4))
  })
})
