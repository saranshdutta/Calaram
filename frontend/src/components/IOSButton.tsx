"use client";

import React, { useState } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type ButtonVariant = "numeric" | "operator" | "utility" | "operator-active";

interface IOSButtonProps {
  children: React.ReactNode;
  variant: ButtonVariant;
  onClick: () => void;
  doubleWidth?: boolean;
  className?: string;
}

export const IOSButton: React.FC<IOSButtonProps> = ({ children, variant, onClick, doubleWidth = false, className }) => {
  const [isPressed, setIsPressed] = useState(false);

  const baseClasses = "relative flex items-center justify-center rounded-full text-[40px] overflow-hidden select-none touch-none transition-colors duration-500 ease-out";
  
  const variantClasses = {
    numeric: "bg-[#333333] text-white",
    utility: "bg-[#A5A5A5] text-black",
    operator: "bg-[#FF9F0A] text-white font-medium",
    "operator-active": "bg-white text-[#FF9F0A] font-medium"
  };

  const activeOverlayClasses = {
    numeric: "bg-[#737373]",
    utility: "bg-[#D4D4D2]",
    operator: "bg-[#FBC78D]",
    "operator-active": "bg-[#FBC78D]"
  };

  return (
    <button
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        setIsPressed(true);
      }}
      onPointerUp={(e) => {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
        setIsPressed(false);
        onClick();
      }}
      onPointerLeave={() => setIsPressed(false)}
      className={cn(
        baseClasses,
        variantClasses[variant],
        isPressed && activeOverlayClasses[variant],
        doubleWidth ? "col-span-2 w-full aspect-[2.1/1] justify-start pl-[30px]" : "w-full aspect-square",
        isPressed ? "duration-0" : "duration-500", // Instant highlight, slow fade out (Apple style)
        className
      )}
    >
      <span className="relative z-10 pointer-events-none tracking-tight">{children}</span>
    </button>
  );
};
