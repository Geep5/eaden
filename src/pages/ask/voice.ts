// Ask EADÉN voice mode: a full-screen call over WebRTC with OpenAI's live
// voice model, started through /api/ask/voice/session (src/server/AskVoice.ts,
// which keeps the API key and hands questions to the concierge). The overlay
// lives on <body>, outside the page's rendered tree, and removes itself when
// the call ends.

export const voiceSupported = () =>
  typeof RTCPeerConnection !== "undefined" &&
  typeof navigator !== "undefined" &&
  navigator.mediaDevices?.getUserMedia !== undefined

type Phase = "connecting" | "listening" | "checking" | "speaking" | "ended"

const phaseLabel: Readonly<Record<Phase, string>> = {
  connecting: "Connecting…",
  listening: "Listening",
  checking: "Checking…",
  speaking: "Speaking",
  ended: "Call ended"
}

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
) => {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

// Plain `new Promise`: the site's TypeScript target predates
// Promise.withResolvers, and so do some Safari versions it supports.
const waitForIce = (connection: RTCPeerConnection) =>
  new Promise<void>((resolve) => {
    const timeout = setTimeout(resolve, 4000)
    const check = () => {
      if (connection.iceGatheringState !== "complete") return
      clearTimeout(timeout)
      connection.removeEventListener("icegatheringstatechange", check)
      resolve()
    }
    connection.addEventListener("icegatheringstatechange", check)
    check()
  })

// Opens voice mode and starts the call. Returns a function that ends it.
export const startVoice = (): (() => void) => {
  const overlay = element("div", "ask-voice")
  overlay.setAttribute("role", "dialog")
  overlay.setAttribute("aria-modal", "true")
  overlay.setAttribute("aria-label", "Ask EADÉN voice")
  const orb = element("div", "ask-voice-orb")
  orb.setAttribute("aria-hidden", "true")
  const status = element("p", "ask-voice-status", phaseLabel.connecting)
  status.setAttribute("aria-live", "polite")
  const you = element("p", "ask-voice-caption ask-voice-caption-you")
  const assistant = element("p", "ask-voice-caption ask-voice-caption-assistant")
  const note = element(
    "p",
    "ask-voice-note",
    "Voice is transcribed and kept with chats for 90 days. Educational guidance only, not medical advice."
  )
  const end = element("button", "ask-voice-end", "End")
  end.type = "button"
  overlay.append(orb, status, you, assistant, note, end)
  document.body.append(overlay)
  document.documentElement.classList.add("ask-voice-open")
  end.focus()

  const audio = new Audio()
  audio.autoplay = true
  let connection: RTCPeerConnection | null = null
  let channel: RTCDataChannel | null = null
  let microphone: MediaStream | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let ended = false
  let lastSpeaker: "you" | "assistant" | null = null

  const setPhase = (phase: Phase, detail?: string) => {
    overlay.dataset.phase = phase
    status.textContent = detail ?? phaseLabel[phase]
  }

  const teardown = (detail?: string) => {
    if (ended) return
    ended = true
    clearTimeout(timer)
    microphone?.getTracks().forEach((track) => track.stop())
    channel?.close()
    connection?.close()
    audio.srcObject = null
    setPhase("ended", detail)
    end.textContent = "Close"
  }

  const close = () => {
    if (!ended && channel?.readyState === "open") {
      channel.send(JSON.stringify({ type: "session.close" }))
    }
    teardown()
    overlay.remove()
    document.documentElement.classList.remove("ask-voice-open")
    document.removeEventListener("keydown", onKey)
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") close()
  }
  end.addEventListener("click", close)
  document.addEventListener("keydown", onKey)

  const caption = (who: "you" | "assistant", delta: string) => {
    const node = who === "you" ? you : assistant
    if (lastSpeaker !== who) node.textContent = ""
    lastSpeaker = who
    node.textContent += delta
  }

  const onEvent = (event: { type: string; delta?: string; error?: { message?: string } }) => {
    switch (event.type) {
      case "session.started":
        setPhase("listening")
        break
      case "session.input_transcript.delta":
        caption("you", event.delta ?? "")
        setPhase("listening")
        break
      case "session.output_transcript.delta":
        caption("assistant", event.delta ?? "")
        setPhase("speaking")
        break
      case "session.delegation.created":
        setPhase("checking")
        break
      case "error":
        if (event.error?.message !== undefined) console.warn("Ask EADÉN voice:", event.error.message)
        break
      case "session.closed":
        teardown()
        break
    }
  }

  void (async () => {
    try {
      const peer = new RTCPeerConnection()
      connection = peer
      peer.addEventListener("connectionstatechange", () => {
        if (peer.connectionState === "failed") teardown("The call dropped. Tap Close and try again.")
      })
      peer.addEventListener("track", (event) => {
        audio.srcObject = new MediaStream([event.track])
        void audio.play().catch(() => {})
      })
      microphone = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      })
      if (ended) return teardown()
      for (const track of microphone.getAudioTracks()) peer.addTrack(track, microphone)
      channel = peer.createDataChannel("oai-events")
      channel.addEventListener("message", ({ data }) => onEvent(JSON.parse(String(data))))
      channel.addEventListener("close", () => teardown())
      await peer.setLocalDescription(await peer.createOffer())
      await waitForIce(peer)
      const response = await fetch("/api/ask/voice/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sdp: peer.localDescription?.sdp ?? "" })
      })
      if (!response.ok) {
        return teardown(response.status === 429 ? await response.text() : "Voice isn't available right now. You can keep typing.")
      }
      const answer = await response.json() as { sdp: string; maxMinutes: number }
      if (ended) return
      await peer.setRemoteDescription({ type: "answer", sdp: answer.sdp })
      timer = setTimeout(() => teardown("Time's up for this call. You can start another or keep typing."), answer.maxMinutes * 60_000)
    } catch (error) {
      teardown(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Microphone access is off. Allow it in your browser settings to talk."
          : "Voice couldn't start. You can keep typing."
      )
    }
  })()

  return close
}
