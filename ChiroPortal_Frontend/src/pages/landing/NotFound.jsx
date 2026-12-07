import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="container-page flex flex-col items-start gap-4 py-24">
      <h1 className="text-4xl font-bold">Page not found</h1>
      <p className="text-muted">The page you’re looking for doesn’t exist.</p>
      <Link to="/" className="btn-navy">Back to home</Link>
    </section>
  )
}
