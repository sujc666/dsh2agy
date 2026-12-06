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
 * Read the project id directly from a `TrajectoryMetadata` protobuf blob.
 *
 * `conversations/<id>.db` stores this exact message in
 * `trajectory_metadata_blob.data` (and `CascadeTrajectorySummary` embeds it at
 * `field 17`). When repeated, protobuf uses last-value-wins.
 */
export function projectOfMetadata(buffer) {
  let found = ''
  for (const field of parseMessage(buffer, 0, buffer.length)) {
    if (field.field === 18 && field.wire === 2) found = field.slice.toString('utf8')
  }
  return found
}

/**
 * Rewrite or insert `field 18` (`project_id`) in a `TrajectoryMetadata` blob.
 *
 * Returns `null` if the input does not round-trip cleanly.
 */
export function patchProjectInMetadata(buffer, projectId) {
  if (!roundTrips(buffer)) return null
  const fields = parseMessage(buffer, 0, buffer.length)
  const existing = fields.filter((f) => f.field === 18 && f.wire === 2)
  let changed = false
  if (existing.length > 0) {
    for (const p of existing) {
      if (p.slice.toString('utf8') === projectId) continue
      p.slice = Buffer.from(projectId, 'utf8')
      changed = true
    }
  } else {
    fields.push({ field: 18, wire: 2, slice: Buffer.from(projectId, 'utf8') })
    changed = true
  }
  return changed ? encodeMessage(fields) : Buffer.from(buffer)
}

/**
 * Read the project id inside a standalone `CascadeTrajectorySummary` blob.
 *
 * `field 17` is the embedded `TrajectoryMetadata`, whose `field 18` is the
 * project id. Last occurrence wins per protobuf wire semantics.
 */
export function projectOfSummary(summary) {
  let found = ''
  for (const f17 of parseMessage(summary, 0, summary.length)) {
    if (f17.field !== 17 || f17.wire !== 2) continue
    const pid = projectOfMetadata(f17.slice)
    if (pid !== '') found = pid
  }
  return found
}

/**
 * Rewrite the project id of one conversation inside a summary store buffer.
 *
 * Layout: each map entry is `{ field 1 = conversation id, field 2 = summary }`,
 * and the summary carries `field 17 → field 18 = project id`.
 *
 * Stores like `agyhub_summaries_proto.pb` are append-only, so the same
 * conversation id may appear more than once; every occurrence is updated.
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
    const nextBody = setProjectInSummary(body.slice, projectId)
    if (nextBody === null || nextBody.equals(body.slice)) continue
    body.slice = nextBody
    entry.slice = encodeMessage(inner)
    changed = true
  }
  return changed ? encodeMessage(entries) : Buffer.from(buffer)
}

/**
 * Read the effective project id stored for one conversation.
 *
 * `agyhub_summaries_proto.pb` is appended whenever the hub writes a summary,
 * so the same conversation id can appear multiple times; in protobuf map wire
 * format the LAST entry wins.
 */
export function projectOfConversation(buffer, conversationId) {
  let found = ''
  for (const entry of parseMessage(buffer, 0, buffer.length)) {
    if (entry.wire !== 2) continue
    const inner = parseMessage(entry.slice, 0, entry.slice.length)
    const idField = inner.find((f) => f.field === 1 && f.wire === 2)
    if (!idField || idField.slice.toString('utf8') !== conversationId) continue
    const body = inner.find((f) => f.field === 2 && f.wire === 2)
    if (!body) continue
    const pid = projectOfSummary(body.slice)
    if (pid !== '') found = pid
  }
  return found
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
 * Rewrite or insert the project id inside a standalone summary blob.
 *
 * `conversation_summaries.raw_summary` holds exactly the `CascadeTrajectorySummary`
 * payload that lives at `field 2` of both store entries and
 * `JetboxWriteSummaryRequest`.
 */
export function setProjectInSummary(summary, projectId) {
  if (!roundTrips(summary)) return null
  const fields = parseMessage(summary, 0, summary.length)
  const f17s = fields.filter((f) => f.field === 17 && f.wire === 2)
  let touched = false
  if (f17s.length > 0) {
    for (const f17 of f17s) {
      const next17 = patchProjectInMetadata(f17.slice, projectId)
      if (next17 === null) return null
      if (!next17.equals(f17.slice)) {
        f17.slice = next17
        touched = true
      }
    }
  } else {
    const meta = encodeMessage([{ field: 18, wire: 2, slice: Buffer.from(projectId, 'utf8') }])
    fields.push({ field: 17, wire: 2, slice: meta })
    touched = true
  }
  return touched ? encodeMessage(fields) : Buffer.from(summary)
}

/**
 * Build a `JetboxWriteSummaryRequest` payload (`field 1 = cascade_id`,
 * `field 2 = summary`) for `LanguageServerService/JetboxWriteSummary`.
 */
export function buildJetboxWriteSummaryRequest(conversationId, summary) {
  const idBytes = Buffer.from(conversationId, 'utf8')
  return Buffer.concat([
    writeVarint((1n << 3n) | 2n), writeVarint(BigInt(idBytes.length)), idBytes,
    writeVarint((2n << 3n) | 2n), writeVarint(BigInt(summary.length)), summary,
  ])
}

/**
 * Build one store entry from a conversation id and its summary blob.
 *
 * The entry is `field 1 { field 1 = id, field 2 = summary }` — both parts inside
 * ONE wrapper. Appending them as siblings produces two unrelated top-level
 * fields, which the app ignores.
 */
export function buildEntry(conversationId, summary) {
  const payload = buildJetboxWriteSummaryRequest(conversationId, summary)
  return Buffer.concat([writeVarint((1n << 3n) | 2n), writeVarint(BigInt(payload.length)), payload])
}

/** Append an entry to a store, returning the new buffer. */
export function appendEntry(buffer, entry) {
  const entries = parseMessage(buffer, 0, buffer.length)
  return Buffer.concat([encodeMessage(entries), entry])
}
