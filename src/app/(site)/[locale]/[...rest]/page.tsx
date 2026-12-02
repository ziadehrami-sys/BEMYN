import { notFound } from 'next/navigation';

// Unknown paths under a locale render the localised 404 inside the site layout.
export default function CatchAll() {
  notFound();
}
