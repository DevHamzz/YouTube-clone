import { createContext, useCallback, useContext, useRef, useState } from 'react'

const Ctx = createContext(() => {})

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const counter = useRef(0)

  const toast = useCallback((text) => {
    const id = ++counter.current
    setItems((list) => [...list.slice(-2), { id, text }])
    setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 2800)
  }, [])

  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className="toast">
            <i className="led led--yellow is-on" />
            <span>{i.text}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
