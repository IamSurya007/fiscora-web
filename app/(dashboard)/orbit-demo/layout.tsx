import { notFound } from 'next/navigation';

// Developer demo for the Orbit companion socket; not part of the product.
export default function OrbitDemoLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound();
  return children;
}
