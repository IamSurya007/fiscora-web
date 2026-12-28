import type { Metadata } from 'next';
import View from './view';

export const metadata: Metadata = { title: 'Customers' };

export default function Page() {
  return <View />;
}
