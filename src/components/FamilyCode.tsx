import { useState } from 'react'
import { getCode, setCode } from '../lib/ai'
import { Sheet } from './ui'

export function FamilyCode({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState('')
  return (
    <Sheet title="Family code" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { setCode(v); onSaved() } }}>
        <p>{getCode() ? "That code didn't work. Try typing it again." : 'AI drawings and ideas cost a little each time, so they need your family code. You only type it once on this phone.'}</p>
        <label>Code<input value={v} onChange={(e) => setV(e.target.value)} autoCapitalize="none" autoCorrect="off" autoFocus /></label>
        <button className="btn big" disabled={!v.trim()}>Save code</button>
      </form>
    </Sheet>
  )
}
