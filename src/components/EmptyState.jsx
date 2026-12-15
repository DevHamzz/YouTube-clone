export default function EmptyState({ title, text, children }) {
  return (
    <div className="empty panel">
      <div className="empty__bars" aria-hidden="true" />
      <h2 className="empty__title">{title}</h2>
      {text && <p className="empty__text">{text}</p>}
      {children}
    </div>
  )
}
