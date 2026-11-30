import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '../../core/utils';

export interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className }) => (
  <svg
    viewBox="0 0 512 512"
    fill="none"
    aria-hidden="true"
    className={cn('w-7 h-7 shrink-0 rounded-lg shadow-xs', className)}
  >
    <rect width="512" height="512" rx="112" fill="#0F1419" />
    <rect x="6" y="6" width="500" height="500" rx="106" stroke="#1E293B" strokeWidth="14" />
    <rect x="88" y="88" width="154" height="194" rx="30" fill="#10B981" />
    <rect x="88" y="310" width="154" height="114" rx="28" fill="#1E293B" />
    <rect x="270" y="88" width="154" height="114" rx="28" fill="#F8FAFC" />
    <rect x="270" y="230" width="154" height="194" rx="30" fill="#34D399" />
  </svg>
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  children,
  ...props
}) => {
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 dark:active:bg-emerald-500 font-semibold shadow-sm hover:shadow-emerald-500/15',
    secondary:
      'bg-zinc-900 text-white hover:bg-zinc-800 active:bg-zinc-950 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white font-medium shadow-sm',
    outline:
      'border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#14181E] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 hover:border-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:border-zinc-600 font-medium',
    ghost:
      'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100 font-medium',
    danger:
      'bg-rose-600 text-white hover:bg-rose-500 active:bg-rose-700 font-semibold shadow-sm',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'min-h-[44px] sm:min-h-0 h-11 sm:h-9 px-3.5 sm:px-3 text-xs rounded-lg',
    md: 'min-h-[44px] h-11 px-4 text-sm rounded-lg',
    lg: 'min-h-[48px] h-12 px-5 text-sm rounded-xl',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-all duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0B0E11] disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export const Panel: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <section
    className={cn(
      'rounded-xl border border-zinc-200/90 dark:border-zinc-800/80 bg-white dark:bg-[#12161B] shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:shadow-none transition-colors duration-150',
      className
    )}
  >
    {children}
  </section>
);

export const FieldLabel: React.FC<{
  htmlFor?: string;
  children: React.ReactNode;
  hint?: string;
}> = ({ htmlFor, children, hint }) => (
  <div className="flex items-baseline justify-between gap-2 mb-1.5">
    <label
      htmlFor={htmlFor}
      className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
    >
      {children}
    </label>
    {hint && <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{hint}</span>}
  </div>
);

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full min-h-[44px] h-11 rounded-lg border border-zinc-300 dark:border-zinc-700/80 bg-white dark:bg-[#0D1014] px-3 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition-[border-color,box-shadow,background-color] duration-150 hover:border-zinc-400 dark:hover:border-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'w-full min-h-[44px] h-11 rounded-lg border border-zinc-300 dark:border-zinc-700/80 bg-white dark:bg-[#0D1014] px-3 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 transition-[border-color,box-shadow,background-color] duration-150 hover:border-zinc-400 dark:hover:border-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500 cursor-pointer',
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-lg border border-zinc-300 dark:border-zinc-700/80 bg-white dark:bg-[#0D1014] px-3 py-2.5 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 transition-[border-color,box-shadow,background-color] duration-150 hover:border-zinc-400 dark:hover:border-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const FieldError: React.FC<{ message?: string }> = ({ message }) => {
  if (!message) return null;
  return (
    <motion.p
      initial={{ opacity: 0, y: -3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      className="mt-1 text-xs text-rose-600 dark:text-rose-400"
    >
      {message}
    </motion.p>
  );
};

export const ModalDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, description, children, maxWidthClass = 'max-w-lg' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
          <motion.div
            key="modal-surface"
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'relative z-10 w-full rounded-t-2xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#12161B] shadow-2xl max-h-[90dvh] overflow-y-auto overscroll-contain',
              maxWidthClass
            )}
          >
            <div
              aria-hidden="true"
              className="sm:hidden w-10 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700 mx-auto mt-2.5"
            />
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800/80 px-4 sm:px-5 py-3.5 sm:py-4">
              <div className="min-w-0">
                <h2 id="modal-title" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {title}
                </h2>
                {description && (
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog"
                className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  busy?: boolean;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  variant = 'danger',
  busy = false,
}) => (
  <ModalDialog open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
    <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">{message}</p>
    <div className="mt-5 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 sm:gap-3">
      <Button variant="outline" onClick={onClose} disabled={busy} className="w-full sm:w-auto">
        {cancelLabel}
      </Button>
      <Button variant={variant} onClick={onConfirm} disabled={busy} className="w-full sm:w-auto">
        {busy ? 'Memproses...' : confirmLabel}
      </Button>
    </div>
  </ModalDialog>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <motion.div
    initial={{ opacity: 0, y: 4 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
    className="flex flex-col items-center justify-center text-center px-6 py-10"
  >
    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</p>
    <p className="mt-1.5 max-w-md text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
      {description}
    </p>
    {actionLabel && onAction && (
      <Button variant="primary" size="sm" onClick={onAction} className="mt-4">
        {actionLabel}
      </Button>
    )}
  </motion.div>
);
