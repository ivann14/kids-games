'use strict'

let audio = null
let soundOn = true

/** Prepares the sound. Call it in a click or key handler, because Safari permits sound only there. */
function unlockSound() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') audio.resume()
  } catch {
    // The game must also operate in a browser without Web Audio.
  }
}

/** Plays a short sound effect. */
function playSound(name) {
  if (!soundOn || audio?.state !== 'running') return
  for (const note of SOUNDS[name]) playNote(note)
}

/** Changes the sound setting and returns the new value. */
function toggleSound() {
  soundOn = !soundOn
  unlockSound()
  return soundOn
}

// Each note: [start in seconds, start frequency, end frequency, length in seconds]
const SOUNDS = {
  jump: [[0, 320, 640, 0.18]],
  carrot: [[0, 880, 880, 0.07], [0.07, 1320, 1320, 0.12]],
  hit: [[0, 260, 90, 0.3]],
  pet: [[0, 523, 523, 0.12], [0.12, 659, 659, 0.12], [0.24, 784, 784, 0.12], [0.36, 1047, 1047, 0.3]],
  win: [[0, 523, 523, 0.15], [0.15, 523, 523, 0.1], [0.28, 784, 784, 0.2], [0.5, 659, 659, 0.15], [0.66, 784, 784, 0.15], [0.82, 1047, 1047, 0.6]],
}

function playNote([start, from, to, length]) {
  const begin = audio.currentTime + start
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  oscillator.type = 'triangle'
  oscillator.frequency.setValueAtTime(from, begin)
  oscillator.frequency.exponentialRampToValueAtTime(to, begin + length)
  gain.gain.setValueAtTime(0.16, begin)
  gain.gain.exponentialRampToValueAtTime(0.001, begin + length)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start(begin)
  oscillator.stop(begin + length)
}
