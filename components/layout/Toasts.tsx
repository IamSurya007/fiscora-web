'use client';

import { Toaster } from 'react-hot-toast';
import { useMedia } from '@/lib/useGet';

/** Bottom right on desktop; above the bottom bar where there is one. */
export default function Toasts() {
  const wide = useMedia('(min-width: 1024px)');
  return (
    <Toaster
      position={wide ? 'bottom-right' : 'bottom-center'}
      containerClassName="print:hidden"
      containerStyle={wide ? { inset: 24 } : { inset: '16px 16px calc(78px + env(safe-area-inset-bottom))' }}
      toastOptions={{
        duration: 5000,
        icon: null,
        className: 'surface !max-w-[420px] !rounded-field !bg-navy !px-4 !py-2.5 !text-body !text-white !shadow-float wrap-anywhere',
      }}
    />
  );
}
