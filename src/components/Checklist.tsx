import { useState, useMemo, useEffect, useRef } from 'react';
import { Plus, Trash2, RefreshCw, Package, ClipboardList, CalendarDays, Layers, Edit2, Save, X } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { loadFromStorage, saveToStorage } from '../lib/storageResilience';
import { hapticTap } from '../lib/haptics';
import { useAuth } from '../contexts/AuthContext';
import type { Itinerary } from '../data';
import { defaultChecklistFor, type ChecklistCategory, type ChecklistItem } from '../lib/checklistPacks';
import { LocalGuide } from './LocalGuide';
import { CityStage } from './city/CityStage';
import type { ModelScene } from '../lib/cityScenes';
import { tripPlaces } from '../lib/trips';
import { PageHeader } from './ui/PageHeader';

type Category = ChecklistCategory;

const CategoryIcon = ({ category, className }: { category: Category | 'All', className?: string }) => {
  switch (category) {
    case 'Packing': return <Package className={className} />;
    case 'Pre-trip': return <ClipboardList className={className} />;
    case 'Daily': return <CalendarDays className={className} />;
    default: return <Layers className={className} />;
  }
};

export const Checklist = ({ itineraryId = 'default', itinerary }: { itineraryId?: string; itinerary: Pick<Itinerary, 'homeCountry' | 'destinationCountries'> }) => {
  const { user, isDemoUser, isLocalTestUser } = useAuth();
  const placesKey = `${itinerary.homeCountry ?? ''}>${(itinerary.destinationCountries ?? []).join(',')}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const defaultItems = useMemo(() => defaultChecklistFor(itinerary), [placesKey]);
  const [items, setItems] = useState<ChecklistItem[]>(defaultItems);
  const [activeCategory, setActiveCategory] = useState<Category | 'All'>('All');
  const [newItemText, setNewItemText] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<Category>('Packing');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingCategory, setEditingCategory] = useState<Category>('Packing');
  const checklistId = `checklist-${itineraryId}`;
  const checklistStorageKey = `checklist-data-${itineraryId}`;
  const checklistSyncReadyRef = useRef(false);
  const hasLocalChecklistRef = useRef(false);
  /** The list as last read from storage: saving it again would change nothing. */
  const loadedItemsRef = useRef<ChecklistItem[] | null>(null);
  /**
   * True from loading until the next save check, which still sees the list
   * from before the load and must not write it over the one just loaded.
   */
  const justLoadedRef = useRef(false);

  // Load checklist from Supabase/LocalStorage
  useEffect(() => {
    checklistSyncReadyRef.current = false;
    hasLocalChecklistRef.current = false;
    // 1. Try local storage first for instant load
    const saved = loadFromStorage<ChecklistItem[]>(checklistStorageKey);
    justLoadedRef.current = true;
    if (saved) {
      loadedItemsRef.current = saved;
      setItems(saved);
      hasLocalChecklistRef.current = true;
    } else {
      // A trip with no list yet starts from its own defaults, not the last trip's list.
      loadedItemsRef.current = defaultItems;
      setItems(defaultItems);
    }

    // 2. Sync with Supabase if configured
    if (isSupabaseConfigured() && user && !isDemoUser && !isLocalTestUser) {
      const fetchChecklist = async () => {
        const { data, error } = await supabase
          .from('checklists')
          .select('data')
          .eq('user_id', user.id)
          .eq('id', checklistId)
          .single();

        if (data && data.data) {
          // Check if remote data is different to avoid unnecessary re-renders
          setItems(prev => {
            if (JSON.stringify(prev) !== JSON.stringify(data.data)) {
              saveToStorage(checklistStorageKey, data.data);
              return data.data;
            }
            return prev;
          });
          hasLocalChecklistRef.current = true;
          checklistSyncReadyRef.current = true;
        } else if (error && error.code === 'PGRST116') {
          checklistSyncReadyRef.current = true;
        } else if (error && error.code !== 'PGRST116') {
          console.error('Error fetching checklist:', error);
        }
      };
      fetchChecklist();

      // Real-time subscription
      const subscription = supabase
        .channel(`checklists-${checklistId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'checklists', filter: `id=eq.${checklistId}` }, (payload) => {
          const nextPayload = payload.new as { data?: ChecklistItem[] } | null;
          if (nextPayload?.data) {
            const newData = nextPayload.data;
            setItems(prev => {
              // Deep comparison to prevent loops
              if (JSON.stringify(prev) !== JSON.stringify(newData)) {
                saveToStorage(checklistStorageKey, newData);
                return newData;
              }
              return prev;
            });
          }
        })
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
    checklistSyncReadyRef.current = true;
  }, [user?.id, isDemoUser, isLocalTestUser, checklistId, checklistStorageKey]);

  // The other phone (or another tab) changed this list.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== checklistStorageKey || !event.newValue) return;
      const incoming = loadFromStorage<ChecklistItem[]>(checklistStorageKey);
      if (!incoming) return;
      hasLocalChecklistRef.current = true;
      loadedItemsRef.current = incoming;
      setItems((prev) => (JSON.stringify(prev) === JSON.stringify(incoming) ? prev : incoming));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [checklistStorageKey]);

  // Save changes to Supabase/LocalStorage
  useEffect(() => {
    if (!checklistSyncReadyRef.current) return;
    if (justLoadedRef.current) {
      justLoadedRef.current = false;
      // Still the list from before the load (another trip's, or the defaults).
      if (items !== loadedItemsRef.current) return;
    }
    // Just loaded (or just arrived from the other phone): already saved.
    if (items === loadedItemsRef.current) return;
    // Save to local storage immediately
    saveToStorage(checklistStorageKey, items);
    if (!hasLocalChecklistRef.current && JSON.stringify(items) === JSON.stringify(defaultItems)) return;
    hasLocalChecklistRef.current = true;

    // Sync to Supabase with debounce
    if (isSupabaseConfigured() && user && !isDemoUser && !isLocalTestUser) {
      const syncToSupabase = async () => {
        const { error } = await supabase
          .from('checklists')
          .upsert({ id: checklistId, user_id: user.id, data: items, updated_at: new Date().toISOString() });
        
        if (error) console.error('Error syncing checklist:', error);
      };

      const timeoutId = setTimeout(syncToSupabase, 1000);
      return () => clearTimeout(timeoutId);
    }
  }, [items, user?.id, isDemoUser, isLocalTestUser, checklistId, checklistStorageKey, defaultItems]);

  const categories: (Category | 'All')[] = ['All', 'Packing', 'Pre-trip', 'Daily'];

  /** The keyboard is up: the model gives its room to the page. */
  const [isTyping, setIsTyping] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  /** The last thing ticked or unticked here: the model shows its plot. */
  const [lastPressed, setLastPressed] = useState<string>();
  const toggleItem = (id: string) => {
    hapticTap();
    setLastPressed(id);
    setItems(items.map(item =>
      item.id === id ? { ...item, completed: !item.completed } : item
    ));
  };

  const deleteItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
    if (editingItemId === id) {
      setEditingItemId(null);
      setEditingText('');
    }
  };

  const addItem = () => {
    if (!newItemText.trim()) return;
    const newItem: ChecklistItem = {
      id: Date.now().toString(),
      text: newItemText,
      category: newItemCategory,
      completed: false,
      isCustom: true
    };
    setItems([newItem, ...items]);
    setNewItemText('');
  };

  const startEditItem = (item: ChecklistItem) => {
    setEditingItemId(item.id);
    setEditingText(item.text);
    setEditingCategory(item.category);
  };

  const saveEditItem = (id: string) => {
    const nextText = editingText.trim();
    if (!nextText) return;
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, text: nextText, category: editingCategory }
          : item
      )
    );
    setEditingItemId(null);
    setEditingText('');
  };

  const cancelEditItem = () => {
    setEditingItemId(null);
    setEditingText('');
  };

  const resetProgress = () => {
    if (window.confirm('Untick every item? Nothing is deleted.')) {
      setItems(items.map(item => ({ ...item, completed: false })));
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => activeCategory === 'All' || item.category === activeCategory);
  }, [items, activeCategory]);

  const progress = Math.round((items.filter(i => i.completed).length / items.length) * 100) || 0;

  /* A plot for each thing on the list: ticking it puts up its building. */
  const { home, destinations } = tripPlaces(itinerary);
  const country = destinations.find((code) => code !== home) ?? destinations[0];
  const plots = JSON.stringify(items.map(({ id, completed }) => ({ key: id, done: completed })));
  const scene = useMemo((): ModelScene => ({ kind: 'checklist', plots: JSON.parse(plots), country, last: lastPressed }), [plots, country, lastPressed]);
  /** The thing whose plot was tapped. */
  const [pickedItem, setPickedItem] = useState<string | null>(null);
  const showItem = (id: string) => {
    setActiveCategory('All');
    setPickedItem(id);
    window.setTimeout(() => document.getElementById(`item-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
  };

  return (
    <div className="model-page">
      <CityStage scene={scene} onPick={showItem} size="short" stays={editingItemId === null && !isTyping} />
      <div className="model-body space-y-6">
      <PageHeader title="Checklist" subtitle="Every thing you tick puts up a building." />

      {/* How much is done */}
      <div>
        <div className="flex justify-between items-baseline gap-2 mb-2.5">
          <span className="font-bold text-lg" style={{ color: 'var(--ink)', letterSpacing: '-0.02em' }}>
            {items.filter((i) => i.completed).length} of {items.length} done
          </span>
          <span className="text-lg font-bold tabular-nums" style={{ color: 'var(--accent)' }}>{progress}%</span>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--fill)' }}>
          <div className="h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${progress}%`, backgroundColor: 'var(--accent)' }} />
        </div>
      </div>

      {/* Controls */}
      <div className="space-y-4">
        <div className="space-y-5">
          {/* Filters */}
          <div>
            <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  aria-pressed={activeCategory === cat}
                  className="filter-chip !px-1 sm:!px-4 lg:!px-3"
                >
                  <CategoryIcon category={cat} className="hidden sm:block w-3.5 h-3.5 md:w-4 md:h-4" />
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Add Item */}
          {isAdding && <div className="space-y-2 min-w-0" onFocus={() => setIsTyping(true)} onBlur={() => setIsTyping(false)}>
             <label htmlFor="checklist-new-item" className="block text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>What to add</label>
             <div className="flex flex-col sm:flex-row gap-2 min-w-0">
               <input
                 id="checklist-new-item"
                 type="text"
                 autoFocus
                 value={newItemText}
                 onChange={(e) => setNewItemText(e.target.value)}
                 onKeyDown={(e) => e.key === 'Enter' && addItem()}
                 placeholder="For example, power bank"
                 className="editorial-input h-11 flex-1 min-w-0"
               />
               <div className="flex gap-2 shrink-0">
                 {/* The field styles fill their box, so the box sets the width. */}
                 <div className="flex-1 sm:flex-none sm:w-36">
                   <select
                     value={newItemCategory}
                     onChange={(e) => setNewItemCategory(e.target.value as Category)}
                     aria-label="Category for the new item"
                     className="editorial-select h-11"
                   >
                     <option value="Packing">Packing</option>
                     <option value="Pre-trip">Pre-trip</option>
                     <option value="Daily">Daily</option>
                   </select>
                 </div>
                 <button
                   type="button"
                   onClick={addItem}
                   disabled={!newItemText.trim()}
                   className="pill-btn pill-primary h-11 shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
                 >
                   <Plus className="w-4 h-4" /> Add
                 </button>
               </div>
             </div>
          </div>}
        </div>

        <div className="flex items-center justify-between gap-3">
           <button type="button" onClick={() => setIsAdding(!isAdding)} aria-expanded={isAdding} className="pill-btn pill-sm pill-ghost">
             {isAdding ? <X className="w-4 h-4" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
             {isAdding ? 'Done adding' : 'Add your own'}
           </button>
           <button 
             onClick={resetProgress}
             className="min-h-11 text-[15px] font-medium flex items-center gap-1.5 transition-colors hover:text-[var(--accent)]"
             style={{ color: 'var(--ink-muted)' }}
           >
             <RefreshCw className="w-3.5 h-3.5" /> Untick everything
           </button>
        </div>
      </div>

      {/* Checklist Grid */}
      <motion.div 
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 0 },
          visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
        }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-x-10 !mt-1"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <AnimatePresence mode="popLayout">
          {filteredItems.map(item => (
            <motion.div
              layout
              key={item.id}
              variants={{
                hidden: { opacity: 0, y: 10 },
                visible: { opacity: 1, y: 0 }
              }}
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, scale: 0.95 }}
              id={`item-${item.id}`}
              className="py-3 flex items-start gap-3.5 cursor-pointer select-none clears-stage"
              style={{ borderBottom: '1px solid var(--border)', color: pickedItem === item.id ? 'var(--accent)' : 'var(--ink)' }}
              onClick={() => {
                if (editingItemId === item.id) return;
                toggleItem(item.id);
              }}
            >
              {/* The whole row ticks the item; the box is there for the keyboard and screen readers. */}
              <button
                type="button"
                role="checkbox"
                aria-checked={item.completed}
                aria-label={item.text}
                data-checked={item.completed}
                className="editorial-checkbox mt-0.5"
              />
              
              <div className="flex-1 min-w-0">
                {editingItemId === item.id ? (
                  <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="editorial-input is-compact"
                    />
                    <select
                      value={editingCategory}
                      onChange={(e) => setEditingCategory(e.target.value as Category)}
                      className="editorial-input is-compact"
                    >
                      <option value="Packing">Packing</option>
                      <option value="Pre-trip">Pre-trip</option>
                      <option value="Daily">Daily</option>
                    </select>
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveEditItem(item.id)}
                        className="pill-btn pill-sm pill-primary"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Save
                      </button>
                      <button
                        onClick={cancelEditItem}
                        className="pill-btn pill-sm pill-soft"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className={clsx(
                      "font-semibold text-base leading-snug mb-0.5",
                      item.completed && "text-slate-400 dark:text-slate-500 line-through"
                    )}>
                      {item.text}
                    </p>
                    <span className="text-[13px] font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--ink-muted)' }}>
                      <CategoryIcon category={item.category} className="w-3.5 h-3.5" />
                      {item.category}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center shrink-0 -mr-1.5 -mt-1">
                {editingItemId !== item.id && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditItem(item);
                    }}
                    aria-label={`Edit ${item.text}`}
                    className="w-10 h-10 flex items-center justify-center rounded-xl transition-colors text-slate-400 hover:text-rose-500"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); if (window.confirm(`Delete “${item.text}”?`)) deleteItem(item.id); }}
                  aria-label={`Delete ${item.text}`}
                  className="w-10 h-10 flex items-center justify-center rounded-xl transition-colors text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      
      {filteredItems.length === 0 && (
         <div className="text-center py-12">
           <p className="text-slate-400 dark:text-slate-500">No items in this category.</p>
         </div>
      )}

      <div className="pt-4">
        <LocalGuide itinerary={itinerary} />
      </div>
      </div>
    </div>
  );
};
