"use client";

import React from "react";
import { IOSButton } from "./IOSButton";
import { useAlarmStore } from "@/store/alarmStore";

export const Keypad: React.FC = () => {
  const handleDigit = useAlarmStore(s => s.handleDigit);
  const handleOperator = useAlarmStore(s => s.handleOperator);
  const editingMode = useAlarmStore(s => s.editingMode);

  return (
    <div className="grid grid-cols-4 gap-[14px] px-[16px] pb-[48px] pt-[4px] w-full max-w-[420px] mx-auto">
      {/* Row 1 — Utility */}
      <IOSButton variant="utility" onClick={() => handleOperator("AC")}>
        AC
      </IOSButton>
      <IOSButton variant="utility" onClick={() => handleOperator("+/-")}>
        <span className="text-[32px] tracking-tighter">+/-</span>
      </IOSButton>
      <IOSButton variant="utility" onClick={() => handleOperator("%")}>
        %
      </IOSButton>
      <IOSButton variant="operator" onClick={() => handleOperator("÷")}>
        <span className="text-[44px] pb-1">÷</span>
      </IOSButton>

      {/* Row 2 */}
      <IOSButton variant="numeric" onClick={() => handleDigit("7")}>7</IOSButton>
      <IOSButton variant="numeric" onClick={() => handleDigit("8")}>8</IOSButton>
      <IOSButton variant="numeric" onClick={() => handleDigit("9")}>9</IOSButton>
      <IOSButton variant="operator" onClick={() => handleOperator("×")}>
        <span className="text-[44px] pb-1">×</span>
      </IOSButton>

      {/* Row 3 */}
      <IOSButton variant="numeric" onClick={() => handleDigit("4")}>4</IOSButton>
      <IOSButton variant="numeric" onClick={() => handleDigit("5")}>5</IOSButton>
      <IOSButton variant="numeric" onClick={() => handleDigit("6")}>6</IOSButton>
      <IOSButton variant="operator" onClick={() => handleOperator("-")}>
        <span className="text-[44px] pb-1">−</span>
      </IOSButton>

      {/* Row 4 */}
      <IOSButton variant="numeric" onClick={() => handleDigit("1")}>1</IOSButton>
      <IOSButton variant="numeric" onClick={() => handleDigit("2")}>2</IOSButton>
      <IOSButton variant="numeric" onClick={() => handleDigit("3")}>3</IOSButton>
      <IOSButton
        variant={editingMode ? "operator-active" : "operator"}
        onClick={() => handleOperator("+")}
      >
        <span className="text-[44px] pb-1">+</span>
      </IOSButton>

      {/* Row 5 */}
      <IOSButton variant="numeric" doubleWidth onClick={() => handleDigit("0")}>0</IOSButton>
      <IOSButton variant="numeric" onClick={() => handleDigit(".")}>.</IOSButton>
      <IOSButton variant="operator" onClick={() => handleOperator("=")}>
        <span className="text-[44px] pb-1">=</span>
      </IOSButton>
    </div>
  );
};
