import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

interface FullCalendarPickerProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  minDate?: string; // YYYY-MM-DD
  timeSlot?: string;
  onTimeSlotChange?: (slot: string) => void;
  timeSlots?: string[];
  label?: string;
  compact?: boolean;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export function formatIsoDatePt(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const FullCalendarPicker: React.FC<FullCalendarPickerProps> = ({
  value,
  onChange,
  minDate,
  timeSlot,
  onTimeSlotChange,
  timeSlots = [
    'Manhã (08h–12h)',
    'Tarde (12h–17h)',
    'Fim de tarde (17h–20h)',
    'Horário flexível',
  ],
  label,
  compact = false,
}) => {
  const todayIso = useMemo(() => getTodayIso(), []);
  const initialRef = useMemo(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [value]);

  const [viewYear, setViewYear] = useState(initialRef.year);
  const [viewMonth, setViewMonth] = useState(initialRef.month);

  const yearOptions = useMemo(() => {
    const base = new Date().getFullYear();
    return [base, base + 1, base + 2];
  }, []);

  const daysGrid = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday-first offset (Mon=0 ... Sun=6)
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: ({ day: number; iso: string; disabled: boolean } | null)[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const disabled = Boolean(minDate && iso < minDate);
      cells.push({ day: d, iso, disabled });
    }
    return cells;
  }, [viewYear, viewMonth, minDate]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
      {label && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <CalendarDays className="h-3.5 w-3.5 text-[#0052cc]" />
            <span>{label}</span>
          </span>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
            >
              Limpar data
            </button>
          )}
        </div>
      )}

      {/* Barra de Navegação Completa: Mês + Ano */}
      <div className="mb-2.5 flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={goPrevMonth}
          aria-label="Mês anterior"
          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-50"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Selecionar mês"
            value={viewMonth}
            onChange={(e) => setViewMonth(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-800 focus:border-[#0052cc] focus:outline-none"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Selecionar ano"
            value={viewYear}
            onChange={(e) => setViewYear(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-800 focus:border-[#0052cc] focus:outline-none"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={goNextMonth}
          aria-label="Próximo mês"
          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-50"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Cabeçalho Dias da Semana */}
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {WEEKDAY_LABELS.map((wd) => (
          <div key={wd} className="py-1">
            {wd}
          </div>
        ))}
      </div>

      {/* Grelha Completa do Mês */}
      <div className="grid grid-cols-7 gap-1">
        {daysGrid.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className={compact ? 'h-7' : 'h-8'} />;
          }
          const isSelected = value === cell.iso;
          const isToday = todayIso === cell.iso;
          return (
            <button
              key={cell.iso}
              type="button"
              disabled={cell.disabled}
              onClick={() => onChange(cell.iso)}
              className={`${compact ? 'h-7 text-[11px]' : 'h-8 text-xs'} rounded-lg font-bold transition ${
                isSelected
                  ? 'bg-[#0052cc] text-white shadow-sm'
                  : cell.disabled
                    ? 'cursor-not-allowed text-slate-300'
                    : isToday
                      ? 'border border-[#0052cc] bg-blue-50 text-[#0052cc] hover:bg-blue-100'
                      : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      {/* Atalhos rápidos + Resumo da data */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
        <button
          type="button"
          onClick={() => {
            const now = new Date();
            setViewYear(now.getFullYear());
            setViewMonth(now.getMonth());
            onChange(todayIso);
          }}
          className="font-bold text-[#0052cc] hover:underline"
        >
          Ir para Hoje ({formatIsoDatePt(todayIso)})
        </button>
        {value ? (
          <span className="font-bold text-emerald-700">
            Data selecionada: {formatIsoDatePt(value)}
          </span>
        ) : (
          <span className="text-slate-400">Escolha qualquer dia no calendário</span>
        )}
      </div>

      {/* Período / Horário opcional */}
      {onTimeSlotChange && (
        <div className="mt-2.5 border-t border-slate-100 pt-2.5">
          <span className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
            <Clock className="h-3 w-3 text-[#0052cc]" />
            <span>Horário preferido</span>
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {timeSlots.map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => onTimeSlotChange(slot)}
                className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                  timeSlot === slot
                    ? 'bg-[#0052cc] text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {slot}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
