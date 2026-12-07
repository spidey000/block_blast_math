export const SIZE = 8
export const LEVELS = {
  initial: { label: 'Inicial', density: .15, maxLinks: 1, distraction: .15, hints: true },
  advanced: { label: 'Avanzado', density: .25, maxLinks: 2, distraction: .48, hints: false },
  expert: { label: 'Experto', density: .35, maxLinks: 3, distraction: .72, hints: false }
}
export const BLASTS = [
  { label: 'Básica', points: 200, detail: 'Las dos casillas' },
  { label: 'Bomba', points: 350, detail: 'Área de 3 × 3' },
  { label: 'Láser', points: 500, detail: 'Fila y columna' },
  { label: 'Superblast', points: 800, detail: 'Área de 5 × 5' }
]

const shapes = [
  [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]]
].flatMap(shape => {
  const orientations = new Map()
  for (let turn = 0; turn < 4; turn++) {
    for (const flip of [1, -1]) {
      const points = shape.map(([x, y]) => [x * flip, y])
      const left = Math.min(...points.map(([x]) => x))
      const top = Math.min(...points.map(([, y]) => y))
      const normalized = points.map(([x, y]) => [x - left, y - top]).sort(([x, y], [a, b]) => y - b || x - a)
      orientations.set(JSON.stringify(normalized), normalized)
    }
    shape = shape.map(([x, y]) => [-y, x])
  }
  return [...orientations.values()]
})
const colors = ['ruby', 'amber', 'steel', 'teal']
const pick = (items, random) => items[Math.floor(random() * items.length)]
const integer = (low, high, random) => low + Math.floor(random() * (high - low + 1))
const normal = color => ({ kind: 'normal', color })
const result = value => ({ kind: 'result', value, label: String(value) })
const operation = (topic, label, value, equation = `${label} = ${value}`, full = label) =>
  ({ kind: 'operation', topic, label, value, equation, full, key: equation })
const multiply = (a, b) => operation('multiplicación', `${a}×${b}`, a * b, `${a} × ${b} = ${a * b}`)
const makePiece = (geometry, color) => geometry.map(([x, y]) => ({ x, y, tile: normal(color) }))
export const indexOf = (x, y) => y * SIZE + x
const inside = (x, y) => x >= 0 && x < SIZE && y >= 0 && y < SIZE
const around = index => {
  const x = index % SIZE
  const y = Math.floor(index / SIZE)
  return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]
    .filter(([a, b]) => inside(a, b)).map(([a, b]) => indexOf(a, b))
}

const tables = level => level === 'initial' ? [1, 2, 5, 10] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

function exercises(level, random) {
  const advanced = level !== 'initial'
  const a = integer(advanced ? 4 : 1, advanced ? 20 : 10, random)
  const b = integer(1, advanced ? 20 : 10, random)
  const n = pick(tables(level), random)
  const m = integer(1, 10, random)
  const digit = integer(1, 9, random)
  const twoDigits = integer(10, 99, random)
  const step = integer(1, advanced ? 9 : 5, random)
  const start = integer(1, advanced ? 40 : 10, random)
  const place = pick(['D', 'U'], random)
  const digitValue = place === 'D' ? Math.floor(twoDigits / 10) : twoDigits % 10
  const placeName = place === 'D' ? 'Decenas' : 'Unidades'
  const sequence = `${start}, ${start + step}, ${start + 2 * step}`
  const pool = [
    operation('suma', `${a}+${b}`, a + b),
    operation('resta', `${a + b}−${b}`, a),
    multiply(n, m),
    operation('división', `${n * m}÷${n}`, m),
    operation('doble', `Doble\n${digit}`, digit * 2, `Doble de ${digit} = ${digit * 2}`, `Doble de ${digit}`),
    operation('mitad', `Mitad\n${digit * 2}`, digit, `Mitad de ${digit * 2} = ${digit}`, `Mitad de ${digit * 2}`),
    operation('anterior', `Antes\n${a + 1}`, a, `Antes de ${a + 1} va ${a}`, `Número anterior a ${a + 1}`),
    operation('posición', `${twoDigits}\n${place}`, digitValue, `${placeName} de ${twoDigits} = ${digitValue}`, `${placeName} de ${twoDigits}`),
    operation('serie', `${start},${start + step}\n${start + 2 * step},?`, start + 3 * step, `${sequence}, ${start + 3 * step}`, `¿Qué sigue en ${sequence}?`)
  ]
  if (advanced) {
    pool.push(operation('incompleta', `?+${b}\n=${a + b}`, a, `${a}+ ${b} = ${a + b}`, `¿Qué número más ${b} da ${a + b}?`))
  }
  if (level === 'expert') {
    pool.push(
      operation('incompleta', `?×${n}\n=${n * m}`, m, `${m} × ${n} = ${n * m}`, `¿Qué número por ${n} da ${n * m}?`),
      operation('división', `?÷${m}\n=${n}`, n * m, `${n * m} ÷ ${m} = ${n}`, `¿Qué número dividido por ${m} da ${n}?`)
    )
  }
  return pool
}

function weakness(stats = {}) {
  const { solved = 0, missed = 0 } = stats
  return (missed + 1) / (solved + missed + 2)
}

function nextOperation(level, progress, random) {
  const pool = exercises(level, random)
  for (const [topic, stats] of Object.entries(progress.topics)) {
    if (weakness(stats) <= .52) continue
    for (const entry of Object.values(progress.review)) {
      if (entry.tile.topic !== topic || entry.missed <= entry.solved || entry.level !== level) continue
      pool.push(entry.tile)
    }
  }
  const weights = pool.map(tile => {
    const topic = weakness(progress.topics[tile.topic])
    const exact = weakness(progress.review[reviewKey(level, tile)])
    return .35 + 2 * topic + 3 * exact
  })
  let roll = random() * weights.reduce((sum, weight) => sum + weight, 0)
  return pool.find((_, index) => (roll -= weights[index]) < 0) ?? pool.at(-1)
}

export function canPlace(board, piece, x, y) {
  return Boolean(piece) && piece.every(cell => inside(x + cell.x, y + cell.y) && !board[indexOf(x + cell.x, y + cell.y)])
}

function* positions(board, piece) {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (canPlace(board, piece, x, y)) yield [x, y]
    }
  }
}

export function hasMove(board, tray) {
  return tray.some(piece => piece && !positions(board, piece).next().done)
}

function neighborsOfKind(board, index, kind) {
  return around(index).filter(other => board[other]?.kind === kind)
}

function potential(board, piece, maxLinks, random) {
  let best = []
  let ties = 0
  for (const [x, y] of positions(board, piece)) {
    const candidates = piece.flatMap((cell, slot) => neighborsOfKind(board, indexOf(x + cell.x, y + cell.y), 'operation')
      .map(op => ({ slot, op, value: board[op].value })))
    const options = matching(candidates, 'slot', 'op').slice(0, maxLinks)
    if (!options.length || options.length < best.length) continue
    if (options.length > best.length) ties = 0
    if (integer(1, ++ties, random) === 1) best = options
  }
  return best
}

// Find disjoint pairs, including cases where the first choice would block a second match.
function matching(edges, left, right) {
  const byLeft = new Map()
  for (const edge of edges) {
    if (!byLeft.has(edge[left])) byLeft.set(edge[left], [])
    byLeft.get(edge[left]).push(edge)
  }
  const byRight = new Map()
  function augment(node, visited) {
    for (const edge of byLeft.get(node)) {
      const target = edge[right]
      if (visited.has(target)) continue
      visited.add(target)
      if (!byRight.has(target) || augment(byRight.get(target)[left], visited)) {
        byRight.set(target, edge)
        return true
      }
    }
    return false
  }
  for (const node of byLeft.keys()) augment(node, new Set())
  return [...byRight.values()]
}

export function generateTray(board, level, progress, random = Math.random) {
  const config = LEVELS[level]
  const tray = Array.from({ length: 3 }, () => makePiece(pick(shapes, random), pick(colors, random)))
  const targetDensity = tray.reduce((sum, piece) => sum + piece.length, 0) * config.density
  let budget = Math.max(1, Math.floor(targetDensity + random()))
  const desired = Math.min(budget, config.maxLinks)
  const candidates = tray.map((piece, index) => ({ index, pairs: potential(board, piece, desired, random) }))
  const best = candidates.sort((a, b) => b.pairs.length - a.pairs.length)[0]
  if (best.pairs.length < desired) {
    const color = pick(colors, random)
    for (let count = 0; count < 10; count++) {
      const piece = makePiece(pick(shapes, random), color)
      const pairs = potential(board, piece, desired, random)
      if (pairs.length <= best.pairs.length) continue
      tray[best.index] = piece
      best.pairs = pairs
      if (pairs.length === desired) break
    }
  }
  if (!best.pairs.length) {
    // When larger shapes miss an open neighbor, offer one exact-fit cell.
    const single = makePiece([[0, 0]], pick(colors, random))
    const pairs = potential(board, single, 1, random)
    if (pairs.length || (!hasMove(board, tray) && hasMove(board, [single]))) {
      tray[best.index] = single
      best.pairs = pairs
    }
  }
  for (const { slot, value } of best.pairs) {
    tray[best.index][slot].tile = result(value)
    budget--
  }
  const slots = tray.flat().filter(cell => cell.tile.kind === 'normal')
  const boardAnswers = new Set(board.filter(tile => tile?.kind === 'operation').map(tile => tile.value))
  const needsOperation = boardAnswers.size === 0 || !best.pairs.length
  if (budget === 0 && boardAnswers.size < 2 && random() < .6) budget++
  while (budget-- > 0 && slots.length) {
    const cell = slots.splice(integer(0, slots.length - 1, random), 1)[0]
    const answers = [...boardAnswers]
    if (answers.length && !needsOperation && random() < config.distraction) {
      const center = pick(answers, random)
      const range = level === 'expert' ? 8 : 20
      const options = Array.from({ length: 2 * range + 1 }, (_, step) => center - range + step)
        .filter(value => value >= 0 && !boardAnswers.has(value))
      cell.tile = result(options.length ? pick(options, random) : Math.max(...answers) + 1)
    } else {
      cell.tile = nextOperation(level, progress, random)
    }
  }
  return tray
}

function findPairs(board, placed) {
  const edges = []
  board.forEach((op, index) => {
    if (op?.kind !== 'operation') return
    for (const other of neighborsOfKind(board, index, 'result')) {
      if ((placed.has(index) || placed.has(other)) && op.value === board[other].value) {
        edges.push({ op: index, result: other, equation: op.equation })
      }
    }
  })
  return matching(edges, 'op', 'result')
}

function blastArea(center, tier) {
  const x = center % SIZE
  const y = Math.floor(center / SIZE)
  const area = []
  if (tier === 2) {
    for (let i = 0; i < SIZE; i++) area.push(indexOf(i, y), indexOf(x, i))
  } else if (tier > 0) {
    const radius = tier === 1 ? 1 : 2
    for (let row = y - radius; row <= y + radius; row++) {
      for (let col = x - radius; col <= x + radius; col++) {
        if (inside(col, row)) area.push(indexOf(col, row))
      }
    }
  }
  return area
}

function getLines(board) {
  const lines = []
  for (let i = 0; i < SIZE; i++) {
    const row = Array.from({ length: SIZE }, (_, x) => indexOf(x, i))
    const column = Array.from({ length: SIZE }, (_, y) => indexOf(i, y))
    for (const line of [row, column]) {
      if (line.every(index => board[index])) lines.push(line)
    }
  }
  return lines
}

export function resolveMove(board, piece, x, y, streak, level) {
  if (!canPlace(board, piece, x, y)) return null
  const placed = new Set()
  const filled = [...board]
  for (const cell of piece) {
    const index = indexOf(x + cell.x, y + cell.y)
    filled[index] = cell.tile
    placed.add(index)
  }
  const pairs = findPairs(filled, placed).slice(0, LEVELS[level].maxLinks)
  const nextStreak = pairs.length ? streak + pairs.length : 0
  const tier = pairs.length ? Math.min(nextStreak - 1, BLASTS.length - 1) : 0
  const lines = getLines(filled)
  const removed = new Set(lines.flat())
  for (const pair of pairs) {
    for (const index of [pair.op, pair.result, ...blastArea(pair.op, tier)]) removed.add(index)
  }
  const bonus = pairs.length * BLASTS[tier].points + Math.max(0, pairs.length - 1) * 500
  return {
    filled, placed, pairs, lines, removed, tier, streak: nextStreak, bonus,
    score: piece.length * 10 + lines.length * 120 + bonus,
    board: filled.map((tile, index) => removed.has(index) ? null : tile)
  }
}

const reviewKey = (level, tile) => `${level}:${tile.key}`

export function recordPractice(progress, move, level) {
  const solved = new Set(move.pairs.map(pair => pair.op))
  for (const index of move.removed) {
    const tile = move.filled[index]
    if (tile?.kind !== 'operation') continue
    const action = solved.has(index) ? 'solved' : 'missed'
    const totals = (progress.topics[tile.topic] ??= { solved: 0, missed: 0 })
    const review = (progress.review[reviewKey(level, tile)] ??= { tile, level, solved: 0, missed: 0 })
    totals[action]++
    review[action]++
  }
  const keys = Object.keys(progress.review)
  if (keys.length > 200) {
    for (const key of keys.slice(0, keys.length - 200)) delete progress.review[key]
  }
}

export function newBoard(level, demo = false) {
  const board = Array(SIZE * SIZE).fill(null)
  const layouts = [
    ['ruby', [[1, 1], [2, 1], [1, 2], [1, 5], [2, 5], [3, 5], [7, 6]]],
    ['steel', [[5, 1], [6, 1], [6, 2], [0, 6], [0, 7], [1, 7], [2, 7]]],
    ['amber', [[6, 4], [7, 4], [7, 5], [5, 6], [5, 7], [6, 7]]],
    ['teal', [[0, 3], [0, 4], [1, 4], [3, 7], [4, 7]]]
  ]
  for (const [color, points] of layouts) {
    for (const [x, y] of points) board[indexOf(x, y)] = normal(color)
  }
  board[indexOf(2, 2)] = demo || level !== 'initial' ? multiply(7, 8) : multiply(5, 8)
  board[indexOf(4, 4)] = demo || level !== 'initial' ? multiply(6, 4) : multiply(2, 6)
  return board
}

export function firstTray(level, demo = false) {
  const pair = demo || level !== 'initial'
  const middle = makePiece([[0, 0], [1, 0], [1, 1]], 'teal')
  middle[0].tile = result(pair ? 56 : 40)
  if (pair) middle[2].tile = result(24)
  const right = makePiece([[0, 0], [0, 1], [1, 1]], 'ruby')
  right[2].tile = multiply(level === 'initial' && !demo ? 10 : 9, 5)
  return [makePiece([[0, 0], [1, 0], [2, 0]], 'amber'), middle, right]
}
