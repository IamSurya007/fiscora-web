import type { Metadata } from 'next';
import View from './view';

export const metadata: Metadata = { title: 'Business' };

export default function Page() {
  return <View />;
}
