import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { ACTIVITY_ICON_OPTIONS, getActivityIconMeta } from '../../utils/activityIcons';

const ActivityIconPicker = ({
  value = 'sparkles',
  onChange,
  compact = false,
  title = 'Chọn biểu tượng cho hoạt động',
  options = ACTIVITY_ICON_OPTIONS,
  getMeta = getActivityIconMeta,
  headerLabel = 'Chọn biểu tượng hoạt động',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);
  const popoverRef = useRef(null);

  const currentMeta = getMeta(value);
  const CurrentIcon = currentMeta.Component;

  const updatePosition = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const popoverWidth = 288;
    const popoverHeight = 250;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow >= popoverHeight + 12
      ? rect.bottom + 6
      : Math.max(12, rect.top - popoverHeight - 6);
    const left = Math.min(
      Math.max(12, rect.left),
      window.innerWidth - popoverWidth - 12
    );
    setPopoverPos({ top, left });
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleOutsideClick = (e) => {
      if (
        buttonRef.current &&
        !buttonRef.current.contains(e.target) &&
        popoverRef.current &&
        !popoverRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        title={`${title}: ${currentMeta.label}`}
        className={`inline-flex items-center justify-center gap-1 rounded-xl border transition-all cursor-pointer shrink-0 ${
          isOpen
            ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-400/30'
            : 'border-slate-200 bg-white hover:border-amber-400 hover:bg-amber-50/40'
        } ${compact ? 'px-1.5 py-1' : 'px-2.5 py-2'}`}
      >
        <CurrentIcon className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${currentMeta.colorClass} shrink-0`} />
        <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: `${popoverPos.top}px`, left: `${popoverPos.left}px` }}
            className="fixed z-[80] w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 animate-fadeIn"
          >
            <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                {headerLabel}
              </span>
              <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md">
                {currentMeta.label}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {options.map((opt) => {
                const IconComp = opt.Component;
                const isSelected = currentMeta.key === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      onChange(opt.key);
                      setIsOpen(false);
                    }}
                    title={opt.label}
                    className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl border text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-400/40 shadow-2xs'
                        : 'bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <IconComp className={`w-4 h-4 ${opt.colorClass}`} />
                    <span className="text-[9px] font-semibold text-slate-600 leading-tight line-clamp-1 w-full">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default ActivityIconPicker;
