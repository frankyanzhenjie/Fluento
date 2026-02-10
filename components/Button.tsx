import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled,
  ...props
}) => {
  const baseStyles = "font-bold rounded-2xl transition-all active:scale-95 flex items-center justify-center select-none uppercase tracking-wide border-b-4";
  
  const variants = {
    primary: "bg-pop-green border-pop-greenDark text-white hover:bg-opacity-90 active:border-b-0 active:translate-y-1",
    secondary: "bg-pop-blue border-pop-blueDark text-white hover:bg-opacity-90 active:border-b-0 active:translate-y-1",
    danger: "bg-pop-red border-pop-redDark text-white hover:bg-opacity-90 active:border-b-0 active:translate-y-1",
    ghost: "bg-transparent border-transparent text-gray-500 hover:bg-gray-100 border-b-0 active:scale-100",
    outline: "bg-white border-gray-200 text-gray-500 hover:bg-gray-50 border-2 border-b-4 active:border-b-2 active:translate-y-[2px]"
  };

  const sizes = {
    sm: "h-8 px-4 text-xs",
    md: "h-12 px-6 text-sm",
    lg: "h-14 px-8 text-base",
    icon: "h-12 w-12 p-0 rounded-xl"
  };

  const classes = twMerge(
    baseStyles,
    variants[variant],
    sizes[size],
    fullWidth ? "w-full" : "",
    disabled ? "opacity-50 cursor-not-allowed active:scale-100 active:border-b-4 active:translate-y-0" : "",
    className
  );

  return (
    <button className={classes} disabled={disabled} {...props}>
      {children}
    </button>
  );
};
