import api from './api';
import { newId } from './useSave';

/** "Payments at this merchant go to this category", shared with the phone app. */
export interface MerchantRule {
  clientId: string;
  version: number;
  merchant: string;
  category: string;
  categoryId: string;
  subcategoryId: string;
}

export interface Chosen {
  categoryId: string;
  subcategoryId: string | null;
}

export const sameMerchant = (a?: string | null, b?: string | null) => !!a?.trim() && a.trim().toLowerCase() === b?.trim().toLowerCase();

/** All the user's rules, from the same place the phone app syncs them with. */
export async function loadRules(): Promise<MerchantRule[]> {
  const rules: MerchantRule[] = [];
  let since: string | undefined;
  for (let page = 0; page < 20; page++) {
    const { data } = await api.get<{ records?: MerchantRule[]; hasMore?: boolean; nextCursor?: string }>('/sync/category_rule', {
      params: { limit: 500, ...(since && { since }) },
    });
    rules.push(...(data.records ?? []));
    if (!data.hasMore || !data.nextCursor || data.nextCursor === since) break;
    since = data.nextCursor;
  }
  return rules;
}

async function push(clientId: string, operationType: 'CREATE' | 'UPDATE' | 'DELETE', clientVersion: number, payload?: object) {
  const { data } = await api.post<{ status?: string }[]>('/sync/category_rule/batch', {
    operations: [{ clientId, operationType, clientVersion, ...(payload && { payload }) }],
  });
  if (data[0]?.status !== 'applied') throw new Error('The rule was not saved');
}

const fields = ({ merchant, category, categoryId, subcategoryId }: Omit<MerchantRule, 'clientId' | 'version'>) => ({
  merchant,
  category,
  categoryId,
  subcategoryId,
});

/** Sets the rule for a merchant. Returns a function that puts back what was there before. */
export async function setMerchantRule(merchant: string, chosen: Chosen, categoryName: string): Promise<() => Promise<void>> {
  const before = (await loadRules()).find((r) => sameMerchant(r.merchant, merchant));
  const next = { merchant: before?.merchant ?? merchant.trim(), category: categoryName, categoryId: chosen.categoryId, subcategoryId: chosen.subcategoryId ?? '' };
  if (before) {
    await push(before.clientId, 'UPDATE', before.version + 1, next);
    return () => push(before.clientId, 'UPDATE', before.version + 2, fields(before));
  }
  const id = newId();
  await push(id, 'CREATE', 1, next);
  return () => push(id, 'DELETE', 2);
}
