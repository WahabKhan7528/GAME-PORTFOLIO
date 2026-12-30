import type { SessionEvent } from './sim/session'

/** Every sound is made here from a few oscillators and noise; there are no files. Starts only after the visitor has pressed Play */
export class Sound {
  on: boolean
  private context: AudioContext | null = null
  private out: GainNode | null = null
  private noise: AudioBuffer | null = null
  private missing = false

  constructor(on: boolean) {
    this.on = on
  }

  /** Call from a click or key press, or the browser keeps it silent */
  wake() {
    if (!this.on || this.missing) return
    try {
      if (!this.context) {
        this.context = new AudioContext()
        this.out = new GainNode(this.context, { gain: 0.32 })
        this.out.connect(this.context.destination)
        this.noise = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate)
        const data = this.noise.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      }
      void this.context.resume()
    } catch {
      // No sound on this device. The switch still works, it just changes nothing
      this.missing = true
    }
  }
  set(on: boolean) {
    this.on = on
    if (on) this.wake()
    else void this.context?.suspend()
  }
  rest() {
    void this.context?.suspend()
  }
  destroy() {
    void this.context?.close()
    this.context = null
  }

  private tone(from: number, to: number, seconds: number, volume: number, type: OscillatorType = 'sine', delay = 0) {
    const { context, out } = this
    if (!context || !out) return
    const at = context.currentTime + delay
    const voice = new OscillatorNode(context, { type, frequency: from })
    voice.frequency.exponentialRampToValueAtTime(to, at + seconds)
    this.shape(voice, at, seconds, volume)
  }
  private hiss(from: number, to: number, seconds: number, volume: number) {
    const { context, out, noise } = this
    if (!context || !out || !noise) return
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true })
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: from, Q: 1.2 })
    filter.frequency.exponentialRampToValueAtTime(to, context.currentTime + seconds)
    source.connect(filter)
    this.shape(source, context.currentTime, seconds, volume, filter)
  }
  private shape(source: AudioScheduledSourceNode, at: number, seconds: number, volume: number, last: AudioNode = source) {
    const gain = new GainNode(this.context!, { gain: 0 })
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds)
    last.connect(gain).connect(this.out!)
    source.start(at)
    source.stop(at + seconds + 0.02)
  }

  step() {
    if (this.on) this.hiss(420, 240, 0.05, 0.09)
  }

  play(event: SessionEvent) {
    if (!this.on || !this.context) return
    switch (event) {
      case 'plate-down':
        this.tone(190, 92, 0.13, 0.6, 'triangle')
        return this.hiss(1800, 700, 0.05, 0.2)
      case 'plate-up':
        return this.tone(110, 170, 0.1, 0.3, 'triangle')
      case 'door-open':
        return this.hiss(300, 1100, 0.24, 0.35)
      case 'door-shut':
        this.hiss(900, 260, 0.2, 0.3)
        return this.tone(84, 60, 0.16, 0.5, 'triangle', 0.1)
      case 'record':
        return this.tone(660, 660, 0.12, 0.3)
      case 'rewind':
        this.hiss(400, 3200, 0.5, 0.22)
        return this.tone(180, 720, 0.5, 0.14, 'sawtooth')
      case 'noticed':
        return this.tone(520, 780, 0.16, 0.3, 'square')
      case 'erased':
        return this.tone(700, 90, 0.35, 0.3, 'square')
      case 'caught':
        this.tone(320, 70, 0.5, 0.4, 'sawtooth')
        return
      case 'full':
      case 'cancel':
      case 'lost':
        return this.tone(200, 150, 0.14, 0.35, 'square')
      case 'done':
        for (const [i, note] of [392, 494, 587, 784].entries()) this.tone(note, note, 0.5, 0.26, 'triangle', i * 0.09)
    }
  }
}
