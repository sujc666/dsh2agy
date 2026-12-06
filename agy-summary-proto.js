/**
 * Protobuf patching for agy's summary store, as a self-contained module.
 *
 * `conversation_summaries.db` is a derived cache: agy rebuilds it from these
 * protobuf files on startup, so a database-only edit is reverted on the next
 * reconcile. The project id therefore has to be written here.
 *
 * Safety: every edit first re-encodes the untouched file and requires the
 * result to be byte-identical. A file that does not round-trip is left alone.
 */

/** Read an unsigned LEB128 varint. */
export function readVarint(buffer, start) {
  let pos = start
  let value = 0n
  let shift = 0n
  while (pos < buffer.length) {
    const byte = buffer[pos++]
    value |= BigInt(byte & 0x7f) << shift
    if ((byte & 0x80) === 0) return { value, next: pos }
    shift += 7n
    if (shift > 63n) return null
  }
  return null
}

/** Encode an unsigned LEB128 varint. */
export function writeVarint(value) {
  const out = []
  let v = BigInt(value)
  for (;;) {
    const byte = Number(v & 0x7fn)
    v >>= 7n
    if (v === 0n) { out.push(byte); break }
    out.push(byte | 0x80)
  }
  return Buffer.from(out)
}

/**
 * Parse one message level into ordered nodes.
 *
 * Unknown or malformed bytes stop the parse instead of throwing: callers only
 * ever act on a file that round-trips, so a partial parse simply means "no edit".
 */
export function parseMessage(buffer, start, end) {
  const nodes = []
  let pos = start
  while (pos < end) {
    const tag = readVarint(buffer, pos)
    if (tag === null) break
    pos = tag.next
    const field = Number(tag.value >> 3n)
    const wire = Number(tag.value & 7n)
    if (field === 0) break
    if (wire === 0) {
      const v = readVarint(buffer, pos)
      if (v === null) break
      nodes.push({ field, wire, value: v.value })
      pos = v.next
    } else if (wire === 1) {
      if (pos + 8 > end) break
      nodes.push({ field, wire, raw: buffer.subarray(pos, pos + 8) })
      pos += 8
    } else if (wire === 2) {
      const len = readVarint(buffer, pos)
      if (len === null) break
      pos = len.next
      const size = Number(len.value)
      if (size < 0 || pos + size > end) break
      nodes.push({ field, wire, slice: buffer.subarray(pos, pos + size) })
      pos += size
    } else if (wire === 5) {
      if (pos + 4 > end) break
      nodes.push({ field, wire, raw: buffer.subarray(pos, pos + 4) })
      pos += 4
    } else {
      break
    }
  }
  return nodes
}

/** Encode parsed nodes back to bytes. */
export function encodeMessage(nodes) {
  const parts = []
  for (const node of nodes) {
    parts.push(writeVarint((BigInt(node.field) << 3n) | BigInt(node.wire)))
    if (node.wire === 0) parts.push(writeVarint(node.value))
    else if (node.wire === 2) { parts.push(writeVarint(BigInt(node.slice.length))); parts.push(node.slice) }
    else parts.push(node.raw)
  }
  return Buffer.concat(parts)
}

/** True when decode→encode reproduces the file exactly. */
export function roundTrips(buffer) {
  const nodes = parseMessage(buffer, 0, buffer.length)
  return encodeMessage(nodes).equals(buffer)
}

/**
 * Rewrite the project id of one conversation.
 *
 * Layout: each entry is `{ field 1 = conversation id, field 2 = summary }`, and
 * the summary carries `field 17 → field 18 = project id`.
 *
 * Returns `true` when the file now holds the wanted value.
 */
export function patchProjectInBuffer(buffer, conversationId, projectId) {
  if (!roundTrips(buffer)) return null
  const entries = parseMessage(buffer, 0, buffer.length)
  let changed = false
  for (const entry of entries) {
    if (entry.wire !== 2) continue
    const inner = parseMessage(entry.slice, 0, entry.slice.length)
    const idField = inner.find((f) => f.field === 1 && f.wire === 2)
    if (!idField || idField.slice.toString('utf8') !== conversationId) continue
    const body = inner.find((f) => f.field === 2 && f.wire === 2)
    if (!body) continue
    const bodyInner = parseMessage(body.slice, 0, body.slice.length)
    for (const f17 of bodyInner.filter((f) => f.field === 17 && f.wire === 2)) {
      const inner17 = parseMessage(f17.slice, 0, f17.slice.length)
      for (const p of inner17.filter((f) => f.field === 18 && f.wire === 2)) {
        if (p.slice.toString('utf8') === projectId) continue
        p.slice = Buffer.from(projectId, 'utf8')
        changed = true
      }
      f17.slice = encodeMessage(inner17)
    }
    body.slice = encodeMessage(bodyInner)
    entry.slice = encodeMessage(inner)
  }
  return changed ? encodeMessage(entries) : Buffer.from(buffer)
}

/** Read the project id stored for one conversation. */
export function projectOfConversation(buffer, conversationId) {
  for (const entry of parseMessage(buffer, 0, buffer.length)) {
    if (entry.wire !== 2) continue
    const inner = parseMessage(entry.slice, 0, entry.slice.length)
    const idField = inner.find((f) => f.field === 1 && f.wire === 2)
    if (!idField || idField.slice.toString('utf8') !== conversationId) continue
    const body = inner.find((f) => f.field === 2 && f.wire === 2)
    if (!body) continue
    for (const f17 of parseMessage(body.slice, 0, body.slice.length).filter((f) => f.field === 17 && f.wire === 2)) {
      const p = parseMessage(f17.slice, 0, f17.slice.length).find((f) => f.field === 18 && f.wire === 2)
      if (p) return p.slice.toString('utf8')
    }
  }
  return ''
}

/** True when the store already lists this conversation. */
export function hasConversation(buffer, conversationId) {
  for (const entry of parseMessage(buffer, 0, buffer.length)) {
    if (entry.field !== 1 || entry.wire !== 2) continue
    const inner = parseMessage(entry.slice, 0, entry.slice.length)
    const idField = inner.find((f) => f.field === 1 && f.wire === 2)
    if (idField && idField.slice.toString('utf8') === conversationId) return true
  }
  return false
}

/**
 * Rewrite the project id inside a standalone summary blob.
 *
 * `conversation_summaries.raw_summary` holds exactly the payload that lives at
 * `field 2` of a store entry, so it can be repaired before being wrapped.
 */
export function setProjectInSummary(summary, projectId) {
  if (!roundTrips(summary)) return null
  const fields = parseMessage(summary, 0, summary.length)
  let touched = false
  for (const f17 of fields.filter((f) => f.field === 17 && f.wire === 2)) {
    const inner = parseMessage(f17.slice, 0, f17.slice.length)
    for (const p of inner.filter((f) => f.field === 18 && f.wire === 2)) {
      if (p.slice.toString('utf8') === projectId) continue
      p.slice = Buffer.from(projectId, 'utf8')
      touched = true
    }
    f17.slice = encodeMessage(inner)
  }
  return touched ? encodeMessage(fields) : Buffer.from(summary)
}

/**
 * Build one store entry from a conversation id and its summary blob.
 *
 * The entry is `field 1 { field 1 = id, field 2 = summary }` — both parts inside
 * ONE wrapper. Appending them as siblings produces two unrelated top-level
 * fields, which the app ignores.
 */
export function buildEntry(conversationId, summary) {
  const idBytes = Buffer.from(conversationId, 'utf8')
  const payload = Buffer.concat([
    writeVarint((1n << 3n) | 2n), writeVarint(BigInt(idBytes.length)), idBytes,
    writeVarint((2n << 3n) | 2n), writeVarint(BigInt(summary.length)), summary,
  ])
  return Buffer.concat([writeVarint((1n << 3n) | 2n), writeVarint(BigInt(payload.length)), payload])
}

/** Append an entry to a store, returning the new buffer. */
export function appendEntry(buffer, entry) {
  const entries = parseMessage(buffer, 0, buffer.length)
  return Buffer.concat([encodeMessage(entries), entry])
}
