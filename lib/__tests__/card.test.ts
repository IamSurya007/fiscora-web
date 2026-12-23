import { describe, expect, it } from 'vitest';
import { buildVCard, displayWebsite, safeWebsite, upiLink, vCardFileName, type PublicCard } from '@/lib/card';

const card: PublicCard = {
  name: 'Asha Devi Rao', title: 'Owner', businessName: 'Rao, Sons; Co', tagline: 'Fresh daily', phone: '9876543210',
  email: 'a@rao.in', website: 'https://rao.in/', address: '1 Main Rd\nHubli', upiId: 'asha@okhdfc', gstin: null, theme: 'navy',
};

describe('buildVCard', () => {
  it('writes a contact phones can import', () => {
    const lines = buildVCard(card, 'https://x.test/c/1').split('\r\n');
    expect(lines).toEqual([
      'BEGIN:VCARD', 'VERSION:3.0', 'N:Rao;Asha Devi;;;', 'FN:Asha Devi Rao', 'ORG:Rao\\, Sons\\; Co', 'TITLE:Owner',
      'TEL;TYPE=CELL:+919876543210', 'EMAIL;TYPE=INTERNET:a@rao.in', 'URL:https://rao.in/',
      'ADR;TYPE=WORK:;;1 Main Rd\\nHubli;;;;', 'NOTE:Fresh daily\\nhttps://x.test/c/1', 'END:VCARD', '',
    ]);
  });

  it('cannot be broken out of with a newline', () => {
    const v = buildVCard({ ...card, name: 'A\r\nTEL:000', title: 'x\rURL:evil' });
    expect(v.split(/\r\n|\r|\n/).filter((l) => l.startsWith('TEL:') || l === 'URL:evil')).toEqual([]);
  });

  it('works with only a business name', () => {
    const v = buildVCard({ ...card, name: null, title: null, phone: null, email: null, website: null, address: null, tagline: null });
    expect(v).toBe('BEGIN:VCARD\r\nVERSION:3.0\r\nN:;;;;\r\nFN:Rao\\, Sons\\; Co\r\nORG:Rao\\, Sons\\; Co\r\nEND:VCARD\r\n');
  });
});

describe('card links', () => {
  it('only links to web pages', () => {
    expect(safeWebsite('https://rao.in')).toBe('https://rao.in');
    expect(safeWebsite('javascript:alert(1)')).toBeNull();
    expect(displayWebsite('https://www.rao.in/')).toBe('rao.in');
  });
  it('encodes the UPI payee', () => {
    expect(upiLink(card)).toBe('upi://pay?pa=asha%40okhdfc&pn=Rao%2C%20Sons%3B%20Co&cu=INR');
  });
  it('makes a plain file name', () => {
    expect(vCardFileName(card)).toBe('asha-devi-rao.vcf');
    expect(vCardFileName({ ...card, name: 'आशा', businessName: null })).toBe('contact.vcf');
  });
});
