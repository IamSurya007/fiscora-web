'use client';

import { QRCodeSVG } from 'qrcode.react';
import { Smartphone } from 'lucide-react';

/**
 * QR code for the APK, so a visitor on a laptop can install on their phone.
 */
export default function DownloadQr({ url }: { url: string }) {
  return (
    <div className="flex items-center gap-4 p-4 rounded-2xl bg-white border border-border-light">
      <div className="p-2 rounded-xl bg-white border border-border-light shrink-0">
        <QRCodeSVG value={url} size={96} fgColor="currentColor" level="M" title="QR code to download the Fiscora APK" />
      </div>
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-navy">
          <Smartphone size={15} className="text-link" />
          On a computer?
        </p>
        <p className="text-xs text-text-secondary mt-1 leading-relaxed">
          Scan this with your Android phone&apos;s camera to download the APK straight to it.
        </p>
      </div>
    </div>
  );
}
