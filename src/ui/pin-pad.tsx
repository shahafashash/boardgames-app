"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Keypad, PinSeals } from "./kit";

/**
 * Four seals and a keypad. The fourth digit hands the PIN to `onPin`, with no extra button,
 * and the seals clear once it is done with. A keyboard works too.
 */
export function PinPad({
  onPin,
  message,
  shake = 0,
  compact,
  disabled,
}: {
  onPin: (pin: string) => Promise<void> | void;
  message?: React.ReactNode;
  /** Changes each time a PIN is refused. */
  shake?: number;
  compact?: boolean;
  disabled?: boolean;
}) {
  const [shown, setShown] = useState("");
  const pin = useRef("");

  function press(key: string) {
    if (disabled || pin.current.length === 4) return;
    pin.current = key === "del" ? pin.current.slice(0, -1) : pin.current + key;
    setShown(pin.current);
    if (pin.current.length < 4) return;
    // A moment to see the fourth seal.
    setTimeout(async () => {
      await onPin(pin.current);
      pin.current = "";
      setShown("");
    }, 200);
  }

  const latest = useRef(press);
  useEffect(() => {
    latest.current = press;
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement) return;
      if (/^\d$/.test(event.key)) latest.current(event.key);
      else if (event.key === "Backspace") latest.current("del");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <motion.div key={shake} animate={shake ? { x: [0, -10, 10, -7, 7, -3, 0] } : undefined} transition={{ duration: 0.42 }}>
        <PinSeals filled={shown.length} wrong={shake > 0 && !shown} />
      </motion.div>
      <div role="alert" className="mt-3 min-h-[22px] text-center font-sans text-[16px] leading-snug">
        {message}
      </div>
      <div className="mt-auto w-full pt-3 lg:mt-4">
        <Keypad onKey={press} compact={compact} />
      </div>
    </>
  );
}
