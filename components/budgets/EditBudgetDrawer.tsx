'use client';

import { useState, useEffect } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { X, Plus, Trash2 } from 'lucide-react';
import Select from '@/components/ui/Select';
import { useCategories } from '@/lib/categories';

interface CategoryLimit {
  category: string;
  limit: string;
  /** Carry what's left (or overspent) into the next months. */
  rollover: boolean;
}

interface EditBudgetDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  month: string;
  onSuccess: () => void;
}

/**
 * 'all' limits apply to every month and are the same limits the mobile app
 * edits. A month-specific set overrides them for that month only.
 */
type Scope = 'all' | 'month';

const defaultCategories = ['food', 'groceries', 'transport', 'shopping', 'bills', 'entertainment'];

export default function EditBudgetDrawer({
  isOpen,
  onClose,
  month,
  onSuccess,
}: EditBudgetDrawerProps) {
  const [categories, setCategories] = useState<CategoryLimit[]>([]);
  const [loading, setLoading] = useState(false);
  const [scope, setScope] = useState<Scope>('all');
  const target = scope === 'all' ? 'all' : month;
  const registry = useCategories();
  const categoryOptions = registry.parents('expense').map((p) => ({ value: p.id, label: p.name }));

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    api
      .get(`/budgets/${target}`)
      .then((res) => {
        if (cancelled) return;
        const rows: { category: string; limit: number; rollover?: boolean }[] = Array.isArray(res.data) ? res.data : [];
        setCategories(
          rows.length > 0
            ? rows.map((b) => ({ category: b.category, limit: b.limit.toString(), rollover: !!b.rollover }))
            : defaultCategories.map((c) => ({ category: c, limit: '', rollover: false })),
        );
      })
      .catch(() => {
        if (!cancelled) setCategories(defaultCategories.map((c) => ({ category: c, limit: '', rollover: false })));
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, target]);

  const handleSave = async () => {
    // An empty list is allowed: it clears this scope's limits.
    const validCategories = categories.filter((c) => c.category && c.limit && Number(c.limit) > 0);
    const keys = validCategories.map((c) => c.category);
    if (new Set(keys).size !== keys.length) {
      toast.error('Each category can only have one limit');
      return;
    }
    setLoading(true);
    try {
      await api.put(`/budgets/${target}`, {
        budgets: validCategories.map((c) => ({
          category: c.category,
          limit: Number(c.limit),
          rollover: c.rollover,
        })),
      });
      toast.success('Budgets saved!');
      onSuccess();
      onClose();
    } catch {
      toast.error('Failed to save budgets');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-[#0D1B3E]/40 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-white h-full animate-slide-in-right flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E7EF]">
          <div>
            <h2 className="text-base font-semibold text-[#0D1B3E]">Set Budgets</h2>
            <p className="text-xs text-[#7B8399]">
              {scope === 'all' ? 'Every month (also used by the mobile app)' : `Only ${month}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#EEF1F8] text-[#7B8399] hover:text-[#0D1B3E] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Category list */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F4F6FA] p-1 mb-2" role="radiogroup" aria-label="Budget scope">
            {([
              ['all', 'Every month'],
              ['month', `Only ${month}`],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={scope === value}
                onClick={() => setScope(value)}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  scope === value ? 'bg-white text-[#0D1B3E] shadow-sm' : 'text-[#7B8399]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {categories.map((cat, i) => (
            <div key={i} className="flex items-end gap-2">
              <div className="flex-1">
                <Select
                  id={`budget-category-${i}`}
                  label={i === 0 ? 'Category' : undefined}
                  options={categoryOptions}
                  value={cat.category}
                  onChange={(e) => {
                    const updated = [...categories];
                    updated[i].category = e.target.value;
                    setCategories(updated);
                  }}
                  placeholder="Select category"
                />
              </div>
              <div className="w-28">
                <Input
                  id={`budget-limit-${i}`}
                  label={i === 0 ? 'Limit (₹)' : undefined}
                  type="number"
                  min="0"
                  value={cat.limit}
                  onChange={(e) => {
                    const updated = [...categories];
                    updated[i].limit = e.target.value;
                    setCategories(updated);
                  }}
                  placeholder="0"
                />
              </div>
              <label
                className="flex flex-col items-center gap-1 mb-1 text-[10px] font-medium text-[#7B8399] cursor-pointer"
                title="Carry what's left (or overspent) into next month"
              >
                {i === 0 && <span>Roll over</span>}
                <input
                  type="checkbox"
                  checked={cat.rollover}
                  onChange={(e) => {
                    const updated = [...categories];
                    updated[i].rollover = e.target.checked;
                    setCategories(updated);
                  }}
                  className="h-4 w-4 accent-[#3D7FE8]"
                />
              </label>
              <button
                onClick={() => setCategories(categories.filter((_, j) => j !== i))}
                className="p-2 mb-0.5 rounded-lg hover:bg-[#C0293E]/10 text-[#7B8399] hover:text-[#C0293E] transition-colors"
                aria-label="Remove category"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <button
            onClick={() => setCategories([...categories, { category: '', limit: '', rollover: false }])}
            className="flex items-center gap-2 text-sm text-[#3D7FE8] hover:text-[#2d6fd8] transition-colors py-2"
          >
            <Plus size={15} />
            Add category
          </button>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[#E4E7EF] flex gap-3">
          <Button variant="ghost" fullWidth onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button fullWidth loading={loading} onClick={handleSave} id="budget-save-btn">
            Save Budgets
          </Button>
        </div>
      </div>
    </div>
  );
}
