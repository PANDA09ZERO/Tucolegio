import React from 'react';

interface BadgeProps {
  variant: 'success' | 'warning' | 'danger' | 'info' | 'default';
  children: React.ReactNode;
  className?: string;
}

const clases = {
  success: 'badge-success',
  warning: 'badge-warning',
  danger: 'badge-danger',
  info: 'badge-info',
  default: 'badge-default'
};

/** Los estados llegan del servidor en minúscula: «activa» se lee «Activa». */
export default function Badge({ variant, children, className = '' }: BadgeProps) {
  return (
    <span className={`${clases[variant]} ${className}`}>
      {typeof children === 'string' ? children.charAt(0).toUpperCase() + children.slice(1) : children}
    </span>
  );
}
