"use client";

import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

type Props = { label: string; name: string; maxLength: number; options: string[]; defaultValue?: string };

/** A text field with its usual values in a row to swipe through and tap; any new value can be typed. */
export function ChoiceField({ label, name, maxLength, options, defaultValue = "" }: Props) {
  const [value, setValue] = useState(defaultValue);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  // Clearing the form (after saving) clears this field too.
  useEffect(() => {
    const form = input.current?.form;
    const onReset = () => setValue(defaultValue);
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, [defaultValue]);
  const current = value.trim();
  return (
    <div className="choice-field">
      <label htmlFor={id}>{label}</label>
      <input ref={input} id={id} name={name} required maxLength={maxLength} value={value} autoComplete="off"
        placeholder="เลื่อนเลือกด้านล่าง หรือพิมพ์ใหม่" onChange={(e) => setValue(e.target.value)} />
      <div className="choice-chips" role="group" aria-label={`ตัวเลือก${label}`}>
        {options.map((option) => (
          <button key={option} type="button" aria-pressed={current === option} onClick={() => setValue(option)}>
            {current === option && <Check size={14} aria-hidden="true" />}{option}
          </button>
        ))}
      </div>
    </div>
  );
}
