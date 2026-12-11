'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import PartyModal from '@/components/customers/PartyModal';
import BusinessProfileModal from '@/components/customers/BusinessProfileModal';
import StatusPill from '@/components/customers/StatusPill';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/formatters';
import { useFormatINR } from '@/context/HideAmountsContext';
import type { InvoiceSummary, Party } from '@/lib/ledger';
import { Plus, Users, TrendingUp, TrendingDown, AlertCircle, Building2, FileText, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';

export default function CustomersPage() {
  const formatINR = useFormatINR();
  const [parties, setParties] = useState<Party[]>([]);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [search, setSearch] = useState('');

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [p, i] = await Promise.all([api.get<Party[]>('/parties'), api.get<InvoiceSummary[]>('/invoices')]);
      setParties(p.data ?? []);
      setInvoices(i.data ?? []);
    } catch {
      toast.error('Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const receivable = parties.reduce((s, p) => s + Math.max(p.balance, 0), 0);
  const advance = parties.reduce((s, p) => s + Math.max(-p.balance, 0), 0);
  const unpaid = invoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.total, 0);
  const shown = parties.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0D1B3E]">Customers</h1>
          <p className="text-sm text-[#7B8399] mt-1">Udhaar ledger and invoices for your business</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowProfile(true)} id="business-profile-btn">
            <Building2 size={15} />
            Business profile
          </Button>
          <Button size="sm" onClick={() => setShowAdd(true)} id="add-party-btn">
            <Plus size={15} />
            Add customer
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'You will get', value: receivable, icon: <TrendingUp size={18} className="text-[#1A7A4A]" />, color: '#1A7A4A' },
          { label: 'Advance received', value: advance, icon: <TrendingDown size={18} className="text-[#C0293E]" />, color: '#C0293E' },
          { label: 'Unpaid invoices', value: unpaid, icon: <FileText size={18} className="text-[#3D7FE8]" />, color: '#3D7FE8' },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-[#7B8399]">{label}</p>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
                {icon}
              </div>
            </div>
            {loading ? <Skeleton className="h-7 w-28" /> : (
              <p className="text-xl font-bold" style={{ color }}>{formatINR(value)}</p>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 card p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-sm font-semibold text-[#0D1B3E]">All customers</h3>
            <div className="w-48">
              <Input id="party-search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          {loading ? (
            <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : shown.length === 0 ? (
            <div className="text-center py-10">
              <Users size={32} className="text-[#E4E7EF] mx-auto mb-2" />
              <p className="text-sm text-[#7B8399]">{parties.length ? 'No matches' : 'No customers yet'}</p>
            </div>
          ) : (
            <div className="space-y-2" id="parties-list">
              {shown.map((p) => (
                <Link
                  key={p.id}
                  href={`/customers/${p.id}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-[#F0F2F6] hover:bg-[#EEF1F8] transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#3D7FE8]/10 flex items-center justify-center flex-shrink-0 text-sm font-bold text-[#3D7FE8]">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#0D1B3E] truncate">{p.name}</p>
                    <p className="text-xs text-[#7B8399]">
                      {p.phone ? `+91 ${p.phone}` : 'No phone'}
                      {p.gstin && ` · ${p.gstin}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-bold ${p.balance > 0 ? 'text-[#1A7A4A]' : p.balance < 0 ? 'text-[#C0293E]' : 'text-[#7B8399]'}`}>
                      {formatINR(Math.abs(p.balance))}
                    </p>
                    <p className="text-xs text-[#7B8399]">
                      {p.balance > 0 ? 'You will get' : p.balance < 0 ? 'Advance' : 'Settled'}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-[#7B8399]" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-[#0D1B3E] mb-4">Recent invoices</h3>
          {loading ? (
            <div className="space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : invoices.length === 0 ? (
            <div className="text-center py-8">
              <AlertCircle size={28} className="text-[#E4E7EF] mx-auto mb-2" />
              <p className="text-sm text-[#7B8399]">No invoices yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {invoices.slice(0, 8).map((inv) => (
                <Link
                  key={inv.id}
                  href={`/customers/invoices/${inv.id}`}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F0F2F6] hover:bg-[#EEF1F8] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0D1B3E] truncate">{inv.number}</p>
                    <p className="text-xs text-[#7B8399] truncate">{inv.partyName} · {formatDate(inv.date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-[#0D1B3E]">{formatINR(inv.total)}</p>
                    <StatusPill status={inv.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <PartyModal
        key={showAdd ? 'add-open' : 'add-closed'}
        isOpen={showAdd}
        onClose={() => setShowAdd(false)}
        onSaved={() => { setShowAdd(false); fetchAll(); }}
      />
      <BusinessProfileModal isOpen={showProfile} onClose={() => setShowProfile(false)} />
    </div>
  );
}
