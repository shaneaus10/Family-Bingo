import { useState } from 'react'
import type { Item } from '../lib/types'
import { useApp } from '../lib/context'
import { CATALOG, norm } from '../lib/game'
import { Ink, TopBar } from '../components/ui'
import { NewSquare } from '../components/NewSquare'

export function Library() {
  const { custom, library, dropItem, go } = useApp()
  const [edit, setEdit] = useState<Item | 'new' | null>(null)
  const [query, setQuery] = useState('')
  const [removing, setRemoving] = useState('')
  const match = (i: Item) => norm(i.name).includes(norm(query))
  const mine = custom.filter(match), builtIn = library.filter((i) => !i.custom && match(i))
  return (
    <main className="page">
      <TopBar onBack={() => go({ at: 'home' })} />
      <h1 className="title">Our squares</h1>
      <p className="quiet">Squares you add join the {CATALOG.length} built-in ones, ready for any trip.</p>
      <button className="btn big" onClick={() => setEdit('new')}>Make a new square</button>
      <input type="search" className="find" aria-label="Search all squares" placeholder="Search all squares" value={query} onChange={(e) => setQuery(e.target.value)} />
      {mine.length > 0 && <ul className="list plain">{mine.map((i) => (
        <li key={i.id}><Ink icon={i.icon} /><span><b>{i.name}</b>{i.off ? <span className="quiet">Left off new boards</span> : i.madeFor && <span className="quiet">For {i.madeFor}</span>}</span>
          {removing === i.id ? <><button className="link danger" onClick={() => dropItem(i.id)}>Remove</button><button className="link" onClick={() => setRemoving('')}>Keep</button></>
            : <><button className="link" onClick={() => setEdit(i)} aria-label={`Edit ${i.name}`}>Edit</button><button className="link" onClick={() => setRemoving(i.id)} aria-label={`Remove ${i.name}`}>Remove</button></>}
        </li>))}</ul>}
      <h2>Built in</h2>
      <p className="quiet">Tap one to change its season, how easy it is to find, or leave it off new boards.</p>
      <div className="picks">{builtIn.map((i) => <button key={i.id} className={i.off ? 'left' : ''} onClick={() => setEdit(i)}><Ink icon={i.icon} /><span>{i.name}</span>{i.off && <em>Off</em>}</button>)}</div>
      {!mine.length && !builtIn.length && <p className="quiet">Nothing matches.</p>}
      {edit && <NewSquare edit={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onSave={() => setEdit(null)} />}
    </main>
  )
}
