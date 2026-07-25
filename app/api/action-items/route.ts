// app/api/action-items/route.ts
// POST /api/action-items — create a new action item
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { text, owner, due_date, priority, meeting_id } = body

  if (!text || typeof text !== 'string' || !text.trim()) {
    return NextResponse.json({ error: 'Text is required' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('action_items')
    .insert({
      user_id: user.id,
      meeting_id: meeting_id || null,
      text: text.trim(),
      owner: owner ? String(owner).trim() : null,
      due_date: due_date || null,
      priority: priority && ['high', 'medium', 'low'].includes(priority) ? priority : 'medium',
      done: false,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: 'Failed to create action item' }, { status: 500 })

  return NextResponse.json({ data })
}
