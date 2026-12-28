import api, { apiMessage } from '@/lib/api';
import type { CategoryRegistry } from '@/lib/categories';
import { sameMerchant, setMerchantRule } from '@/lib/merchantRules';
import { notify } from '@/lib/notify';
import { categoryFields, categoryLabel, sameCategory, type CategoryValue } from '@/lib/transactions';
import type { Expense } from '@/types';
import { listOf } from './useTransactions';

type Show = (t: Expense) => void;

/** Files a transaction elsewhere in one step, teaches the merchant's rule and offers Undo. */
export async function changeCategory(t: Expense, value: CategoryValue, categories: CategoryRegistry, show: Show): Promise<boolean> {
  const before = {
    category: t.category,
    categoryId: t.categoryId ?? undefined,
    subcategoryId: t.subcategoryId ?? undefined,
    subcategory: t.subcategory ?? undefined,
    needsReview: !!t.needsReview,
  };
  const name = categoryLabel(value, categories);
  show({ ...t, ...categoryFields(value, categories), subcategoryId: value.subcategoryId, needsReview: false });
  try {
    const { data } = await api.patch<Expense>(`/expenses/${t.id}`, { ...categoryFields(value, categories), needsReview: false });
    show(data);
  } catch (err) {
    show(t);
    notify.error(apiMessage(err, "Couldn't change the category."));
    return false;
  }

  const merchant = t.merchant?.trim();
  let undoRule: (() => Promise<void>) | undefined;
  if (merchant) {
    // The transaction is saved either way; the message only promises what worked.
    undoRule = await setMerchantRule(merchant, value, categoryFields(value, categories).category).catch(() => undefined);
  }
  const undo = async () => {
    try {
      const { data } = await api.patch<Expense>(`/expenses/${t.id}`, before);
      show(data);
      await undoRule?.();
      notify.success('Change undone');
    } catch (err) {
      notify.error(apiMessage(err, "Couldn't undo the change."));
    }
  };
  notify.action(undoRule ? `Moved to ${name}. New payments at ${merchant} will go there too.` : `Moved to ${name}.`, 'Undo', () => void undo());
  return true;
}

/** The other payments at the same merchant that are filed elsewhere. */
export async function othersAtMerchant(t: Expense, value: CategoryValue): Promise<Expense[]> {
  const merchant = t.merchant?.trim();
  if (!merchant) return [];
  const found: Expense[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const { data } = await api.get<Expense[] | { data: Expense[] }>('/expenses', {
      params: { q: merchant.slice(0, 100), limit: 100, ...(cursor && { cursor }) },
    });
    const rows = listOf(data);
    found.push(...rows);
    cursor = rows.at(-1)?.id;
    if (rows.length < 100) break;
  }
  return found.filter(
    (o) =>
      o.id !== t.id &&
      sameMerchant(o.merchant, merchant) &&
      !o.transferAccountId &&
      !(o.splits && o.splits.length > 1) &&
      o.amount < 0 === t.amount < 0 &&
      !sameCategory({ categoryId: o.categoryId ?? '', subcategoryId: o.subcategoryId ?? null }, value),
  );
}

/** Runs [save] for each, a few at a time. Says which ones worked. */
export async function saveEach(ids: string[], save: (id: string) => Promise<unknown>): Promise<{ done: string[]; failed: number }> {
  const done: string[] = [];
  for (let i = 0; i < ids.length; i += 5) {
    const batch = ids.slice(i, i + 5);
    const results = await Promise.allSettled(batch.map(save));
    results.forEach((r, n) => r.status === 'fulfilled' && done.push(batch[n]));
  }
  return { done, failed: ids.length - done.length };
}
