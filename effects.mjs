const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

export function createEffects(canvas) {
  const context = canvas.getContext('2d')
  let frame
  function stop() {
    cancelAnimationFrame(frame)
    context?.clearRect(0, 0, canvas.width, canvas.height)
  }

  function play(cells, move, phase) {
    stop()
    if (!context || reducedMotion.matches || (!move.pairs.length && !move.lines.length)) return
    const box = canvas.getBoundingClientRect()
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = box.width * ratio
    canvas.height = box.height * ratio
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    const points = cells.map(cell => {
      const rect = cell.getBoundingClientRect()
      return [rect.left - box.left + rect.width / 2, rect.top - box.top + rect.height / 2]
    })
    const centers = move.pairs.map(pair => points[pair.op])
    if (!centers.length) centers.push(...move.lines.map(line => points[line[3]]))
    const sparks = phase === 'blast' ? [...move.removed].filter(index => move.filled[index]).flatMap(index =>
      Array.from({ length: 5 }, (_, id) => {
        const angle = Math.random() * Math.PI * 2
        const speed = 16 + Math.random() * 58
        return { origin: points[index], vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, gold: id % 2 }
      })) : []
    const start = performance.now()
    const duration = phase === 'connect' ? 330 : 490

    function draw(now) {
      const t = Math.min(1, (now - start) / duration)
      context.clearRect(0, 0, box.width, box.height)
      context.globalAlpha = 1 - t
      if (phase === 'connect') {
        context.lineWidth = 2.5
        context.strokeStyle = '#d1ffff'
        context.shadowBlur = 12
        context.shadowColor = '#55e7f5'
        for (const pair of move.pairs) {
          const [x, y] = points[pair.op]
          const [a, b] = points[pair.result]
          context.beginPath()
          context.moveTo(x, y)
          for (let step = 1; step < 7; step++) {
            const jitter = (Math.random() - .5) * 13
            context.lineTo(x + (a - x) * step / 7 + (x === a ? jitter : 0), y + (b - y) * step / 7 + (y === b ? jitter : 0))
          }
          context.lineTo(a, b)
          context.stroke()
        }
      } else {
        const spacing = points[1][0] - points[0][0]
        context.strokeStyle = '#ffd37f'
        context.lineWidth = 4 * (1 - t) + 1
        context.shadowBlur = 13
        context.shadowColor = '#ff714d'
        for (const [x, y] of centers) {
          context.beginPath()
          context.arc(x, y, 4 + spacing * (.77 + move.tier * .58) * t, 0, Math.PI * 2)
          context.stroke()
        }
        if (move.tier === 2) {
          context.strokeStyle = '#b2ffff'
          for (const [x, y] of centers) {
            context.beginPath()
            context.moveTo(0, y)
            context.lineTo(box.width, y)
            context.moveTo(x, 0)
            context.lineTo(x, box.height)
            context.stroke()
          }
        }
        context.shadowBlur = 0
        for (const spark of sparks) {
          const [x, y] = spark.origin
          context.fillStyle = spark.gold ? '#ffc76c' : '#92efff'
          context.fillRect(x + spark.vx * t, y + spark.vy * t + 24 * t * t, 3 * (1 - t) + 1, 2)
        }
      }
      context.shadowBlur = 0
      context.globalAlpha = 1
      if (t < 1) frame = requestAnimationFrame(draw)
      else stop()
    }
    frame = requestAnimationFrame(draw)
  }
  return { play, stop }
}

export function createAudio() {
  let audio
  return function play(kind) {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext
    if (!Audio) return
    try {
      audio ??= new Audio()
      if (audio.state === 'suspended') audio.resume().catch(() => {})
      const now = audio.currentTime
      const notes = kind === 'blast' ? [260, 390, 520, 195] : kind === 'line' ? [320, 460, 620] : [190]
      notes.forEach((frequency, index) => {
        const time = now + index * .055
        const tone = audio.createOscillator()
        const gain = audio.createGain()
        tone.type = kind === 'blast' && index === notes.length - 1 ? 'triangle' : 'sine'
        tone.frequency.setValueAtTime(frequency, time)
        gain.gain.setValueAtTime(.001, time)
        gain.gain.exponentialRampToValueAtTime(.10, time + .009)
        gain.gain.exponentialRampToValueAtTime(.001, time + .15)
        tone.connect(gain).connect(audio.destination)
        tone.start(time)
        tone.stop(time + .16)
      })
    } catch {
      // The game remains playable when the browser cannot initialize audio.
    }
  }
}
