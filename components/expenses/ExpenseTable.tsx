'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { formatDate } from '@/lib/formatters';
import { useFormatINR } from '@/context/HideAmountsContext';
import { SkeletonTable } from '@/components/ui/Skeleton';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { Pencil, Trash2, AlertCircle, EyeOff, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Expense } from '@/types';
import { useCategories } from '@/lib/categories';
import CategoryIcon from '@/components/categories/CategoryIcon';

interface ExpenseTableProps {
  filters: { category?: string; source?: string; month?: string; q?: string; needsReview?: boolean };
  onEdit: (expense: Expense) => void;
  refreshKey: number;
}

const methodColors: Record<string, 'default' | 'paid' | 'ok'> = {
  CASH: 'default',
  UPI: 'paid',
  CARD: 'ok',
  NET_BANKING: 'default',
  CHEQUE: 'default',
};

export default function ExpenseTable({ filters, onEdit, refreshKey }: ExpenseTableProps) {
  const formatINR = useFormatINR();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const categories = useCategories();
  // The API pages by cursor (the last row's id), newest first, up to 100 rows.
  const limit = 50;

  const fetchPage = async (cursor?: string): Promise<Expense[]> => {
    const params: Record<string, string | number> = { limit };
    if (cursor) params.cursor = cursor;
    if (filters.category) params.categoryId = filters.category;
    if (filters.source) params.source = filters.source;
    // A search spans all months; otherwise list the selected month.
    if (filters.q?.trim()) params.q = filters.q.trim();
    else if (filters.month) params.month = filters.month;
    if (filters.needsReview) params.needsReview = 'true';
    const res = await api.get('/expenses', { params });
    const rows: Expense[] = Array.isArray(res.data) ? res.data : res.data.data || [];
    setHasMore(rows.length === limit);
    return rows;
  };

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      setExpenses(await fetchPage());
    } catch {
      toast.error('Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    const last = expenses[expenses.length - 1];
    if (!last) return;
    setLoadingMore(true);
    try {
      const rows = await fetchPage(last.id);
      setExpenses((prev) => [...prev, ...rows]);
    } catch {
      toast.error('Failed to load more expenses');
    } finally {
      setLoadingMore(false);
    }
  };

  // Debounced so typing a search doesn't send a request per keystroke.
  useEffect(() => {
    const t = setTimeout(fetchExpenses, filters.q ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, refreshKey]);

  const approve = async (ids: string[]) => {
    try {
      await Promise.all(ids.map((id) => api.patch(`/expenses/${id}`, { needsReview: false })));
      setExpenses((prev) =>
        filters.needsReview
          ? prev.filter((e) => !ids.includes(e.id))
          : prev.map((e) => (ids.includes(e.id) ? { ...e, needsReview: false } : e)),
      );
      toast.success(ids.length === 1 ? 'Transaction approved' : `${ids.length} transactions approved`);
    } catch {
      toast.error('Could not approve');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this expense?')) return;
    setDeletingId(id);
    try {
      await api.delete(`/expenses/${id}`);
      toast.success('Expense deleted');
      fetchExpenses();
    } catch {
      toast.error('Failed to delete expense');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return <SkeletonTable rows={8} cols={5} />;

  if (expenses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle size={36} className="text-[#E4E7EF] mb-3" />
        <p className="text-sm font-medium text-[#7B8399]">No expenses found</p>
        <p className="text-xs text-[#7B8399]/70 mt-1">
          Try adjusting your filters or add a new expense
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm" id="expenses-table">
          <thead>
            <tr className="border-b border-[#E4E7EF]">
              {['Date', 'Merchant / Note', 'Category', 'Method / Status', 'Amount', ''].map((h) => (
                <th
                  key={h}
                  className="text-left text-xs font-medium text-[#7B8399] py-3 px-2 first:pl-0 last:pr-0"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EF]">
            {expenses.map((expense) => {
              const isExcluded =
                expense.isCountedAsSpend === false || expense.is_counted_as_spend === false;
              return (
                <tr key={expense.id} className="group hover:bg-[#ECEEF4]/50 transition-colors">
                  <td className="py-3 px-2 pl-0 text-xs text-[#7B8399] whitespace-nowrap">
                    {formatDate(expense.date)}
                  </td>
                  <td className="py-3 px-2">
                    <p className="font-medium text-[#0D1B3E]">
                      {expense.merchant || categories.label(expense)}
                    </p>
                    {expense.note && (
                      <p className="text-xs text-[#7B8399] truncate max-w-[200px]">{expense.note}</p>
                    )}
                  </td>
                  <td className="py-3 px-2">
                    {(() => {
                      const { parent, sub } = categories.resolve(expense);
                      return (
                        <span className="inline-flex items-center gap-2 text-xs text-[#0D1B3E]">
                          <CategoryIcon category={sub ?? parent} size={26} />
                          <span className="leading-tight">
                            <span className="block font-medium">{sub?.name ?? parent.name}</span>
                            {sub && <span className="block text-[10px] text-[#7B8399]">{parent.name}</span>}
                          </span>
                        </span>
                      );
                    })()}
                  </td>
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant={methodColors[expense.method] || 'default'}>
                        {expense.method}
                      </Badge>
                      {isExcluded && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded border border-gray-200" title="Excluded from monthly spend summary and budget limits">
                          <EyeOff size={10} />
                          Not Spend
                        </span>
                      )}
                    </div>
                  </td>
                  <td className={`py-3 px-2 font-semibold whitespace-nowrap ${expense.transferAccountId ? 'text-[#7B8399]' : isExcluded ? 'text-gray-400 line-through' : expense.amount < 0 ? 'text-[#1A7A4A]' : 'text-[#C0293E]'}`}>
                    {expense.transferAccountId ? '' : expense.amount < 0 ? '+' : '-'}{formatINR(Math.abs(expense.amount))}
                  </td>
                  <td className="py-3 px-2 pr-0">
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {expense.needsReview && (
                        <button
                          onClick={() => approve([expense.id])}
                          className="p-1.5 rounded-lg hover:bg-[#1A7A4A]/10 text-[#7B8399] hover:text-[#1A7A4A] transition-colors"
                          aria-label="Approve transaction"
                          title="Looks right"
                        >
                          <Check size={14} />
                        </button>
                      )}
                      <button
                        onClick={() => onEdit(expense)}
                        className="p-1.5 rounded-lg hover:bg-[#EEF1F8] text-[#7B8399] hover:text-[#3D7FE8] transition-colors"
                        aria-label="Edit expense"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => handleDelete(expense.id)}
                        disabled={deletingId === expense.id}
                        className="p-1.5 rounded-lg hover:bg-[#C0293E]/10 text-[#7B8399] hover:text-[#C0293E] transition-colors disabled:opacity-50"
                        aria-label="Delete expense"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {hasMore && (
        <div className="flex justify-center pt-4 border-t border-[#E4E7EF] mt-4">
          <Button variant="ghost" size="sm" onClick={loadMore} loading={loadingMore}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
