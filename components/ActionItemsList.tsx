'use client'
// components/ActionItemsList.tsx
// Renders action items with interactive toggle, optimistic UI updates,
// inline editing, manual creation, and a delete button.
import { useState } from 'react'

interface ActionItem {
  id: string
  text: string
  owner: string | null
  due_date: string | null
  priority: 'high' | 'medium' | 'low'
  done: boolean
  meeting_id?: string
}

interface ActionItemsListProps {
  items: ActionItem[]
  meetingId?: string
  status?: string
}

const PRIORITY_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  high:   { bg: '#1a0a0a', color: 'var(--color-error)',   border: '#c96e6e33' },
  medium: { bg: '#111',    color: '#666',                  border: '#222'      },
  low:    { bg: '#0a180a', color: 'var(--color-success)', border: '#6ec98a33' },
}

export function ActionItemsList({ items: initialItems, meetingId, status }: ActionItemsListProps) {
  const [items, setItems] = useState<ActionItem[]>(initialItems)
  const [pending, setPending] = useState<Set<string>>(new Set())

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<{
    text: string
    owner: string
    due_date: string
    priority: 'high' | 'medium' | 'low'
  }>({ text: '', owner: '', due_date: '', priority: 'medium' })
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // Inline adding state
  const [isAdding, setIsAdding] = useState(false)
  const [addForm, setAddForm] = useState<{
    text: string
    owner: string
    due_date: string
    priority: 'high' | 'medium' | 'low'
  }>({ text: '', owner: '', due_date: '', priority: 'medium' })
  const [isSavingAdd, setIsSavingAdd] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)

  async function toggleDone(item: ActionItem) {
    if (pending.has(item.id)) return

    // Optimistic update
    setPending(p => new Set(p).add(item.id))
    setItems(prev =>
      prev.map(i => i.id === item.id ? { ...i, done: !i.done } : i)
    )

    try {
      const res = await fetch(`/api/action-items/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ done: !item.done }),
      })

      if (!res.ok) {
        // Revert on failure
        setItems(prev =>
          prev.map(i => i.id === item.id ? { ...i, done: item.done } : i)
        )
      }
    } catch {
      // Revert on network error
      setItems(prev =>
        prev.map(i => i.id === item.id ? { ...i, done: item.done } : i)
      )
    } finally {
      setPending(p => { const s = new Set(p); s.delete(item.id); return s })
    }
  }

  async function deleteItem(id: string) {
    if (pending.has(id)) return
    setPending(p => new Set(p).add(id))
    setItems(prev => prev.filter(i => i.id !== id))

    try {
      await fetch(`/api/action-items/${id}`, { method: 'DELETE' })
    } catch {
      // Best effort — page refresh will restore if it failed
    } finally {
      setPending(p => { const s = new Set(p); s.delete(id); return s })
    }
  }

  function startEdit(action: ActionItem) {
    setEditingId(action.id)
    setEditError(null)
    setEditForm({
      text: action.text,
      owner: action.owner ?? '',
      due_date: action.due_date ? action.due_date.split('T')[0] : '',
      priority: action.priority ?? 'medium',
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setEditError(null)
    setEditForm({ text: '', owner: '', due_date: '', priority: 'medium' })
  }

  async function saveEdit(action: ActionItem) {
    if (!editForm.text.trim() || isSavingEdit) return

    setIsSavingEdit(true)
    setEditError(null)
    const updatedFields = {
      text: editForm.text.trim(),
      owner: editForm.owner.trim() || null,
      due_date: editForm.due_date || null,
      priority: editForm.priority,
    }

    const previousItem = { ...action }
    // Optimistic update
    setItems(prev => prev.map(i => i.id === action.id ? { ...i, ...updatedFields } : i))

    try {
      const res = await fetch(`/api/action-items/${action.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedFields),
      })

      if (!res.ok) {
        // Revert on failure & keep edit form open with error message
        setItems(prev => prev.map(i => i.id === action.id ? previousItem : i))
        setEditError('Failed to save changes. Please try again.')
        setEditingId(action.id)
      } else {
        const json = await res.json()
        if (json.data) {
          setItems(prev => prev.map(i => i.id === action.id ? json.data : i))
        }
        setEditingId(null)
        setEditError(null)
      }
    } catch {
      // Revert on network error & keep edit form open with error message
      setItems(prev => prev.map(i => i.id === action.id ? previousItem : i))
      setEditError('Failed to save changes. Please try again.')
      setEditingId(action.id)
    } finally {
      setIsSavingEdit(false)
    }
  }

  function startAdd() {
    setIsAdding(true)
    setAddError(null)
    setAddForm({ text: '', owner: '', due_date: '', priority: 'medium' })
  }

  function cancelAdd() {
    setIsAdding(false)
    setAddError(null)
    setAddForm({ text: '', owner: '', due_date: '', priority: 'medium' })
  }

  async function saveAdd() {
    if (!addForm.text.trim() || isSavingAdd) return

    setIsSavingAdd(true)
    setAddError(null)
    const targetMeetingId = meetingId || items[0]?.meeting_id

    const payload = {
      meeting_id: targetMeetingId,
      text: addForm.text.trim(),
      owner: addForm.owner.trim() || null,
      due_date: addForm.due_date || null,
      priority: addForm.priority,
    }

    try {
      const res = await fetch('/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (res.ok) {
        const json = await res.json()
        if (json.data) {
          setItems(prev => [...prev, json.data])
          setIsAdding(false)
          setAddError(null)
          setAddForm({ text: '', owner: '', due_date: '', priority: 'medium' })
        } else {
          setAddError('Failed to create action item. Please try again.')
        }
      } else {
        setAddError('Failed to create action item. Please try again.')
      }
    } catch {
      setAddError('Failed to create action item. Please try again.')
    } finally {
      setIsSavingAdd(false)
    }
  }

  const open   = items.filter(i => !i.done)
  const closed = items.filter(i => i.done)

  // 1. Do NOT display while meeting is processing (queued, transcribing, analyzing)
  const isProcessing = status === 'queued' || status === 'transcribing' || status === 'analyzing'
  if (isProcessing) return null

  // 2. If processing failed (status === 'error') or status is not 'done', do NOT display unless there were existing items
  if (status === 'error' && items.length === 0) return null
  if (items.length === 0 && status && status !== 'done') return null

  // Can user manually add action items? Only when processing is complete (status === 'done' or status undefined)
  const canAdd = !status || status === 'done'

  return (
    <div style={{
      background: 'var(--color-bg-surface)',
      border: '1px solid var(--color-border-subtle)',
      borderRadius: '10px',
      padding: '1.5rem',
      marginBottom: '1.5rem',
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '1rem',
      }}>
        <div style={{ fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-text-dim)' }}>
          Action items
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-ghost)' }}>
            {closed.length}/{items.length} done
          </div>
          {canAdd && (
            <button
              onClick={startAdd}
              disabled={isAdding}
              style={{
                background: 'transparent',
                border: '1px solid var(--color-border-dim)',
                color: 'var(--color-gold)',
                borderRadius: '4px',
                padding: '0.25rem 0.65rem',
                fontSize: '0.75rem',
                fontWeight: 500,
                cursor: isAdding ? 'default' : 'pointer',
                fontFamily: 'inherit',
                transition: 'all 0.15s',
                opacity: isAdding ? 0.5 : 1,
              }}
              onMouseOver={e => { if (!isAdding) (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--color-gold)' }}
              onMouseOut={e => { if (!isAdding) (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--color-border-dim)' }}
            >
              + Add Action Item
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ background: 'var(--color-bg-raised)', borderRadius: '4px', height: '3px', marginBottom: '1.25rem', overflow: 'hidden' }}>
        <div style={{
          width: `${items.length ? (closed.length / items.length) * 100 : 0}%`,
          height: '100%',
          background: 'var(--color-success)',
          borderRadius: '4px',
          transition: 'width 0.3s ease',
        }} />
      </div>

      {/* Inline Add Action Item Form */}
      {isAdding && canAdd && (
        <div style={{
          padding: '0.85rem',
          background: 'var(--color-bg-subtle)',
          borderRadius: '6px',
          border: '1px solid var(--color-border-dim)',
          marginBottom: '0.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
        }}>
          <input
            type="text"
            placeholder="Action item description..."
            value={addForm.text}
            onChange={e => setAddForm(f => ({ ...f, text: e.target.value }))}
            style={{
              background: 'var(--color-bg-raised)',
              border: '1px solid var(--color-border-dim)',
              borderRadius: '4px',
              color: 'var(--color-text-primary)',
              fontSize: '0.85rem',
              padding: '0.4rem 0.6rem',
              fontFamily: 'inherit',
              outline: 'none',
              width: '100%',
            }}
            autoFocus
          />

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="Owner (optional)"
              value={addForm.owner}
              onChange={e => setAddForm(f => ({ ...f, owner: e.target.value }))}
              style={{
                background: 'var(--color-bg-raised)',
                border: '1px solid var(--color-border-dim)',
                borderRadius: '4px',
                color: 'var(--color-text-primary)',
                fontSize: '0.75rem',
                padding: '0.35rem 0.5rem',
                fontFamily: 'inherit',
                outline: 'none',
                flex: '1',
                minWidth: '120px',
              }}
            />

            <input
              type="date"
              value={addForm.due_date}
              onChange={e => setAddForm(f => ({ ...f, due_date: e.target.value }))}
              style={{
                background: 'var(--color-bg-raised)',
                border: '1px solid var(--color-border-dim)',
                borderRadius: '4px',
                color: 'var(--color-text-primary)',
                fontSize: '0.75rem',
                padding: '0.35rem 0.5rem',
                fontFamily: 'inherit',
                outline: 'none',
                colorScheme: 'dark',
              }}
            />

            <select
              value={addForm.priority}
              onChange={e => setAddForm(f => ({ ...f, priority: e.target.value as 'high' | 'medium' | 'low' }))}
              style={{
                background: 'var(--color-bg-raised)',
                border: '1px solid var(--color-border-dim)',
                borderRadius: '4px',
                color: 'var(--color-text-primary)',
                fontSize: '0.75rem',
                padding: '0.35rem 0.5rem',
                fontFamily: 'inherit',
                outline: 'none',
              }}
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>

            <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.4rem' }}>
              <button
                type="button"
                onClick={saveAdd}
                disabled={isSavingAdd || !addForm.text.trim()}
                style={{
                  background: 'var(--color-gold)',
                  color: 'var(--color-bg-base)',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: (isSavingAdd || !addForm.text.trim()) ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit',
                  opacity: (isSavingAdd || !addForm.text.trim()) ? 0.6 : 1,
                }}
              >
                {isSavingAdd ? 'Saving…' : 'Save'}
              </button>

              <button
                type="button"
                onClick={cancelAdd}
                disabled={isSavingAdd}
                style={{
                  background: 'transparent',
                  border: '1px solid var(--color-border-dim)',
                  color: 'var(--color-text-dim)',
                  borderRadius: '4px',
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                Cancel
              </button>
            </div>
          </div>

          {addError && (
            <div style={{ fontSize: '0.75rem', color: 'var(--color-error)', marginTop: '0.2rem' }}>
              {addError}
            </div>
          )}
        </div>
      )}

      {items.length === 0 && !isAdding && (
        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-faint)', textAlign: 'center', padding: '1rem 0' }}>
          No action items yet. Click &quot;+ Add Action Item&quot; to create one.
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {[...open, ...closed].map(action => {
          const ps = PRIORITY_STYLES[action.priority] ?? PRIORITY_STYLES.medium
          const isLoading = pending.has(action.id)
          const isEditingThis = editingId === action.id

          if (isEditingThis) {
            return (
              <div
                key={action.id}
                style={{
                  padding: '0.85rem',
                  background: 'var(--color-bg-subtle)',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border-dim)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}
              >
                <input
                  type="text"
                  value={editForm.text}
                  onChange={e => setEditForm(f => ({ ...f, text: e.target.value }))}
                  style={{
                    background: 'var(--color-bg-raised)',
                    border: '1px solid var(--color-border-dim)',
                    borderRadius: '4px',
                    color: 'var(--color-text-primary)',
                    fontSize: '0.85rem',
                    padding: '0.4rem 0.6rem',
                    fontFamily: 'inherit',
                    outline: 'none',
                    width: '100%',
                  }}
                  autoFocus
                />

                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="text"
                    placeholder="Owner (optional)"
                    value={editForm.owner}
                    onChange={e => setEditForm(f => ({ ...f, owner: e.target.value }))}
                    style={{
                      background: 'var(--color-bg-raised)',
                      border: '1px solid var(--color-border-dim)',
                      borderRadius: '4px',
                      color: 'var(--color-text-primary)',
                      fontSize: '0.75rem',
                      padding: '0.35rem 0.5rem',
                      fontFamily: 'inherit',
                      outline: 'none',
                      flex: '1',
                      minWidth: '120px',
                    }}
                  />

                  <input
                    type="date"
                    value={editForm.due_date}
                    onChange={e => setEditForm(f => ({ ...f, due_date: e.target.value }))}
                    style={{
                      background: 'var(--color-bg-raised)',
                      border: '1px solid var(--color-border-dim)',
                      borderRadius: '4px',
                      color: 'var(--color-text-primary)',
                      fontSize: '0.75rem',
                      padding: '0.35rem 0.5rem',
                      fontFamily: 'inherit',
                      outline: 'none',
                      colorScheme: 'dark',
                    }}
                  />

                  <select
                    value={editForm.priority}
                    onChange={e => setEditForm(f => ({ ...f, priority: e.target.value as 'high' | 'medium' | 'low' }))}
                    style={{
                      background: 'var(--color-bg-raised)',
                      border: '1px solid var(--color-border-dim)',
                      borderRadius: '4px',
                      color: 'var(--color-text-primary)',
                      fontSize: '0.75rem',
                      padding: '0.35rem 0.5rem',
                      fontFamily: 'inherit',
                      outline: 'none',
                    }}
                  >
                    <option value="high">High priority</option>
                    <option value="medium">Medium priority</option>
                    <option value="low">Low priority</option>
                  </select>

                  <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.4rem' }}>
                    <button
                      type="button"
                      onClick={() => saveEdit(action)}
                      disabled={isSavingEdit || !editForm.text.trim()}
                      style={{
                        background: 'var(--color-gold)',
                        color: 'var(--color-bg-base)',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '0.35rem 0.75rem',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: (isSavingEdit || !editForm.text.trim()) ? 'not-allowed' : 'pointer',
                        fontFamily: 'inherit',
                        opacity: (isSavingEdit || !editForm.text.trim()) ? 0.6 : 1,
                      }}
                    >
                      {isSavingEdit ? 'Saving…' : 'Save'}
                    </button>

                    <button
                      type="button"
                      onClick={cancelEdit}
                      disabled={isSavingEdit}
                      style={{
                        background: 'transparent',
                        border: '1px solid var(--color-border-dim)',
                        color: 'var(--color-text-dim)',
                        borderRadius: '4px',
                        padding: '0.35rem 0.75rem',
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>

                {editError && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-error)', marginTop: '0.2rem' }}>
                    {editError}
                  </div>
                )}
              </div>
            )
          }

          return (
            <div
              key={action.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem',
                padding: '0.75rem',
                background: 'var(--color-bg-subtle)',
                borderRadius: '6px',
                border: '1px solid var(--color-border-faint)',
                opacity: action.done ? 0.5 : isLoading ? 0.7 : 1,
                transition: 'opacity 0.2s',
              }}
            >
              {/* Checkbox */}
              <button
                onClick={() => toggleDone(action)}
                disabled={isLoading}
                aria-label={action.done ? 'Mark incomplete' : 'Mark complete'}
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  border: `1.5px solid ${action.done ? 'var(--color-success)' : '#333'}`,
                  background: action.done ? '#6ec98a22' : 'transparent',
                  flexShrink: 0,
                  marginTop: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.6rem',
                  color: 'var(--color-success)',
                  cursor: isLoading ? 'wait' : 'pointer',
                  padding: 0,
                  transition: 'all 0.15s',
                }}
              >
                {action.done && '✓'}
              </button>

              {/* Content */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  fontSize: '0.875rem',
                  color: action.done ? '#444' : '#ccc',
                  textDecoration: action.done ? 'line-through' : 'none',
                  lineHeight: 1.5,
                }}>
                  {action.text}
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.3rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  {action.owner && (
                    <span style={{ fontSize: '0.7rem', color: 'var(--color-text-faint)' }}>→ {action.owner}</span>
                  )}
                  {action.due_date && (
                    <span style={{
                      fontSize: '0.7rem',
                      color: !action.done && new Date(action.due_date) < new Date() ? 'var(--color-error)' : '#444',
                    }}>
                      Due {new Date(action.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </span>
                  )}
                  <span style={{
                    fontSize: '0.65rem',
                    padding: '0.1rem 0.4rem',
                    borderRadius: '3px',
                    background: ps.bg,
                    color: ps.color,
                    border: `1px solid ${ps.border}`,
                    textTransform: 'capitalize',
                  }}>
                    {action.priority}
                  </span>
                </div>
              </div>

              {/* Actions: Edit & Delete */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                <button
                  onClick={() => startEdit(action)}
                  disabled={isLoading}
                  aria-label="Edit action item"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--color-border-dim)',
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                    padding: '0 0.25rem',
                    lineHeight: 1,
                    transition: 'color 0.1s',
                    fontFamily: 'inherit',
                  }}
                  onMouseOver={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--color-gold)' }}
                  onMouseOut={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--color-border-dim)' }}
                >
                  Edit
                </button>
                <button
                  onClick={() => deleteItem(action.id)}
                  disabled={isLoading}
                  aria-label="Delete action item"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--color-border-dim)',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    padding: '0 0.25rem',
                    flexShrink: 0,
                    lineHeight: 1,
                    transition: 'color 0.1s',
                  }}
                  onMouseOver={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--color-error)' }}
                  onMouseOut={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--color-border-dim)' }}
                >
                  ✕
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
