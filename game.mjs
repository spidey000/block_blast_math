import { SIZE, LEVELS, BLASTS, indexOf, canPlace, hasMove, generateTray, resolveMove, recordPractice, newBoard, firstTray } from './engine.mjs'
import { createEffects, createAudio } from './effects.mjs'

const $ = id => document.getElementById(id)
const saveKey = 'block-blast-math-v1'
const initialCopy = 'Arrastra una pieza o selecciónala y toca el tablero.'
const coordinate = index => [index % SIZE, Math.floor(index / SIZE)]
const scoreText = score => new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(score)
const formatNumber = score => scoreText(score).replace(/^(\d)(\d{3})$/, '$1.$2')
const effects = createEffects($('effects'))
const soundEffect = createAudio()
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')

function load() {
  try {
    return JSON.parse(localStorage.getItem(saveKey)) ?? {}
  } catch {
    return {}
  }
}

const saved = load()
const records = saved.records ?? {}
const progress = saved.progress ?? { topics: {}, review: {} }
const hintPreferences = saved.hints ?? {}
let muted = saved.muted ?? true
let game = saved.game && Object.hasOwn(LEVELS, saved.game.level) ? saved.game : makeGame('advanced')
let demo = null
let selection = null
let cursor = null
let focusIndex = 0
let gesture = null
let suppressClick = false
let busy = false
let pendingLevel
let rewardTimer

function makeGame(level, isDemo = false) {
  return { level, board: newBoard(level, isDemo), tray: firstTray(level, isDemo), score: isDemo ? 1250 : 0, streak: 0, turns: 0, deal: 1, ended: false }
}
function persist() {
  try {
    localStorage.setItem(saveKey, JSON.stringify({ game, records, progress, hints: hintPreferences, muted }))
  } catch {
    // The current session works even when browser storage is unavailable.
  }
}

const current = () => demo?.game ?? game
const numberOfPieces = () => current().tray.filter(Boolean).length
const canPlay = () => !busy && !demo && !game.ended
const hintsEnabled = () => hintPreferences[current().level] ?? LEVELS[current().level].hints

$('board').style.setProperty('--board-size', SIZE)

const cells = Array.from({ length: SIZE * SIZE }, (_, index) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'tile cell'
  button.tabIndex = index === 0 ? 0 : -1
  button.dataset.index = index
  $('board').append(button)
  return button
})

function describe(tile) {
  if (!tile) return 'Vacía'
  if (tile.kind === 'operation') return `Operación ${tile.full}`
  if (tile.kind === 'result') return `Resultado ${tile.value}`
  return 'Bloque normal'
}

function paintTile(el, tile, base) {
  const label = tile?.label ?? ''
  el.className = [base, tile?.color ?? tile?.kind, label.length >= 5 ? 'small-label' : ''].filter(Boolean).join(' ')
  el.textContent = label
}

function renderBoard(board = current().board) {
  cells.forEach((cell, index) => {
    const [x, y] = coordinate(index)
    const tile = board[index]
    paintTile(cell, tile, 'tile cell')
    cell.setAttribute('aria-label', `Fila ${y + 1}, columna ${x + 1}. ${describe(tile)}`)
    cell.title = tile?.kind === 'operation' ? tile.full : ''
  })
  renderSelection()
}

function renderTray() {
  const fragment = document.createDocumentFragment()
  current().tray.forEach((piece, index) => {
    if (!piece) {
      const placeholder = document.createElement('div')
      placeholder.className = 'empty-piece'
      placeholder.textContent = '·'
      placeholder.setAttribute('aria-label', `Ranura ${index + 1} vacía`)
      fragment.append(placeholder)
      return
    }
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'piece'
    button.dataset.piece = index
    const maths = piece.filter(cell => cell.tile.kind !== 'normal').map(cell => describe(cell.tile))
    button.setAttribute('aria-label', `Pieza ${index + 1}, ${piece.length} bloques${maths.length ? '. ' + maths.join('. ') : ''}`)
    button.setAttribute('aria-pressed', String(selection === index))
    button.disabled = Boolean(demo) || current().ended
    const grid = document.createElement('span')
    grid.className = 'piece-grid'
    grid.setAttribute('aria-hidden', 'true')
    grid.style.setProperty('--columns', 1 + Math.max(...piece.map(cell => cell.x)))
    grid.style.setProperty('--rows', 1 + Math.max(...piece.map(cell => cell.y)))
    for (const { x, y, tile } of piece) {
      const shape = document.createElement('span')
      paintTile(shape, tile, 'tile')
      shape.style.gridArea = `${y + 1} / ${x + 1}`
      grid.append(shape)
    }
    button.append(grid)
    fragment.append(button)
  })
  $('tray').replaceChildren(fragment)
  $('trayCount').textContent = `${numberOfPieces()} de 3`
}

function renderSelection() {
  const active = demo ? demo.step === 1 : selection !== null && !busy
  $('board').classList.toggle('choosing', active)
  for (const cell of cells) cell.classList.remove('ghost', 'blocked')
  for (const button of $('tray').querySelectorAll('.piece')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.piece) === selection))
  }
  const piece = demo ? current().tray[1] : current().tray[selection]
  if (!active || cursor === null || !piece) return
  const [x, y] = coordinate(cursor)
  const blocked = (demo || hintsEnabled()) && !canPlace(current().board, piece, x, y)
  for (const offset of piece) {
    if (x + offset.x >= SIZE || y + offset.y >= SIZE) continue
    const cell = cells[indexOf(x + offset.x, y + offset.y)]
    cell.classList.add('ghost')
    cell.classList.toggle('blocked', blocked)
  }
}

function renderStatus() {
  const { level, score, streak, ended } = current()
  $('score').textContent = formatNumber(score)
  $('best').textContent = formatNumber(demo ? 8450 : records[level] ?? 0)
  $('streak').textContent = `Racha ${streak}`
  const charge = Math.min(4, streak)
  $('reactor').style.setProperty('--charge', charge / 4)
  $('chargeBar').style.width = `${charge * 25}%`
  $('chargeBar').parentElement.setAttribute('aria-valuenow', charge)
  $('chargeCopy').textContent = charge ? `${BLASTS[charge - 1].label} · ${charge}/4 de carga` : 'Conecta bloques para cargar el reactor.'
  Array.from($('blastList').children).forEach((item, index) => {
    item.classList.toggle('active', index === charge - 1)
    if (index === charge - 1) item.setAttribute('aria-current', 'step')
    else item.removeAttribute('aria-current')
  })
  $('level').value = level
  $('hints').checked = hintsEnabled()
  $('level').disabled = Boolean(demo)
  $('hints').disabled = Boolean(demo)
  $('restart').disabled = Boolean(demo)
  $('demo').hidden = Boolean(demo)
  $('demoStep').hidden = !demo
  $('exitDemo').hidden = !demo
  let message = 'Une un resultado a su operación por un lado para liberar energía.'
  if (demo) {
    const steps = [
      ['Busca la operación que da 56. La misma pieza tiene un 24 para una segunda conexión.', 'Seleccionar pieza con 56'],
      ['La pieza cabe al lado de ambas operaciones.', 'Colocar pieza'],
      ['56 y 24 están conectados a sus operaciones. Activa la explosión.', 'Ver explosión'],
      ['Dos operaciones resueltas en un mismo movimiento.', 'Repetir demostración']
    ]
    const [copy, action] = steps[demo.step]
    message = copy
    $('demoStep').textContent = action
  }
  $('missionCopy').textContent = message
  if (ended) $('instruction').textContent = 'No quedan movimientos. Puedes iniciar una nueva partida.'
  else if (demo) $('instruction').textContent = 'Demostración guiada'
  else if (!busy) $('instruction').textContent = initialCopy
  $('sound').setAttribute('aria-pressed', String(!muted))
  $('sound').setAttribute('aria-label', muted ? 'Activar sonido' : 'Silenciar sonido')
  $('sound').title = muted ? 'Activar sonido' : 'Silenciar sonido'
  $('soundOff').toggleAttribute('hidden', !muted)
  $('soundOn').toggleAttribute('hidden', muted)
}

function render() {
  renderTray()
  renderBoard()
  renderStatus()
}

function select(index) {
  if (!canPlay() || !game.tray[index]) return
  selection = selection === index ? null : index
  cursor = null
  renderSelection()
  $('instruction').textContent = selection === null ? initialCopy : 'Elige dónde colocar la pieza.'
}

function moveCursor(index, focus = false) {
  cells[focusIndex].tabIndex = -1
  focusIndex = index
  cells[focusIndex].tabIndex = 0
  cursor = index
  if (focus) cells[focusIndex].focus({ preventScroll: true })
  renderSelection()
}

function beginConnection(move) {
  renderBoard(move.filled)
  for (const pair of move.pairs) {
    cells[pair.op].classList.add('connected')
    cells[pair.result].classList.add('connected')
  }
  effects.play(cells, move, 'connect')
}

function showReward(move) {
  if (!move.pairs.length && !move.lines.length) return
  const title = ['MATH BLAST', 'DOUBLE MATH BLAST', 'TRIPLE MATH BLAST']
  $('rewardTitle').textContent = move.pairs.length ? title[move.pairs.length - 1] : move.lines.length === 1 ? '¡Línea completa!' : '¡Líneas completas!'
  $('equations').textContent = move.pairs.map(pair => pair.equation).join('  ·  ')
  const bonus = move.bonus + move.lines.length * 120
  $('rewardPoints').textContent = `+${formatNumber(bonus)} puntos`
  $('announcement').textContent = [ $('rewardTitle').textContent, $('equations').textContent, $('rewardPoints').textContent ].join('. ')
  $('reward').hidden = false
  clearTimeout(rewardTimer)
  rewardTimer = setTimeout(() => { $('reward').hidden = true }, demo ? 3400 : 1750)
}

function applyMove(move, index) {
  const state = current()
  state.board = move.board
  state.score += move.score
  state.streak = move.streak
  state.tray[index] = null
  state.turns++
  if (!demo) {
    records[state.level] = Math.max(records[state.level] ?? 0, state.score)
    recordPractice(progress, move, state.level)
    if (!numberOfPieces()) {
      state.tray = generateTray(state.board, state.level, progress)
      state.deal++
    }
    state.ended = !hasMove(state.board, state.tray)
    persist()
  }
}

function explode(move, index) {
  for (const removed of move.removed) {
    if (move.filled[removed]) cells[removed].classList.add('removing')
  }
  effects.play(cells, move, 'blast')
  if (!muted) soundEffect(move.pairs.length ? 'blast' : move.lines.length ? 'line' : 'place')
  applyMove(move, index)
  renderTray()
  renderStatus()
  showReward(move)
  setTimeout(() => {
    busy = false
    renderBoard()
    if (!move.pairs.length) {
      for (const index of move.placed) {
        if (move.board[index]) cells[index].classList.add('landing')
      }
    }
    renderStatus()
    if (!demo && game.ended) {
      $('overCopy').textContent = `No queda espacio para las piezas disponibles. Has conseguido ${formatNumber(game.score)} puntos.`
      $('gameOver').returnValue = ''
      $('gameOver').showModal()
    }
  }, !move.removed.size || reduceMotion.matches ? 0 : 340)
}

function place(index, at) {
  if (!canPlay() || at === null || !game.tray[index]) return
  const [x, y] = coordinate(at)
  const move = resolveMove(game.board, game.tray[index], x, y, game.streak, game.level)
  if (!move) return
  selection = null
  cursor = null
  $('reward').hidden = true
  busy = true
  beginConnection(move)
  if (move.pairs.length && !reduceMotion.matches) {
    for (const index of move.placed) cells[index].classList.add('landing')
    setTimeout(() => explode(move, index), 310)
  } else {
    explode(move, index)
  }
  return true
}

function switchDemo(on) {
  if (busy) return
  cancelDrag()
  selection = null
  cursor = null
  effects.stop()
  $('reward').hidden = true
  demo = on ? { game: makeGame('advanced', true), step: 0 } : null
  render()
  if (on) $('demoStep').focus()
  else $('demo').focus()
}

$('demo').addEventListener('click', () => switchDemo(true))
$('exitDemo').addEventListener('click', () => switchDemo(false))
$('demoStep').addEventListener('click', () => {
  if (!demo || busy) return
  if (demo.step === 0) {
    demo.step = 1
    selection = 1
    cursor = indexOf(2, 3)
    render()
  } else if (demo.step === 1) {
    demo.move = resolveMove(demo.game.board, demo.game.tray[1], 2, 3, 0, demo.game.level)
    demo.step = 2
    selection = null
    cursor = null
    beginConnection(demo.move)
    renderSelection()
    renderStatus()
  } else if (demo.step === 2) {
    demo.step = 3
    busy = true
    explode(demo.move, 1)
  } else {
    switchDemo(true)
  }
})

$('tray').addEventListener('click', event => {
  if (suppressClick) return
  const button = event.target.closest('.piece')
  if (!button) return
  const index = Number(button.dataset.piece)
  select(index)
  if (!event.detail && selection !== null) moveCursor(focusIndex, true)
})

function pointedIndex(event) {
  const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('.cell')
  return cell ? Number(cell.dataset.index) : null
}

function liftPiece(drag) {
  const tile = cells[0].getBoundingClientRect()
  const step = cells[1].getBoundingClientRect().left - tile.left
  const gap = step - tile.width
  const source = drag.button.querySelector('.piece-grid')
  const rows = Number(source.style.getPropertyValue('--rows'))
  drag.unit = tile.width
  drag.step = step
  drag.lift = drag.touch ? rows * step + 10 - tile.width / 2 : 0
  drag.source = source
  drag.piece = source.cloneNode(true)
  drag.piece.style.setProperty('--unit', `${tile.width}px`)
  drag.piece.style.setProperty('--flight-gap', `${gap}px`)
  drag.overlay = document.createElement('div')
  drag.overlay.className = 'flight'
  drag.overlay.setAttribute('aria-hidden', 'true')
  drag.overlay.append(drag.piece)
  document.body.append(drag.overlay)
  drag.button.classList.add('lifting')
  selection = drag.index
}

function positionFlight(drag, event) {
  const first = cells[0].getBoundingClientRect()
  const x = event.clientX - drag.unit / 2
  const y = event.clientY - drag.lift - drag.unit / 2
  const col = Math.round((x - first.left) / drag.step)
  const row = Math.round((y - first.top) / drag.step)
  const overBoard = col >= 0 && col < SIZE && row >= 0 && row < SIZE
  const at = overBoard ? indexOf(col, row) : null
  const target = overBoard ? cells[at].getBoundingClientRect() : null
  const position = `translate3d(${target?.left ?? x}px, ${target?.top ?? y}px, 0)`
  drag.overlay.style.transform = position
  drag.overlay.classList.toggle('over-board', overBoard)
  if (cursor !== at) {
    const blocked = overBoard && hintsEnabled() && !canPlace(game.board, game.tray[drag.index], col, row)
    drag.overlay.classList.toggle('blocked', blocked)
    cursor = at
    renderSelection()
  }
  return at
}

function releaseFlight(drag, returnToTray) {
  drag.button.classList.remove('lifting')
  if (!returnToTray || reduceMotion.matches || !drag.source.isConnected) {
    drag.overlay.remove()
    return
  }
  const source = drag.source.getBoundingClientRect()
  const scale = source.width / drag.piece.offsetWidth
  const animation = drag.overlay.animate([
    { transform: drag.overlay.style.transform, opacity: 1 },
    { transform: `translate3d(${source.left}px, ${source.top}px, 0) scale(${scale})`, opacity: 0 }
  ], { duration: 180, easing: 'ease-out' })
  animation.finished.then(() => drag.overlay.remove(), () => drag.overlay.remove())
}

function cancelDrag() {
  const drag = gesture
  gesture = null
  if (!drag?.overlay) return
  releaseFlight(drag, false)
  cursor = null
  selection = null
  renderSelection()
}

$('tray').addEventListener('pointerdown', event => {
  const button = event.target.closest('.piece')
  if (!button || !event.isPrimary || event.button !== 0 || !canPlay() || gesture) return
  suppressClick = false
  gesture = {
    id: event.pointerId, button, index: Number(button.dataset.piece),
    x: event.clientX, y: event.clientY, touch: event.pointerType === 'touch'
  }
})
window.addEventListener('pointermove', event => {
  const drag = gesture
  if (drag?.id !== event.pointerId) return
  if (!drag.overlay) {
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= 8) return
    liftPiece(drag)
    renderSelection()
  }
  positionFlight(drag, event)
})
window.addEventListener('pointerup', event => {
  const drag = gesture
  if (drag?.id !== event.pointerId) return
  gesture = null
  if (!drag.overlay) return
  suppressClick = true
  setTimeout(() => { suppressClick = false }, 0)
  const at = positionFlight(drag, event)
  releaseFlight(drag, !place(drag.index, at))
  cursor = null
  selection = null
  renderSelection()
})
window.addEventListener('pointercancel', event => {
  if (gesture?.id === event.pointerId) cancelDrag()
})
window.addEventListener('blur', cancelDrag)
window.addEventListener('resize', cancelDrag)
window.addEventListener('keydown', event => {
  if (event.key === 'Escape') cancelDrag()
})

$('board').addEventListener('pointerover', event => {
  if (event.pointerType !== 'mouse' || !canPlay() || selection === null || gesture?.overlay) return
  cursor = pointedIndex(event)
  renderSelection()
})
$('board').addEventListener('pointerleave', () => {
  if (!canPlay() || gesture?.overlay) return
  cursor = null
  renderSelection()
})
$('board').addEventListener('click', event => {
  const cell = event.target.closest('.cell')
  if (!cell || selection === null || demo || suppressClick) return
  const at = Number(cell.dataset.index)
  moveCursor(at)
  place(selection, at)
})
$('board').addEventListener('keydown', event => {
  const directions = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
  const direction = directions[event.key]
  if (event.key === 'Escape' && selection !== null && canPlay()) select(selection)
  if (!direction || !event.target.matches('.cell') || demo) return
  event.preventDefault()
  const [x, y] = coordinate(Number(event.target.dataset.index))
  const clamp = value => Math.max(0, Math.min(SIZE - 1, value))
  moveCursor(indexOf(clamp(x + direction[0]), clamp(y + direction[1])), true)
})

function restart(level) {
  cancelDrag()
  game = makeGame(level)
  selection = null
  cursor = null
  $('reward').hidden = true
  effects.stop()
  persist()
  render()
}

function requestRestart(level) {
  if (busy || demo) {
    renderStatus()
    return
  }
  if (!game.turns || game.ended) {
    restart(level)
    return
  }
  pendingLevel = level
  $('confirmCopy').textContent = `¿Empezar una partida en nivel ${LEVELS[level].label}? Se reiniciará la partida actual.`
  $('confirm').returnValue = ''
  $('confirm').showModal()
}

$('level').addEventListener('change', event => requestRestart(event.target.value))
$('restart').addEventListener('click', () => requestRestart(game.level))
$('confirm').addEventListener('close', () => {
  if ($('confirm').returnValue === 'start') restart(pendingLevel)
  else renderStatus()
})
$('gameOver').addEventListener('close', () => {
  if ($('gameOver').returnValue === 'start') restart(game.level)
})
$('openGuide').addEventListener('click', () => $('guide').showModal())
$('hints').addEventListener('change', event => {
  hintPreferences[game.level] = event.target.checked
  persist()
  renderSelection()
})
$('sound').addEventListener('click', () => {
  muted = !muted
  if (!muted) soundEffect('place')
  persist()
  renderStatus()
})

render()
