'use client'
import { useSearchParams } from 'next/navigation'
import { useEffect, useState, Suspense } from 'react'

function UpgradeBannerInner() {
  const params = useSearchParams()
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (params.get('upgraded') === 'true') {
      setShow(true)
      const url = new URL(window.location.href)
      url.searchParams.delete('upgraded')
      window.history.replaceState({}, '', url.toString())
      const t = setTimeout(() => setShow(false), 6000)
      return () => clearTimeout(t)
    }
  }, [params])

  if (!show) return null

  return (
    <div style={{
      background: 'var(--color-bg-success-tint)',
      border: '1px solid #6ec98a22',
      borderRadius: '8px',
      padding: '1rem 1.25rem',
      marginBottom: '1.5rem',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '0.5rem',
      flexWrap: 'wrap',
      fontSize: '0.875rem'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <span style={{ color: 'var(--color-success)' }}>✓ You're on the Pro plan — all features are unlocked.</span>
      </div>
      <button
        onClick={() => setShow(false)}
        style={{ background: 'transparent', border: 'none', color: '#3a6e4a', cursor: 'pointer', fontSize: '1rem', padding: '0.25rem' }}
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  )
}

export function UpgradeBanner() {
  return (
    <Suspense fallback={null}>
      <UpgradeBannerInner />
    </Suspense>
  )
}
