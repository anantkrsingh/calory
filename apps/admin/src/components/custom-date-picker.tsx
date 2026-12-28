"use client";

import { Button } from "@/components/ui/button";


import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface CustomDatePickerProps {
  value: string; // YYYY-MM-DD string
  onChange: (value: string) => void;
  placeholder?: string;
  dropUp?: boolean;
}

export function CustomDatePicker({
  value,
  onChange,
  placeholder = "Select expiration date",
  dropUp = false,
}: CustomDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Parse current selected date or default to today for calendar view
  const parsedDate = value ? new Date(value + "T00:00:00Z") : new Date();
  const [viewYear, setViewYear] = useState<number>(parsedDate.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState<number>(parsedDate.getUTCMonth()); // 0-indexed

  // Re-sync the visible month/year when `value` changes from outside (e.g.
  // the parent resets the field) without clobbering in-progress navigation.
  // Adjusting state during render, per React's docs, instead of an effect.
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    const d = new Date(value + "T00:00:00Z");
    if (!isNaN(d.getTime())) {
      setViewYear(d.getUTCFullYear());
      setViewMonth(d.getUTCMonth());
    }
  }


  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const formattedMonth = String(viewMonth + 1).padStart(2, "0");
    const formattedDay = String(day).padStart(2, "0");
    const dateStr = `${viewYear}-${formattedMonth}-${formattedDay}`;
    onChange(dateStr);
    setIsOpen(false);
  };

  const handleAddDays = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const dateStr = d.toISOString().split("T")[0];
    onChange(dateStr);
    setIsOpen(false);
  };

  // Generate calendar grid days
  const firstDayOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

  const formattedDisplay = value
    ? new Date(value + "T00:00:00Z").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <div className="w-full">
      <div className="flex items-center gap-1.5">
        <PopoverTrigger asChild>
        <Button variant="outline"
          type="button"
          className="cursor-pointer flex flex-1 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 shadow-xs transition hover:border-neutral-300 focus:border-neutral-900 focus:outline-none"
        >
          <CalendarIcon size={16} className="text-neutral-500 shrink-0" />
          <span className={`truncate text-xs font-medium ${formattedDisplay ? "text-neutral-900" : "text-neutral-400"}`}>
            {formattedDisplay || placeholder}
          </span>
        </Button>
        </PopoverTrigger>

        {value ? (
          <Button variant="ghost"
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear expiration date"
            className="cursor-pointer rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition"
          >
            <X size={16} />
          </Button>
        ) : null}
      </div>

      <PopoverContent align="start" side={dropUp ? "top" : "bottom"} className="w-72 max-w-[calc(100vw-2rem)] p-3">
          {/* Quick Presets */}
          <div className="mb-3 flex flex-wrap gap-1 border-b border-neutral-100 pb-3 text-[11px]">
            <Button variant="ghost"
              type="button"
              onClick={() => handleAddDays(30)}
              className="cursor-pointer rounded-md bg-neutral-100 px-2 py-1 font-medium text-neutral-700 hover:bg-neutral-900 hover:text-white transition"
            >
              +30 Days
            </Button>
            <Button variant="ghost"
              type="button"
              onClick={() => handleAddDays(90)}
              className="cursor-pointer rounded-md bg-neutral-100 px-2 py-1 font-medium text-neutral-700 hover:bg-neutral-900 hover:text-white transition"
            >
              +90 Days
            </Button>
            <Button variant="ghost"
              type="button"
              onClick={() => handleAddDays(365)}
              className="cursor-pointer rounded-md bg-neutral-100 px-2 py-1 font-medium text-neutral-700 hover:bg-neutral-900 hover:text-white transition"
            >
              +1 Year
            </Button>
            <Button variant="ghost"
              type="button"
              onClick={() => {
                onChange("");
                setIsOpen(false);
              }}
              className="cursor-pointer rounded-md bg-red-50 px-2 py-1 font-medium text-red-600 hover:bg-red-600 hover:text-white transition"
            >
              Never
            </Button>
          </div>

          {/* Month / Year Header */}
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-900">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <div className="flex gap-1">
              <Button variant="ghost"
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="cursor-pointer rounded-md p-1 text-neutral-600 hover:bg-neutral-100 transition"
              >
                <ChevronLeft size={16} />
              </Button>
              <Button variant="ghost"
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="cursor-pointer rounded-md p-1 text-neutral-600 hover:bg-neutral-100 transition"
              >
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>

          {/* Days of Week Header */}
          <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-semibold text-neutral-400">
            <span>Su</span>
            <span>Mo</span>
            <span>Tu</span>
            <span>We</span>
            <span>Th</span>
            <span>Fr</span>
            <span>Sa</span>
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstDayOfMonth }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const formattedMonth = String(viewMonth + 1).padStart(2, "0");
              const formattedDay = String(day).padStart(2, "0");
              const currentCellDate = `${viewYear}-${formattedMonth}-${formattedDay}`;
              const isSelected = value === currentCellDate;

              return (
                <Button variant="ghost"
                  key={day}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`cursor-pointer h-7 w-7 rounded-lg text-xs font-medium transition flex items-center justify-center ${
                    isSelected
                      ? "bg-neutral-900 text-white font-bold"
                      : "text-neutral-700 hover:bg-neutral-100"
                  }`}
                >
                  {day}
                </Button>
              );
            })}
          </div>
      </PopoverContent>
      </div>
    </Popover>
  );
}
