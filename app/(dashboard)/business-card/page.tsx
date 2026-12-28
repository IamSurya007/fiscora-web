import type { Metadata } from 'next';
import View from './view';

export const metadata: Metadata = { title: 'Business card' };

export default function Page() {
  return <View />;
}
