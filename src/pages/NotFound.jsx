import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import { useDocumentTitle } from '../utils/hooks'

export default function NotFound() {
  useDocumentTitle('Page not found')
  return (
    <EmptyState title="404 — No signal" text="That page doesn't exist. Let's get you back to something good.">
      <Link to="/" className="keycap keycap--red">Back to home</Link>
    </EmptyState>
  )
}
