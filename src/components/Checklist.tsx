import { useState, useMemo, useEffect, useRef } from 'react';
import { Plus, CheckSquare, Square, Trash2, RefreshCw, Package, ClipboardList, CalendarDays, Layers, Edit2, Save, X } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { loadFromStorage, saveToStorage } from '../lib/storageResilience';
import { hapticTap } from '../lib/haptics';
import { useAuth } from '../contexts/AuthContext';
import type { Itinerary } from '../data';
import { defaultChecklistFor, type ChecklistCategory, type ChecklistItem } from '../lib/checklistPacks';
import { LocalGuide } from './LocalGuide';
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

  const toggleItem = (id: string) => {
    hapticTap();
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
    if (window.confirm('Are you sure you want to reset all progress?')) {
      setItems(items.map(item => ({ ...item, completed: false })));
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => activeCategory === 'All' || item.category === activeCategory);
  }, [items, activeCategory]);

  const progress = Math.round((items.filter(i => i.completed).length / items.length) * 100) || 0;

  return (
    <div className="space-y-8">
      <PageHeader title="Checklist" subtitle="What to sort out before you go, what to pack, and daily reminders." />

      <LocalGuide itinerary={itinerary} />

      {/* Progress Bar */}
      <div className="editorial-card p-5 md:p-7 transition-colors duration-300">
        <div className="flex justify-between items-baseline gap-2 mb-4">
          <span className="eyebrow">Progress</span>
          <span className="font-display text-4xl md:text-5xl leading-none" style={{ color: 'var(--accent)' }}>
            {progress}<span className="text-2xl md:text-3xl" style={{ color: 'var(--ink-muted)' }}>%</span>
          </span>
        </div>
        <div className="h-[3px] rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border)' }}>
          <div
            className="h-full transition-all duration-500 ease-out"
            style={{ width: `${progress}%`, backgroundColor: 'var(--accent)' }}
          ></div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white dark:bg-slate-900 p-5 md:p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 space-y-6 transition-colors duration-300">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          {/* Filters */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Filter by Category</label>
            <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={clsx(
                    "h-9 px-2 sm:px-3 text-xs gap-1.5 md:h-11 md:px-4 md:text-sm md:gap-2 rounded-full font-medium transition-all flex items-center justify-center",
                    activeCategory === cat
                      ? "bg-emerald-500 dark:bg-emerald-600 text-white shadow-md"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                  )}
                >
                  <CategoryIcon category={cat} className="hidden sm:block w-3.5 h-3.5 md:w-4 md:h-4" />
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Add Item */}
          <div className="space-y-3 flex-1 min-w-0 lg:max-w-xl">
             <label htmlFor="checklist-new-item" className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Add Custom Item</label>
             <div className="flex flex-col sm:flex-row gap-2 min-w-0">
               <input
                 id="checklist-new-item"
                 type="text"
                 value={newItemText}
                 onChange={(e) => setNewItemText(e.target.value)}
                 onKeyDown={(e) => e.key === 'Enter' && addItem()}
                 placeholder="Add new checklist item..."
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
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
           <button 
             onClick={resetProgress}
             className="text-xs md:text-sm text-slate-400 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 flex items-center gap-1 transition-colors px-2 py-1"
           >
             <RefreshCw className="w-3.5 h-3.5" /> Reset to defaults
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
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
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
              className={clsx(
                "p-3 md:p-4 rounded-3xl border transition-all flex items-start gap-3 md:gap-4 group cursor-pointer select-none relative",
                item.completed 
                  ? "bg-emerald-50/50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-900/50" 
                  : "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-800 hover:shadow-sm"
              )}
              onClick={() => {
                if (editingItemId === item.id) return;
                toggleItem(item.id);
              }}
            >
              <div className={clsx(
                "w-5 h-5 md:w-6 md:h-6 rounded-xl flex items-center justify-center transition-colors flex-shrink-0 mt-0.5",
                item.completed ? "bg-emerald-500 dark:bg-emerald-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600"
              )}>
                {item.completed ? <CheckSquare className="w-3.5 h-3.5 md:w-4 md:h-4" /> : <Square className="w-3.5 h-3.5 md:w-4 md:h-4" />}
              </div>
              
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
                        className="px-2.5 py-1.5 text-xs rounded-xl bg-emerald-500 text-white inline-flex items-center gap-1"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Save
                      </button>
                      <button
                        onClick={cancelEditItem}
                        className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className={clsx(
                      "font-medium transition-all text-sm md:text-base mb-1.5",
                      item.completed ? "text-slate-400 dark:text-slate-500 line-through" : "text-slate-700 dark:text-slate-300"
                    )}>
                      {item.text}
                    </p>
                    <span className={clsx(
                      "text-[10px] md:text-xs px-2 py-0.5 rounded-xl border inline-flex items-center gap-1 md:gap-1.5",
                      item.category === 'Packing' && "bg-blue-50 dark:bg-blue-900/30 text-blue-500 dark:text-blue-400 border-blue-100 dark:border-blue-900/50",
                      item.category === 'Pre-trip' && "bg-purple-50 dark:bg-purple-900/30 text-purple-500 dark:text-purple-400 border-purple-100 dark:border-purple-900/50",
                      item.category === 'Daily' && "bg-amber-50 dark:bg-amber-900/30 text-amber-500 dark:text-amber-400 border-amber-100 dark:border-amber-900/50"
                    )}>
                      <CategoryIcon category={item.category} className="w-3 h-3" />
                      {item.category}
                    </span>
                  </>
                )}
              </div>

              <div className="md:opacity-0 md:group-hover:opacity-100 flex items-center gap-1 transition-all absolute top-2 right-2 md:static">
                {editingItemId !== item.id && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditItem(item);
                    }}
                    className="p-1.5 md:p-2 text-slate-300 dark:text-slate-600 hover:text-blue-500 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-xl transition-all"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); deleteItem(item.id); }}
                  className="p-1.5 md:p-2 text-slate-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-all"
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
    </div>
  );
};
