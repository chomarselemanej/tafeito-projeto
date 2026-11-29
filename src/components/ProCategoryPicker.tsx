import React from 'react';
import { MAX_PRO_CATEGORIES, PRO_CATEGORIES } from '../data/dajeitoData';

interface Props {
  selected: string[];
  onChange: (next: string[]) => void;
  counterLabel?: string;
}

/** Escolha de até 5 categorias de trabalho (substitui as províncias nas notificações). */
export const ProCategoryPicker: React.FC<Props> = ({ selected, onChange, counterLabel }) => {
  const toggle = (name: string) => {
    if (selected.includes(name)) {
      onChange(selected.filter((c) => c !== name));
    } else if (selected.length < MAX_PRO_CATEGORIES) {
      onChange([...selected, name]);
    }
  };
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PRO_CATEGORIES.map((cat) => {
          const checked = selected.includes(cat.name);
          const disabled = !checked && selected.length >= MAX_PRO_CATEGORIES;
          return (
            <button
              key={cat.name}
              type="button"
              disabled={disabled}
              aria-pressed={checked}
              onClick={() => toggle(cat.name)}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition ${
                checked
                  ? 'border-[#0052cc] bg-blue-50 text-[#003e9c]'
                  : disabled
                    ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-[#0052cc]'
              }`}
            >
              <span aria-hidden="true">{cat.emoji}</span>
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs font-bold text-slate-600">
        {counterLabel ?? `${selected.length} / ${MAX_PRO_CATEGORIES}`}
      </p>
    </div>
  );
};
