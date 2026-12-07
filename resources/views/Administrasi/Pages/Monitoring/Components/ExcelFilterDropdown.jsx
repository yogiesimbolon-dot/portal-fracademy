import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
    Filter,
    ChevronDown,
    Search,
    X,
    ArrowDownAZ,
    ArrowUpZA,
    Check,
    RotateCcw
} from 'lucide-react';

/**
 * Excel-style Filter Dropdown Component
 * Faithful implementation of the Excel spreadsheet filter popup with checkboxes.
 */
export default function ExcelFilterDropdown({
    label = 'Filter',
    items = [], // Array of strings or { id, label, count }
    selected = [], // Array of selected ids (or string if singleSelect)
    onApply, // callback (selectedItems) => void
    singleSelect = false,
    buttonVariant = 'default', // 'default' | 'compact' | 'chart'
    align = 'left', // 'left' | 'right'
    searchPlaceholder = 'Cari tahun / nilai...',
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'
    const [tempSelected, setTempSelected] = useState(
        Array.isArray(selected) ? selected : [selected]
    );

    const containerRef = useRef(null);
    const searchInputRef = useRef(null);

    // Normalize items to { id, label, count }
    const normalizedItems = useMemo(() => {
        return items.map((item) => {
            if (typeof item === 'object' && item !== null) {
                return {
                    id: String(item.id ?? item.value ?? item.label),
                    label: String(item.label ?? item.name ?? item.id),
                    count: item.count !== undefined ? item.count : null,
                };
            }
            return {
                id: String(item),
                label: String(item),
                count: null,
            };
        });
    }, [items]);

    // Sync tempSelected with props when opened or selected changes
    useEffect(() => {
        setTempSelected(Array.isArray(selected) ? selected.map(String) : [String(selected)]);
    }, [selected, isOpen]);

    // Focus search on open
    useEffect(() => {
        if (isOpen && searchInputRef.current) {
            setTimeout(() => {
                searchInputRef.current?.focus();
            }, 50);
        }
    }, [isOpen]);

    // Handle click outside to close
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    // Filtered & sorted items
    const filteredItems = useMemo(() => {
        let list = [...normalizedItems];

        if (searchTerm.trim()) {
            const q = searchTerm.toLowerCase();
            list = list.filter((item) => item.label.toLowerCase().includes(q));
        }

        list.sort((a, b) => {
            const cmp = a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });
            return sortOrder === 'asc' ? cmp : -cmp;
        });

        return list;
    }, [normalizedItems, searchTerm, sortOrder]);

    // Select All / Deselect All logic
    const isAllSelected = useMemo(() => {
        if (filteredItems.length === 0) return false;
        return filteredItems.every((item) => tempSelected.includes(item.id));
    }, [filteredItems, tempSelected]);

    const handleToggleAll = () => {
        if (isAllSelected) {
            // Remove visible items from selection
            const visibleIds = filteredItems.map((i) => i.id);
            setTempSelected((prev) => prev.filter((id) => !visibleIds.includes(id)));
        } else {
            // Add all visible items
            const visibleIds = filteredItems.map((i) => i.id);
            const merged = Array.from(new Set([...tempSelected, ...visibleIds]));
            setTempSelected(merged);
        }
    };

    const handleInvertSelection = () => {
        const visibleIds = filteredItems.map((i) => i.id);
        setTempSelected((prev) => {
            const set = new Set(prev);
            visibleIds.forEach((id) => {
                if (set.has(id)) {
                    set.delete(id);
                } else {
                    set.add(id);
                }
            });
            return Array.from(set);
        });
    };

    const handleToggleItem = (id) => {
        if (singleSelect) {
            setTempSelected([id]);
            return;
        }

        setTempSelected((prev) => {
            if (prev.includes(id)) {
                return prev.filter((item) => item !== id);
            } else {
                return [...prev, id];
            }
        });
    };

    const handleApply = () => {
        if (singleSelect) {
            onApply(tempSelected[0] || '');
        } else {
            // Keep at least 1 item selected if items exist
            const finalSelection = tempSelected.length > 0 ? tempSelected : (normalizedItems[0] ? [normalizedItems[0].id] : []);
            onApply(finalSelection);
        }
        setIsOpen(false);
    };

    const handleCancel = () => {
        setTempSelected(Array.isArray(selected) ? selected.map(String) : [String(selected)]);
        setIsOpen(false);
    };

    // Calculate display button text
    const triggerLabel = useMemo(() => {
        if (singleSelect) {
            const currentItem = normalizedItems.find((i) => i.id === String(selected));
            if (!currentItem) return label;
            return label ? `${label}: ${currentItem.label}` : currentItem.label;
        }

        const count = Array.isArray(selected) ? selected.length : 0;
        if (count === 0) return `${label}: (Semua)`;
        if (count === normalizedItems.length) return `${label}: (Semua)`;
        if (count === 1) {
            const item = normalizedItems.find((i) => i.id === String(selected[0]));
            return `${label}: ${item ? item.label : selected[0]}`;
        }
        return `${label}: (${count} Dipilih)`;
    }, [singleSelect, selected, normalizedItems, label]);

    return (
        <div className="relative inline-block text-left" ref={containerRef}>
            {/* TRIGGER BUTTON (Excel Header Style) */}
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`inline-flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                    isOpen
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-900 ring-2 ring-emerald-500/20'
                        : buttonVariant === 'chart'
                        ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 shadow-2xs'
                        : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800 shadow-2xs'
                }`}
            >
                <div className="flex items-center gap-1.5">
                    <Filter className={`w-3.5 h-3.5 ${isOpen ? 'text-emerald-700' : 'text-slate-500'}`} />
                    <span>{triggerLabel}</span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* EXCEL FILTER POPOVER */}
            {isOpen && (
                <div
                    className={`absolute mt-1.5 w-72 bg-white rounded-lg shadow-2xl border border-slate-200 z-50 text-slate-800 text-xs overflow-hidden animate-in fade-in zoom-in-95 duration-100 ${
                        align === 'right' ? 'right-0' : 'left-0'
                    }`}
                    style={{ minWidth: '270px' }}
                >
                    {/* 1. TOP SORT BAR (Excel style) */}
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                        <button
                            type="button"
                            onClick={() => setSortOrder('asc')}
                            className={`flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-200/80 transition-colors ${
                                sortOrder === 'asc' ? 'font-bold text-emerald-800 bg-emerald-50' : ''
                            }`}
                        >
                            <ArrowDownAZ className="w-3.5 h-3.5 text-slate-500" />
                            <span>Ascending</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setSortOrder('desc')}
                            className={`flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-200/80 transition-colors ${
                                sortOrder === 'desc' ? 'font-bold text-emerald-800 bg-emerald-50' : ''
                            }`}
                        >
                            <ArrowUpZA className="w-3.5 h-3.5 text-slate-500" />
                            <span>Descending</span>
                        </button>
                    </div>

                    {/* 2. TAB (Filter by Value) */}
                    <div className="flex border-b border-slate-200 px-3 pt-2 bg-white">
                        <div className="pb-1.5 border-b-2 border-emerald-600 font-bold text-emerald-700 flex items-center gap-1.5 text-xs">
                            <span>Filter by Value</span>
                        </div>
                    </div>

                    {/* 3. SEARCH INPUT */}
                    <div className="p-3 border-b border-slate-100">
                        <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder={searchPlaceholder}
                                className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all placeholder:text-slate-400"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* 4. SELECTION CONTROLS (Select All / Invert) */}
                    {!singleSelect && (
                        <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50/70 border-b border-slate-100 text-[11px] text-slate-600 font-medium">
                            <div
                                onClick={handleToggleAll}
                                className="flex items-center gap-2 cursor-pointer hover:text-slate-900 select-none"
                            >
                                <input
                                    type="checkbox"
                                    checked={isAllSelected}
                                    readOnly
                                    className="pointer-events-none rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer accent-emerald-600"
                                />
                                <span>(Select All)</span>
                                <span className="text-slate-400 font-normal">({filteredItems.length})</span>
                            </div>

                            <button
                                type="button"
                                onClick={handleInvertSelection}
                                className="text-emerald-700 hover:text-emerald-900 font-semibold transition-colors"
                            >
                                Invert
                            </button>
                        </div>
                    )}

                    {/* 5. CHECKBOX LIST ITEMS */}
                    <div className="max-h-52 overflow-y-auto p-2 space-y-0.5 divide-y divide-slate-50 divide-dashed">
                        {filteredItems.length === 0 ? (
                            <div className="py-6 text-center text-slate-400 text-xs">
                                Tidak ada data yang cocok.
                            </div>
                        ) : (
                            filteredItems.map((item) => {
                                const isChecked = tempSelected.includes(item.id);

                                return (
                                    <div
                                        key={item.id}
                                        onClick={() => handleToggleItem(item.id)}
                                        className={`flex items-center justify-between px-2 py-1.5 rounded hover:bg-emerald-50/60 cursor-pointer transition-colors select-none ${
                                            isChecked ? 'bg-emerald-50/30' : ''
                                        }`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <input
                                                type={singleSelect ? 'radio' : 'checkbox'}
                                                name="excel_filter_item"
                                                checked={isChecked}
                                                readOnly
                                                className="pointer-events-none rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer accent-emerald-600"
                                            />
                                            <span className={`text-xs ${isChecked ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
                                                {item.label}
                                            </span>
                                        </div>

                                        {item.count !== null && (
                                            <span className="text-[11px] text-slate-400 font-normal">
                                                ({item.count})
                                            </span>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* 6. BOTTOM ACTION BUTTONS (OK & Cancel) */}
                    <div className="flex items-center justify-between px-3 py-2.5 bg-slate-50 border-t border-slate-200">
                        <div className="text-[11px] text-slate-500 font-medium">
                            {tempSelected.length} dipilih
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded text-xs font-semibold shadow-2xs transition-colors"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={handleApply}
                                className="px-4 py-1.5 bg-[#107c41] hover:bg-[#0b5c30] text-white rounded text-xs font-bold shadow-xs transition-colors"
                            >
                                OK
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
