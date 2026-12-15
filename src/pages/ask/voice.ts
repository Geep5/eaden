// Ask EADÉN voice in the browser: hold the microphone to talk, and hear every
// reply. Recording uses MediaRecorder; the recording is transcribed by
// /api/ask/transcribe and the text is sent through the chat form, as if
// typed. Replies are spoken from /api/ask/speech (src/server/AskVoice.ts).

const MIN_HOLD_MS = 350 // a tap, not a hold: nothing to transcribe
const MAX_HOLD_MS = 60_000

export const voiceSupported = () =>
  typeof MediaRecorder !== "undefined" &&
  typeof navigator !== "undefined" &&
  navigator.mediaDevices?.getUserMedia !== undefined

// --- speaking replies --------------------------------------------------------

// One audio element for the page. iOS only lets a page play sound it was
// allowed to by a tap, so the first tap anywhere plays a moment of silence on
// it; after that, replies can play on it when they arrive.
const silence = "/audio/silence.mp3"
let player: HTMLAudioElement | null = null
let unlocked = false

const audio = () => {
  player ??= new Audio()
  return player
}

export const unlockAudio = () => {
  if (unlocked) return
  unlocked = true
  const element = audio()
  element.src = silence
  void element.play().catch(() => {
    unlocked = false
  })
}

export const stopSpeaking = () => {
  if (player !== null && !player.paused) player.pause()
}

// Speaks the conversation's latest reply.
export const speakReply = (conversationId: string) => {
  const element = audio()
  element.src = `/api/ask/speech?conversation=${encodeURIComponent(conversationId)}&t=${Date.now()}`
  void element.play().catch(() => {})
}

// --- hold to talk --------------------------------------------------------------

const recorderType = () =>
  ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((type) => MediaRecorder.isTypeSupported(type)) ?? ""

// Wires the microphone button: hold to record, release to send. The text goes
// into the form's input and the form is submitted, so the page's own chat
// flow sends it. Answers a function that unwires it.
export const holdToTalk = (button: HTMLElement): (() => void) => {
  const form = button.closest("form")
  const input = form?.querySelector("input")
  if (!form || !input) return () => {}
  const placeholder = input.placeholder
  let microphone: MediaStream | null = null
  let recorder: MediaRecorder | null = null
  let chunks: Array<Blob> = []
  let startedAt = 0
  let holding = false
  let limit: ReturnType<typeof setTimeout> | undefined

  const setState = (state: "idle" | "recording" | "sending", hint?: string) => {
    button.dataset.state = state
    button.setAttribute("aria-pressed", String(state === "recording"))
    input.placeholder = hint ?? (state === "recording"
      ? "Listening… release to send"
      : state === "sending"
      ? "Transcribing…"
      : placeholder)
  }

  const release = () => {
    microphone?.getTracks().forEach((track) => track.stop())
    microphone = null
  }

  const send = async (blob: Blob) => {
    setState("sending")
    try {
      const response = await fetch("/api/ask/transcribe", {
        method: "POST",
        headers: { "Content-Type": blob.type || "audio/webm" },
        body: blob
      })
      const text = response.ok ? ((await response.json()) as { text: string }).text : ""
      if (text === "") {
        setState("idle", response.ok ? "Didn't catch that. Hold the mic to talk." : "Voice isn't available right now.")
        return
      }
      setState("idle")
      // As if typed: the page's input handler takes the text, then the form sends it.
      input.value = text
      input.dispatchEvent(new Event("input", { bubbles: true }))
      form.requestSubmit()
    } catch {
      setState("idle", "Voice isn't available right now.")
    }
  }

  const start = async (event: Event) => {
    event.preventDefault()
    if (button.dataset.state === "sending" || holding) return
    holding = true
    unlockAudio()
    stopSpeaking()
    try {
      microphone = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      })
    } catch {
      holding = false
      setState("idle", "Allow the microphone to talk to Ask EADÉN.")
      return
    }
    // Let go while the browser was asking for the microphone: don't record.
    if (!holding) return release()
    const type = recorderType()
    recorder = new MediaRecorder(microphone, type === "" ? undefined : { mimeType: type })
    chunks = []
    recorder.addEventListener("dataavailable", ({ data }) => {
      if (data.size > 0) chunks.push(data)
    })
    recorder.addEventListener("stop", () => {
      const held = Date.now() - startedAt
      const blob = new Blob(chunks, { type: recorder?.mimeType || type || "audio/webm" })
      release()
      recorder = null
      if (held < MIN_HOLD_MS || blob.size === 0) setState("idle", "Hold the mic while you talk.")
      else void send(blob)
    })
    startedAt = Date.now()
    recorder.start()
    setState("recording")
    limit = setTimeout(stop, MAX_HOLD_MS)
  }

  function stop() {
    holding = false
    clearTimeout(limit)
    if (recorder?.state === "recording") recorder.stop()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) void start(event)
  }
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key === " " || event.key === "Enter") stop()
  }
  const onPointerDown = (event: PointerEvent) => {
    button.setPointerCapture(event.pointerId)
    void start(event)
  }
  // A long press would otherwise open the system's menu or select text.
  const onContextMenu = (event: Event) => event.preventDefault()

  setState("idle")
  button.addEventListener("pointerdown", onPointerDown)
  button.addEventListener("pointerup", stop)
  button.addEventListener("pointercancel", stop)
  button.addEventListener("keydown", onKeyDown)
  button.addEventListener("keyup", onKeyUp)
  button.addEventListener("contextmenu", onContextMenu)
  // Any tap on the page (a prompt, Send) also allows replies to play.
  document.addEventListener("pointerdown", unlockAudio)

  return () => {
    stop()
    release()
    button.removeEventListener("pointerdown", onPointerDown)
    button.removeEventListener("pointerup", stop)
    button.removeEventListener("pointercancel", stop)
    button.removeEventListener("keydown", onKeyDown)
    button.removeEventListener("keyup", onKeyUp)
    button.removeEventListener("contextmenu", onContextMenu)
    document.removeEventListener("pointerdown", unlockAudio)
    stopSpeaking()
  }
}
