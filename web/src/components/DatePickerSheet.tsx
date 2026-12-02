import { useEffect, useMemo, useRef, useState } from "react";
import { WEEKDAYS } from "../lib/masterDraft";
import {
  addDays,
  monthTitle,
  sameDay,
  startOfWeek,
  MONTHS_GEN,
} from "../lib/scheduleUi";
import {
  BottomSheet,
  Button,
  ChevronRightIcon,
  CloseIcon,
  IconButton,
  cx,
} from "../ui";

export type DatePickerSheetProps = {
  open: boolean;
  selected: Date;
  onClose: () => void;
  /** Called when user taps Готово with the draft day. */
  onConfirm: (day: Date) => void;
  /** Optional live callback when a day is tapped (before Готово). */
  onSelectDay?: (day: Date) => void;
  title?: string;
  /** Purple under-dot (slots / bookings). */
  hasMarker?: (day: Date) => boolean;
  /** Disable day (past, no slots, …). */
  isDisabled?: (day: Date) => boolean;
  legendLabel?: string;
  /** Figma 21467:30507 schedule legend — pill + info icon. */
  legendInfo?: boolean;
  /**
   * `ring` — purple outline only (Figma 21467:30549).
   * `fill` — solid purple + white numeral.
   * `soft` — purple-soft fill.
   */
  selectedVariant?: "ring" | "fill" | "soft";
  /** Hide cells outside the visible month (client booking). */
  hideOutOfMonth?: boolean;
};

function monthGrid(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  while (cells.length > 7) {
    const lastRow = cells.slice(-7);
    if (lastRow.some((day) => day.getMonth() === anchor.getMonth())) break;
    cells.splice(-7, 7);
  }
  return cells;
}

function LegendInfoIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <circle
        cx="10"
        cy="10"
        r="8.25"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M10 9.15V14M10 6.35h.01"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Figma 21467:30507 — shared date bottom sheet (schedule + client booking). */
export function DatePickerSheet({
  open,
  selected,
  onClose,
  onConfirm,
  onSelectDay,
  title = "Выберите дату",
  hasMarker,
  isDisabled,
  legendLabel = "Есть записи",
  legendInfo = false,
  selectedVariant = "ring",
  hideOutOfMonth = false,
}: DatePickerSheetProps) {
  const [draft, setDraft] = useState(selected);
  const [month, setMonth] = useState(
    () => new Date(selected.getFullYear(), selected.getMonth(), 1),
  );
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open && !wasOpen.current) {
      setDraft(selected);
      setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
    }
    wasOpen.current = open;
  }, [open, selected]);

  const cells = useMemo(() => monthGrid(month), [month]);
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const shiftMonth = (delta: number) => {
    setMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1),
    );
  };

  const pick = (day: Date) => {
    setDraft(day);
    onSelectDay?.(day);
    if (
      day.getMonth() !== month.getMonth() ||
      day.getFullYear() !== month.getFullYear()
    ) {
      setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} sheetClassName="ms-date-sheet">
      <div className="ms-date-head">
        <span className="ms-date-head-side" aria-hidden />
        <h3 className="ms-date-head-title">{title}</h3>
        <IconButton
          label="Закрыть"
          className="ms-date-close"
          onClick={onClose}
        >
          <CloseIcon />
        </IconButton>
      </div>

      <div className={cx("ms-date-cal", hideOutOfMonth && "is-panel")}>
        <div className="ms-date-month">
          <button
            type="button"
            className="ms-date-nav"
            aria-label="Предыдущий месяц"
            onClick={() => shiftMonth(-1)}
          >
            <ChevronRightIcon className="ms-date-chevron is-prev" />
          </button>
          <p className="ms-date-month-title">{monthTitle(month)}</p>
          <button
            type="button"
            className="ms-date-nav"
            aria-label="Следующий месяц"
            onClick={() => shiftMonth(1)}
          >
            <ChevronRightIcon />
          </button>
        </div>

        <div className="ms-date-dow" aria-hidden>
          {WEEKDAYS.map((day) => (
            <span key={day.id}>{day.short}</span>
          ))}
        </div>

        <div className="ms-date-grid" role="grid" aria-label="Календарь">
          {cells.map((day) => {
            const inMonth = day.getMonth() === month.getMonth();
            const on = sameDay(day, draft);
            const marked = Boolean(hasMarker?.(day));
            const hidden = !inMonth && hideOutOfMonth;
            const blocked = Boolean(isDisabled?.(day));
            const disabled = hidden || blocked;
            const label = `${day.getDate()} ${MONTHS_GEN[day.getMonth()]}`;
            return (
              <button
                key={`${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`}
                type="button"
                role="gridcell"
                aria-selected={on}
                aria-label={label}
                disabled={disabled}
                className={cx(
                  "ms-date-day",
                  `is-${selectedVariant}`,
                  hidden && "is-out",
                  !inMonth && !hideOutOfMonth && "is-muted",
                  on && "is-on",
                  sameDay(day, today) && "is-today",
                )}
                onClick={() => pick(day)}
              >
                <span className="ms-date-num">
                  <span className="ms-date-num-text">{day.getDate()}</span>
                  {marked && inMonth ? (
                    <span className="ms-date-dot" aria-hidden />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        {hideOutOfMonth ? (
          <p className="ms-date-legend-inline">
            <span className="ms-date-legend-dash" aria-hidden />
            {legendLabel}
          </p>
        ) : null}
      </div>

      {!hideOutOfMonth ? (
        <div className="ms-date-legend">
          <span className="ms-date-legend-label">
            <span className="ms-date-legend-dot" aria-hidden />
            {legendLabel}
          </span>
          {legendInfo ? (
            <span className="ms-date-legend-info" aria-hidden>
              <LegendInfoIcon />
            </span>
          ) : null}
        </div>
      ) : null}

      <Button onClick={() => onConfirm(draft)}>Готово</Button>
    </BottomSheet>
  );
}
