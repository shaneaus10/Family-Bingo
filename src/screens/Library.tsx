import { useState } from 'react'
import type { Item } from '../lib/types'
import { useApp } from '../lib/context'
import { CATALOG } from '../lib/game'
import { Ink, TopBar } from '../components/ui'
import { NewSquare } from '../components/NewSquare'

export function Library() {
  const { custom, dropItem, go } = useApp()
  const [edit, setEdit] = useState<Item | 'new' | null>(null)
  const [removing, setRemoving] = useState('')
  return (
    <main className="page">
      <TopBar onBack={() => go({ at: 'home' })} />
      <h1 className="title">Our squares</h1>
      <p className="quiet">Squares you add join the {CATALOG.length} built-in ones, ready for any trip.</p>
      <button className="btn big" onClick={() => setEdit('new')}>Make a new square</button>
      {custom.length > 0 && <ul className="list plain">{custom.map((i) => (
        <li key={i.id}><Ink icon={i.icon} /><span><b>{i.name}</b>{i.madeFor && <span className="quiet">For {i.madeFor}</span>}</span>
          {removing === i.id ? <><button className="link danger" onClick={() => dropItem(i.id)}>Remove</button><button className="link" onClick={() => setRemoving('')}>Keep</button></>
            : <><button className="link" onClick={() => setEdit(i)} aria-label={`Edit ${i.name}`}>Edit</button><button className="link" onClick={() => setRemoving(i.id)} aria-label={`Remove ${i.name}`}>Remove</button></>}
        </li>))}</ul>}
      <h2>Built in</h2>
      <div className="picks still">{CATALOG.map((i) => <span key={i.id}><Ink icon={i.icon} /><span>{i.name}</span></span>)}</div>
      {edit && <NewSquare edit={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onSave={() => setEdit(null)} />}
    </main>
  )
}
