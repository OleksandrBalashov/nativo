'use client';

import { useState, useRef, useEffect, useCallback, forwardRef, useId } from 'react';
import { cn } from '@/lib/utils';
import { ChevronDown, Search, Check } from 'lucide-react';

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps {
  label?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
  value?: string | number;
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  disabled?: boolean;
  className?: string;
  searchable?: boolean;
  name?: string;
  required?: boolean;
  id?: string;
}

const Select = forwardRef<HTMLDivElement, SelectProps>(
  ({ className, label, error, options, placeholder, value, onChange, disabled, searchable, name, required, id: idProp }, ref) => {
    const autoId = useId();
    const id = idProp || autoId;
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const containerRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const selectedOption = options.find((o) => String(o.value) === String(value));

    const shouldShowSearch = searchable ?? options.length > 8;

    const filteredOptions = shouldShowSearch && search
      ? options.filter((o) => String(o.value).startsWith('__group_') || o.label.toLowerCase().includes(search.toLowerCase()))
      : options;

    const close = useCallback(() => {
      setIsOpen(false);
      setSearch('');
      setHighlightedIndex(-1);
    }, []);

    useEffect(() => {
      if (!isOpen) return;
      const handle = (e: MouseEvent) => {
        if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
          close();
        }
      };
      document.addEventListener('mousedown', handle);
      return () => document.removeEventListener('mousedown', handle);
    }, [isOpen, close]);

    useEffect(() => {
      if (isOpen && shouldShowSearch && searchRef.current) {
        searchRef.current.focus();
      }
    }, [isOpen, shouldShowSearch]);

    useEffect(() => {
      if (highlightedIndex >= 0 && listRef.current) {
        const item = listRef.current.children[highlightedIndex] as HTMLElement;
        item?.scrollIntoView({ block: 'nearest' });
      }
    }, [highlightedIndex]);

    const selectOption = (opt: SelectOption) => {
      onChange?.({ target: { value: String(opt.value), name } });
      close();
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (disabled) return;

      switch (e.key) {
        case 'Enter':
          e.preventDefault();
          if (!isOpen) {
            setIsOpen(true);
          } else if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
            selectOption(filteredOptions[highlightedIndex]);
          }
          break;
        case ' ':
          if (!isOpen) {
            e.preventDefault();
            setIsOpen(true);
          }
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (!isOpen) {
            setIsOpen(true);
          } else {
            setHighlightedIndex((prev) =>
              prev < filteredOptions.length - 1 ? prev + 1 : 0
            );
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (isOpen) {
            setHighlightedIndex((prev) =>
              prev > 0 ? prev - 1 : filteredOptions.length - 1
            );
          }
          break;
        case 'Escape':
          e.preventDefault();
          close();
          break;
        case 'Tab':
          close();
          break;
      }
    };

    return (
      <div className="w-full" ref={containerRef}>
        {label && (
          <label className="block text-sm font-medium text-gray-900/80 mb-2">
            {label}
            {required && <span className="text-red-400 ml-0.5">*</span>}
          </label>
        )}
        <div className="relative" ref={ref}>
          {name && <input type="hidden" name={name} value={value ?? ''} />}

          <button
            type="button"
            id={id}
            role="combobox"
            aria-controls={`${id}-listbox`}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            disabled={disabled}
            onClick={() => !disabled && setIsOpen(!isOpen)}
            onKeyDown={handleKeyDown}
            className={cn(
              'flex w-full items-center justify-between rounded-2xl border border-white/65 bg-white/72 backdrop-blur-md px-4 py-3',
              'text-sm text-left',
              'transition-all duration-300',
              'hover:border-gray-300',
              'focus:outline-none focus:border-[#6c8aff] focus:ring-2 focus:ring-[#6c8aff]/10',
              'disabled:bg-white disabled:text-gray-500 disabled:cursor-not-allowed',
              isOpen && 'border-[#6c8aff] ring-2 ring-[#6c8aff]/10',
              error
                ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/10'
                : '',
              className
            )}
          >
            <span className={cn(
              'truncate',
              selectedOption ? 'text-gray-900' : 'text-gray-600'
            )}>
              {selectedOption ? selectedOption.label : (placeholder || '\u00A0')}
            </span>
            <ChevronDown
              size={16}
              className={cn(
                'ml-2 shrink-0 transition-transform duration-300',
                isOpen && 'rotate-180',
                error ? 'text-red-400' : 'text-gray-500'
              )}
            />
          </button>

          {isOpen && (
            <div className="absolute z-50 mt-2 w-full rounded-2xl border border-gray-200/80 bg-white shadow-[0_8px_32px_rgba(0,0,0,0.12),0_2px_8px_rgba(0,0,0,0.08)] overflow-hidden animate-scale-in">
              {shouldShowSearch && (
                <div className="p-2.5 border-b border-gray-200">
                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input
                      ref={searchRef}
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setHighlightedIndex(0);
                      }}
                      onKeyDown={handleKeyDown}
                      placeholder="Search..."
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-gray-200 bg-[#f3f4f6] placeholder:text-gray-600 text-gray-900 focus:outline-none focus:border-[#6c8aff] focus:ring-1 focus:ring-[#6c8aff]/10 transition-colors duration-300"
                    />
                  </div>
                </div>
              )}

              <ul
                ref={listRef}
                id={`${id}-listbox`}
                role="listbox"
                className="max-h-60 overflow-y-auto py-1.5"
              >
                {placeholder && (
                  <li
                    role="option"
                    aria-selected={!value}
                    onClick={() => {
                      onChange?.({ target: { value: '', name } });
                      close();
                    }}
                    className="flex items-center px-4 py-2.5 text-sm cursor-pointer text-gray-500 hover:bg-[#f3f4f6] hover:text-gray-900 transition-colors duration-200"
                  >
                    {placeholder}
                  </li>
                )}

                {filteredOptions.length === 0 ? (
                  <li className="px-4 py-3 text-sm text-gray-500 text-center">
                    No results
                  </li>
                ) : (
                  filteredOptions.map((option, index) => {
                    const isSelected = String(option.value) === String(value);
                    const isHighlighted = index === highlightedIndex;
                    const isGroupHeader = String(option.value).startsWith('__group_');

                    if (isGroupHeader) {
                      return (
                        <li
                          key={option.value}
                          className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-[#f8fafc] border-t border-gray-200 first:border-t-0 cursor-default"
                        >
                          {option.label}
                        </li>
                      );
                    }

                    return (
                      <li
                        key={option.value}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => selectOption(option)}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        className={cn(
                          'flex items-center justify-between px-4 py-2.5 text-sm cursor-pointer transition-colors duration-200 rounded-lg mx-1.5',
                          isHighlighted && !isSelected && 'bg-[#f3f4f6]',
                          isSelected
                            ? 'text-[#5b7eff] font-medium bg-[#6c8aff]/8'
                            : 'text-gray-500 hover:bg-[#f3f4f6] hover:text-gray-900'
                        )}
                      >
                        <span className="truncate">{option.label}</span>
                        {isSelected && (
                          <Check size={16} className="shrink-0 text-[#6c8aff]" strokeWidth={2.5} />
                        )}
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          )}
        </div>
        {error && (
          <p className="mt-1.5 text-sm text-red-400">{error}</p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';

export { Select };
