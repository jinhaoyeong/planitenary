import { useState, useMemo, useEffect, useRef } from 'react';
import { Plus, CheckSquare, Square, Trash2, RefreshCw, Package, ClipboardList, CalendarDays, Layers, Edit2, Save, X } from 'lucide-react';
import { clsx } from 'clsx';
import { PageHeader } from './PageHeader';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { loadFromStorage, saveToStorage } from '../lib/storageResilience';
import { hapticTap } from '../lib/haptics';
import { useAuth } from '../contexts/AuthContext';

type Category = 'Packing' | 'Pre-trip' | 'Daily';

interface ChecklistItem {
  id: string;
  text: string;
  category: Category;
  completed: boolean;
  isCustom?: boolean;
}

const CategoryIcon = ({ category, className }: { category: Category | 'All', className?: string }) => {
  switch (category) {
    case 'Packing': return <Package className={className} />;
    case 'Pre-trip': return <ClipboardList className={className} />;
    case 'Daily': return <CalendarDays className={className} />;
    default: return <Layers className={className} />;
  }
};

const initialItems: ChecklistItem[] = [
  { id: 'pre-1', text: 'China visa / entry requirements confirmed', category: 'Pre-trip', completed: false },
  { id: 'pre-2', text: 'Passport valid for 6+ months', category: 'Pre-trip', completed: false },
  { id: 'pre-3', text: 'Passport scan + printed copies packed separately', category: 'Pre-trip', completed: false },
  { id: 'pre-4', text: 'Travel insurance purchased (policy saved offline)', category: 'Pre-trip', completed: false },
  { id: 'pre-5', text: 'Flights booked + itinerary saved offline', category: 'Pre-trip', completed: false },
  { id: 'pre-6', text: 'Hotel bookings confirmed (address in Chinese saved)', category: 'Pre-trip', completed: false },
  { id: 'pre-7', text: 'Bank notified + cards enabled for overseas use', category: 'Pre-trip', completed: false },
  { id: 'pre-8', text: 'RMB cash plan (small notes for backup)', category: 'Pre-trip', completed: false },
  { id: 'pre-9', text: 'Alipay set up + card linked', category: 'Pre-trip', completed: false },
  { id: 'pre-10', text: 'WeChat installed + WeChat Pay set up', category: 'Pre-trip', completed: false },
  { id: 'pre-11', text: 'Didi installed for rides', category: 'Pre-trip', completed: false },
  { id: 'pre-12', text: 'Amap installed + offline maps downloaded', category: 'Pre-trip', completed: false },
  { id: 'pre-13', text: 'MetroMan installed for subway planning', category: 'Pre-trip', completed: false },
  { id: 'pre-14', text: 'Translation tool installed (offline packs if available)', category: 'Pre-trip', completed: false },
  { id: 'pre-15', text: 'Pleco installed (offline dictionary)', category: 'Pre-trip', completed: false },
  { id: 'pre-16', text: 'Trip.com installed (hotels/tickets)', category: 'Pre-trip', completed: false },
  { id: 'pre-17', text: 'Train planning set (12306 / tickets / ID details)', category: 'Pre-trip', completed: false },
  { id: 'pre-18', text: 'Connectivity plan ready (eSIM / SIM / roaming)', category: 'Pre-trip', completed: false },
  { id: 'pre-19', text: 'Plan for Great Firewall (VPN/roaming/offline access)', category: 'Pre-trip', completed: false },
  { id: 'pre-20', text: 'Emergency contacts + embassy info saved offline', category: 'Pre-trip', completed: false },
  { id: 'pre-21', text: 'First-night plan ready (arrival transport + check-in time)', category: 'Pre-trip', completed: false },

  { id: 'pack-1', text: 'Passport + visa packed (easy access)', category: 'Packing', completed: false },
  { id: 'pack-2', text: 'Wallet setup: cards + some cash + spare card stored separately', category: 'Packing', completed: false },
  { id: 'pack-3', text: 'Phone charger + backup cable', category: 'Packing', completed: false },
  { id: 'pack-4', text: 'Power bank (carry-on) + charging cable', category: 'Packing', completed: false },
  { id: 'pack-5', text: 'Universal adapter (Type A/C/I) + multi-port USB', category: 'Packing', completed: false },
  { id: 'pack-6', text: 'Comfortable walking shoes', category: 'Packing', completed: false },
  { id: 'pack-7', text: 'Light rain jacket / umbrella', category: 'Packing', completed: false },
  { id: 'pack-8', text: 'Sunscreen + hat / sunglasses', category: 'Packing', completed: false },
  { id: 'pack-9', text: 'Basic meds (pain relief, stomach, allergy)', category: 'Packing', completed: false },
  { id: 'pack-10', text: 'Prescription meds + prescription note', category: 'Packing', completed: false },
  { id: 'pack-11', text: 'Tissues + wet wipes + hand sanitizer', category: 'Packing', completed: false },
  { id: 'pack-12', text: 'Reusable water bottle', category: 'Packing', completed: false },
  { id: 'pack-13', text: 'Deodorant / toiletries (harder to find some brands)', category: 'Packing', completed: false },
  { id: 'pack-14', text: 'Small day bag + comfortable outfit for flights', category: 'Packing', completed: false },
  { id: 'pack-15', text: 'Earplugs / sleep mask (hotels + trains)', category: 'Packing', completed: false },
  { id: 'pack-16', text: 'Spare passport photo (useful for SIM/permits)', category: 'Packing', completed: false },

  { id: 'day-1', text: 'Carry hotel name/address in Chinese (screenshot)', category: 'Daily', completed: false },
  { id: 'day-2', text: 'Carry passport (or keep it safely stored if not needed)', category: 'Daily', completed: false },
  { id: 'day-3', text: 'Check weather + AQI', category: 'Daily', completed: false },
  { id: 'day-4', text: 'Charge devices overnight', category: 'Daily', completed: false },
  { id: 'day-5', text: 'Top up / confirm Alipay & WeChat Pay working', category: 'Daily', completed: false },
  { id: 'day-6', text: 'Bring tissues + hand sanitizer', category: 'Daily', completed: false },
  { id: 'day-7', text: 'Screenshot tickets/reservations (attractions, trains)', category: 'Daily', completed: false },
  { id: 'day-8', text: 'Plan the first/last metro ride (service end time)', category: 'Daily', completed: false },
  { id: 'day-9', text: 'Hydrate + carry a small snack', category: 'Daily', completed: false },
  { id: 'day-10', text: 'Back up photos/videos (cloud or external)', category: 'Daily', completed: false },
];

const genericInitialItems: ChecklistItem[] = [
  { id: 'pre-1', text: 'Confirm travel documents and entry requirements', category: 'Pre-trip', completed: false },
  { id: 'pre-2', text: 'Save bookings and important addresses offline', category: 'Pre-trip', completed: false },
  { id: 'pre-3', text: 'Review transport and accommodation details', category: 'Pre-trip', completed: false },
  { id: 'pre-4', text: 'Set a budget and payment plan', category: 'Pre-trip', completed: false },
  { id: 'pack-1', text: 'Pack chargers, adapters, and backup power', category: 'Packing', completed: false },
  { id: 'pack-2', text: 'Pack comfortable shoes and weather layers', category: 'Packing', completed: false },
  { id: 'pack-3', text: 'Pack medication and everyday essentials', category: 'Packing', completed: false },
  { id: 'day-1', text: 'Check today’s weather and opening hours', category: 'Daily', completed: false },
  { id: 'day-2', text: 'Keep today’s tickets and directions accessible', category: 'Daily', completed: false },
  { id: 'day-3', text: 'Back up photos and review tomorrow’s plan', category: 'Daily', completed: false },
];

export const Checklist = ({ itineraryId = 'default' }: { itineraryId?: string }) => {
  const { user, isDemoUser, isLocalTestUser } = useAuth();
  const defaultItems = useMemo(() => isDemoUser ? initialItems : genericInitialItems, [isDemoUser]);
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

  // Load checklist from Supabase/LocalStorage
  useEffect(() => {
    checklistSyncReadyRef.current = false;
    hasLocalChecklistRef.current = false;
    // 1. Try local storage first for instant load
    const saved = loadFromStorage<ChecklistItem[]>(checklistStorageKey);
    if (saved) {
      setItems(saved);
      hasLocalChecklistRef.current = true;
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

  // Save changes to Supabase/LocalStorage
  useEffect(() => {
    if (!checklistSyncReadyRef.current) return;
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
    <div className="tt-page tt-checklist">
      <PageHeader
        label="Checklist"
        title="Before you go, and every day"
        description="Pre-trip errands, the packing list and daily reminders. Tick them off as you go."
        stats={[
          { label: 'Done', value: `${items.filter(i => i.completed).length}/${items.length}` },
          { label: 'Ready', value: `${progress}%`, attention: progress === 100 },
        ]}
      />

      <div className="tt-progress" role="progressbar" aria-label="Checklist progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <span style={{ width: `${progress}%` }} />
      </div>

      {/* Controls */}
      <div className={clsx('tt-panel tt-checklist-controls', newItemText.trim() && 'is-composing')}>
        <div className="tt-checklist-controls-row">
          {/* Filters */}
          <div className="space-y-2">
            <span className="tt-label">Category</span>
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={clsx('tt-chip', activeCategory === cat && 'is-active')}
                  aria-pressed={activeCategory === cat}
                >
                  <CategoryIcon category={cat} className="w-3.5 h-3.5 md:w-4 md:h-4" />
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Add Item */}
          <div className="space-y-2 flex-1">
             <span className="tt-label">Add an item</span>
             <div className="flex flex-col sm:flex-row gap-2 min-w-0">
               <input 
                 type="text" 
                 value={newItemText}
                 onChange={(e) => setNewItemText(e.target.value)}
                 onKeyDown={(e) => e.key === 'Enter' && addItem()}
                 placeholder="Add new checklist item..."
                 className="editorial-input flex-1 min-w-0"
               />
               {/* On a phone the category and Add appear once there is something to add. */}
               <div className="flex gap-2 tt-checklist-add-extra">
                 <select
                   value={newItemCategory}
                   onChange={(e) => setNewItemCategory(e.target.value as Category)}
                   className="editorial-input flex-1 sm:flex-none"
                   aria-label="Category for the new item"
                 >
                   <option value="Packing">Packing</option>
                   <option value="Pre-trip">Pre-trip</option>
                   <option value="Daily">Daily</option>
                 </select>
                 <button type="button" onClick={addItem} className="tt-button is-primary" aria-label="Add item">
                   <Plus aria-hidden="true" /> Add
                 </button>
               </div>
             </div>
          </div>
        </div>
        
        {/* Nothing to reset until something is ticked. */}
        {items.some((item) => item.completed) && (
          <div className="tt-checklist-reset">
             <button type="button" onClick={resetProgress} className="tt-button is-quiet is-small">
               <RefreshCw aria-hidden="true" /> Reset to defaults
             </button>
          </div>
        )}
      </div>

      {/* Checklist Grid */}
      <motion.div className="tt-checklist-grid">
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
              className={clsx('tt-check-item group', item.completed && 'is-done')}
              onClick={() => {
                if (editingItemId === item.id) return;
                toggleItem(item.id);
              }}
            >
              <span className="tt-check-box" aria-hidden="true">
                {item.completed ? <CheckSquare /> : <Square />}
              </span>
              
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
                        className="tt-button is-primary is-small"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Save
                      </button>
                      <button
                        onClick={cancelEditItem}
                        className="tt-button is-small"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="tt-check-text">
                      {item.text}
                    </p>
                    <span className="tt-check-tag">
                      <CategoryIcon category={item.category} className="w-3 h-3" />
                      {item.category}
                    </span>
                  </>
                )}
              </div>

              <div className="tt-check-actions">
                {editingItemId !== item.id && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditItem(item);
                    }}
                    aria-label={`Edit ${item.text}`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); deleteItem(item.id); }}
                  className="is-danger"
                  aria-label={`Delete ${item.text}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      
      {filteredItems.length === 0 && (
         <div className="tt-empty">
           <strong>Nothing in this category</strong>
           Add an item above, or pick another category.
         </div>
      )}
    </div>
  );
};
