import type { Metadata } from 'next';
import View from './view';

export const metadata: Metadata = { title: 'Bills' };

export default function Page() {
  return <View />;
}
