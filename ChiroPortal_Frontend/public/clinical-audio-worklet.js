class ClinicalAudioProcessor extends AudioWorkletProcessor {
  constructor() { super(); this.samples = new Float32Array(4096); this.used = 0 }
  process(inputs) {
    const channels = inputs[0]
    if (!channels?.length) return true
    for (let i = 0; i < channels[0].length; i++) {
      let sample = 0
      for (const channel of channels) sample += channel[i] / channels.length
      this.samples[this.used++] = sample
      if (this.used === this.samples.length) {
        this.port.postMessage(this.samples.buffer, [this.samples.buffer])
        this.samples = new Float32Array(4096); this.used = 0
      }
    }
    return true
  }
}
registerProcessor('clinical-audio', ClinicalAudioProcessor)
