// Stub Electron minimal agar modul main bisa diuji tanpa GUI.
const os = require('node:os')
const path = require('node:path')

const userData =
  process.env.PHOTO_SORTER_TEST_USERDATA || path.join(os.tmpdir(), 'photo-sorter-test-userdata')

function emptyImage() {
  return {
    isEmpty: () => true,
    getSize: () => ({ width: 0, height: 0 }),
    resize: () => emptyImage(),
    toJPEG: () => Buffer.alloc(0)
  }
}

const nativeImage = {
  createFromPath: () => emptyImage(),
  createThumbnailFromPath: async () => emptyImage()
}

const app = {
  getPath: (name) => (name === 'userData' ? userData : os.tmpdir())
}

module.exports = { app, nativeImage }
