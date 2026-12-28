'use client';

import { ArrowLeft, Check, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Row, Rows } from '@/components/ui/Card';
import { SearchField } from '@/components/ui/Field';
import Modal from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/States';
import type { Category, CategoryRegistry } from '@/lib/categories';
import { sameCategory, type CategoryValue } from '@/lib/transactions';
import CategoryIcon from './CategoryIcon';

const valueOf = (c: Category): CategoryValue =>
  c.parentId ? { categoryId: c.parentId, subcategoryId: c.id } : { categoryId: c.id, subcategoryId: null };

/** Search, recent, then every category of one kind; a parent opens its subcategories. */
export default function CategoryPicker({
  registry, kind, value, recent = [], onPick, onClose,
}: {
  registry: CategoryRegistry;
  kind: 'expense' | 'income';
  value: CategoryValue | null;
  recent?: CategoryValue[];
  onPick: (value: CategoryValue) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [parent, setParent] = useState<Category | null>(null);
  const parents = registry.parents(kind);
  const term = query.trim().toLowerCase();
  const found = term
    ? parents.flatMap((p) => [p, ...registry.childrenOf(p.id)]).filter((c) => c.name.toLowerCase().includes(term))
    : [];

  const row = (c: Category, caption?: string, title = c.name) => {
    const selected = sameCategory(valueOf(c), value);
    return (
      <Row
        key={c.id}
        icon={<CategoryIcon category={c} size={36} />}
        title={title}
        caption={caption}
        value={selected ? <Check size={18} aria-label="Selected" /> : undefined}
        onClick={() => onPick(valueOf(c))}
      />
    );
  };

  return (
    <Modal isOpen onClose={onClose} title={parent ? parent.name : 'Category'} guard={false} quietFocus>
      <div className="-mx-4 min-h-80 md:-mx-6 md:px-2">
        {parent ? (
          <>
            <button
              type="button"
              onClick={() => setParent(null)}
              className="tap mx-2 mb-1 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-meta font-medium text-link hover:bg-active-nav"
            >
              <ArrowLeft size={16} aria-hidden /> All categories
            </button>
            <Rows>
              {row(parent, undefined, `All of ${parent.name}`)}
              {registry.childrenOf(parent.id).map((c) => row(c))}
            </Rows>
          </>
        ) : (
          <>
            <SearchField label="Search categories" value={query} onChange={setQuery} onCard className="mx-4 mb-2" />
            {term ? (
              found.length ? (
                <Rows label="Results">{found.map((c) => row(c, c.parentId ? registry.byId(c.parentId)?.name : undefined))}</Rows>
              ) : (
                <EmptyState>No category called &quot;{query.trim()}&quot;.</EmptyState>
              )
            ) : (
              <>
                {recent.length > 0 && (
                  <>
                    <h3 className="px-4 pb-1 pt-2 text-meta font-medium text-text-secondary">Recent</h3>
                    <Rows label="Recent">
                      {recent.map((r) => {
                        const c = registry.byId(r.subcategoryId) ?? registry.byId(r.categoryId);
                        return c && row(c, c.parentId ? registry.byId(c.parentId)?.name : undefined);
                      })}
                    </Rows>
                  </>
                )}
                <h3 className="px-4 pb-1 pt-3 text-meta font-medium text-text-secondary">All</h3>
                <Rows label="All categories">
                  {parents.map((p) => {
                    const children = registry.childrenOf(p.id);
                    if (children.length === 0) return row(p);
                    return (
                      <Row
                        key={p.id}
                        icon={<CategoryIcon category={p} size={36} />}
                        title={p.name}
                        caption={children.map((c) => c.name).join(', ')}
                        value={
                          <span className="flex items-center gap-1 text-text-secondary">
                            {value?.categoryId === p.id && <Check size={18} aria-label="Selected" className="text-navy" />}
                            <ChevronRight size={18} aria-hidden />
                          </span>
                        }
                        onClick={() => setParent(p)}
                      />
                    );
                  })}
                </Rows>
              </>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
