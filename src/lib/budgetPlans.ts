export interface BudgetItem {
  id: string;
  label: string;
  cost: string;
}

export interface BudgetCategory {
  min: number;
  max: number;
  items: BudgetItem[];
  plan?: { min: number; max: number; items: BudgetItem[] };
}

/** Keep a copy of generated values so user edits and removals survive plan refreshes. */
export function refreshPlanCosts(saved: BudgetCategory | undefined, defaults: BudgetCategory, oldPlanTotal = 0, currentTotal = 0): BudgetCategory {
  const previous = saved?.plan;
  const items = saved?.items ?? [];
  const byId = new Map(items.map(item => [item.id, item]));
  const prior = new Map(previous?.items.map(item => [item.id, item]));
  const generated = defaults.items.flatMap(item => {
    const before = prior.get(item.id);
    if (!before) return [item];
    const edited = byId.get(item.id);
    if (!edited) return [];
    return [{
      ...item,
      label: edited.label === before.label ? item.label : edited.label,
      cost: edited.cost === before.cost ? item.cost : edited.cost,
    }];
  });
  const range = (field: 'min' | 'max') => {
    const original = previous?.[field] ?? defaults[field] - currentTotal + oldPlanTotal;
    return saved && saved[field] !== original && (previous || saved[field] !== 0) ? saved[field] : defaults[field];
  };
  return {
    min: range('min'), max: range('max'),
    items: [...generated, ...items.filter(item => !item.id.startsWith('auto-'))],
    plan: { min: defaults.min, max: defaults.max, items: defaults.items },
  };
}
