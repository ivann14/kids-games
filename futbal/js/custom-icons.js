// The player's own pictures of the heroes. They stay in the storage of this browser only.
globalThis.Game ??= {}
;(() => {
  'use strict'

  const STORAGE_PREFIX = 'superheroes-football-icon-'
  const ICON_SIZE = 256
  const icons = new Map()

  function getCustomIcon(heroId) {
    return icons.get(heroId) ?? null
  }

  /** Loads the saved pictures. A picture that the browser cannot read is ignored. */
  async function loadCustomIcons(heroIds) {
    await Promise.all(
      heroIds.map(async (heroId) => {
        try {
          const saved = localStorage.getItem(STORAGE_PREFIX + heroId)
          if (saved) icons.set(heroId, await loadImage(saved))
        } catch {
          // The game then shows the original drawing.
        }
      }),
    )
  }

  /**
   * Sets the picture of the hero from a file. Throws when the file is not a picture that the browser can read.
   * Returns `false` when the picture works now, but the browser cannot save it.
   */
  async function setCustomIcon(heroId, file) {
    const url = URL.createObjectURL(file)
    let icon
    try {
      icon = cropToSquare(await loadImage(url))
    } finally {
      URL.revokeObjectURL(url)
    }
    icons.set(heroId, icon)
    try {
      localStorage.setItem(STORAGE_PREFIX + heroId, icon.toDataURL('image/png'))
      return true
    } catch {
      return false
    }
  }

  function removeCustomIcon(heroId) {
    icons.delete(heroId)
    try {
      localStorage.removeItem(STORAGE_PREFIX + heroId)
    } catch {
      // Without storage there is no saved picture to remove.
    }
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('The browser cannot read the picture.'))
      image.src = url
    })
  }

  // A small square copy keeps the storage and the drawing fast, also for a large photo.
  function cropToSquare(image) {
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    if (side === 0) throw new Error('The picture has no size.')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = ICON_SIZE
    const left = (image.naturalWidth - side) / 2
    const top = (image.naturalHeight - side) / 2
    canvas.getContext('2d').drawImage(image, left, top, side, side, 0, 0, ICON_SIZE, ICON_SIZE)
    return canvas
  }

  Object.assign(Game, { getCustomIcon, loadCustomIcons, setCustomIcon, removeCustomIcon })
})()
