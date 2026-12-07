import { useEffect, useRef, useState } from 'react'

export function audioFileName(type = '') {
  const extension = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : 'webm'
  return 'Clinical-recording.' + extension
}

export function useClinicalRecorder({ onBeforeStart, onFinished }) {
  const [phase, setPhase] = useState('idle'), [seconds, setSeconds] = useState(0), [level, setLevel] = useState(0), [error, setError] = useState(''), [audioUrl, setAudioUrl] = useState(null)
  const [audioName, setAudioName] = useState('Clinical-recording.webm')
  const state = useRef({}), callbacks = useRef({ onBeforeStart, onFinished }), mounted = useRef(true)
  useEffect(() => { callbacks.current = { onBeforeStart, onFinished } }, [onBeforeStart, onFinished])
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl) }, [audioUrl])
  async function start(deviceId, secondDeviceId) {
    setError(''); setPhase('preparing')
    const s = { streams: [], sources: [], totalSamples: 0, chunks: [], paused: false, started: false, recordingId: crypto.randomUUID() }; state.current = s
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) throw new Error('Recording needs a supported browser on localhost or HTTPS.')
      await callbacks.current.onBeforeStart()
      const devices = [...new Set([deviceId || 'default', secondDeviceId].filter(Boolean))]
      for (const id of devices) s.streams.push(await navigator.mediaDevices.getUserMedia({ audio: { ...(id !== 'default' ? { deviceId: { exact: id } } : {}), echoCancellation: true, noiseSuppression: true }, video: false }))
      s.context = new AudioContext(); await s.context.resume(); s.rate = s.context.sampleRate
      const mix = s.context.createGain(); mix.gain.value = 1 / Math.sqrt(s.streams.length)
      for (const stream of s.streams) { const source = s.context.createMediaStreamSource(stream); source.connect(mix); s.sources.push(source) }
      s.destination = s.context.createMediaStreamDestination(); mix.connect(s.destination)
      await s.context.audioWorklet.addModule('/clinical-audio-worklet.js')
      s.worklet = new AudioWorkletNode(s.context, 'clinical-audio'); mix.connect(s.worklet)
      const silent = s.context.createGain(); silent.gain.value = 0; s.worklet.connect(silent); silent.connect(s.context.destination)
      s.worklet.port.onmessage = event => {
        if (s.paused || !s.started) return
        const samples = new Float32Array(event.data); s.totalSamples += samples.length
        if (mounted.current) { setSeconds(s.totalSamples / s.rate); setLevel(Math.min(1, Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length) * 6)) }
      }
      const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type))
      s.recorder = new MediaRecorder(s.destination.stream, mime ? { mimeType: mime } : undefined)
      s.recorder.ondataavailable = event => { if (event.data.size) s.chunks.push(event.data) }
      s.stopped = new Promise(resolve => { s.recorder.onstop = resolve })
      s.recorder.start(1000); s.started = true; setSeconds(0); setPhase('recording')
    } catch (e) {
      s.streams.forEach(stream => stream.getTracks().forEach(track => track.stop())); await s.context?.close().catch(() => {})
      setError(e.name === 'NotAllowedError' ? 'Microphone access was not granted. Allow the selected microphone in your browser and try again.' : e.message); setPhase('idle')
    }
  }
  function pause() { const s = state.current; if (s.recorder?.state === 'recording') { s.paused = true; s.recorder.pause(); setPhase('paused'); setLevel(0) } }
  function resume() { const s = state.current; if (s.recorder?.state === 'paused') { s.paused = false; s.recorder.resume(); setPhase('recording') } }
  async function stop() {
    const s = state.current
    if (!s.started || s.finishing) return
    s.finishing = true; s.started = false; if (mounted.current) setPhase('saving')
    try {
      if (s.recorder.state !== 'inactive') s.recorder.stop()
      await s.stopped
      const blob = new Blob(s.chunks, { type: s.recorder.mimeType })
      s.blob = blob; s.duration = s.totalSamples / s.rate
      if (mounted.current) { setAudioUrl(URL.createObjectURL(blob)); setAudioName(audioFileName(blob.type)) }
      // Playback and download are ready before the upload completes.
      s.streams.forEach(stream => stream.getTracks().forEach(track => track.stop()))
      s.sources.forEach(source => source.disconnect()); s.worklet?.disconnect()
      await s.context?.close().catch(() => {})
      await callbacks.current.onFinished(blob, s.duration, s.recordingId)
      if (mounted.current) { setPhase('saved'); setLevel(0) }
    } catch (e) { if (mounted.current) { setError(e.message + ' Your recording remains available for download and retry in this tab.'); setPhase('unsaved') } }
    finally { s.streams.forEach(stream => stream.getTracks().forEach(track => track.stop())); s.sources.forEach(source => source.disconnect()); s.worklet?.disconnect(); if (s.context?.state !== 'closed') await s.context?.close().catch(() => {}) }
  }
  async function retry() {
    const s = state.current
    if (!s.blob) return
    setPhase('saving'); setError('')
    try { await callbacks.current.onFinished(s.blob, s.duration, s.recordingId); setPhase('saved') } catch (e) { setError(e.message); setPhase('unsaved') }
  }
  useEffect(() => {
    if (!['preparing', 'recording', 'paused', 'saving', 'unsaved'].includes(phase)) return
    const warn = event => { event.preventDefault(); event.returnValue = '' }
    const navigation = event => {
      if (!event.target.closest('a[href]') || event.target.closest('.audio-player')) return
      if (phase === 'unsaved' && window.confirm('This recording is not saved to the clinic server. Download it before leaving. Leave this recording?')) return
      event.preventDefault(); event.stopPropagation()
      setError('Stop the recording and save or download it before leaving this patient.')
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', navigation, true)
    return () => { window.removeEventListener('beforeunload', warn); document.removeEventListener('click', navigation, true) }
  }, [phase])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; const s = state.current; if (s.started) stop() } }, [])
  return { phase, seconds, level, error, audioUrl, audioName, start, pause, resume, stop, retry }
}
