// Tiny bridge so the page (chapters, transcript, shortcuts) can steer whichever
// player is currently mounted — the YouTube embed or the demo <video> deck.
let ctl = null

export const playerBus = {
  register(c) {
    ctl = c
    return () => {
      if (ctl === c) ctl = null
    }
  },
  seek(seconds) {
    ctl?.seek?.(seconds)
  },
  pause() {
    ctl?.pause?.()
  },
  time: () => ctl?.time?.() ?? 0,
}
