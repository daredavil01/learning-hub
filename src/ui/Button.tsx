// Buttons on the Signal Grid tokens (.btn in tokens.css).
//
// <Button variant="primary" icon="plus" onClick={…}>Add</Button>
// <Button variant="ghost" icon="x" label="Close" />          icon-only: `label` becomes aria-label
// <Button variant="signal">Start</Button>                     the one "do it now" action per view (volt)
// <Link to={…} className={buttonClass('secondary', 'sm')}>    link styled as a button (Link is in src/app/router)
//
// variant: primary | secondary (default) | ghost | signal | danger · size: sm | md (default) | lg
// Every other prop goes to the <button>. type defaults to "button".
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from './Icon.tsx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'signal' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export const buttonClass = (variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', iconOnly = false, extra = '') =>
  ['btn', `btn-${variant}`, size !== 'md' && `btn-${size}`, iconOnly && 'btn-icon', extra].filter(Boolean).join(' ');

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  /** Icon after the text (e.g. arrow-right). */
  iconEnd?: IconName;
  /** Accessible name for an icon-only button (no children). */
  label?: string;
  children?: ReactNode;
};

export function Button({ variant = 'secondary', size = 'md', icon, iconEnd, label, children, className = '', type = 'button', ...rest }: Props) {
  const iconOnly = !children && !!icon;
  const px = size === 'lg' ? 18 : 16;
  return (
    <button type={type} className={buttonClass(variant, size, iconOnly, className)} aria-label={iconOnly ? label : rest['aria-label']} title={iconOnly ? label : rest.title} {...rest}>
      {icon && <Icon name={icon} size={px} />}
      {children}
      {iconEnd && <Icon name={iconEnd} size={px} />}
    </button>
  );
}
