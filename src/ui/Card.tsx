// Card surface (.card in tokens.css).
//
// <Card>…</Card>                         white surface, 14px radius, hairline + soft shadow
// <Card track="build">…</Card>           3px track stripe on the left; children can read var(--track)
// <Card variant="raised" | "sunken">     elevation variants · <Card as="section" aria-labelledby=…>
// <Card pad="sm" | "md" | "lg" | "none"> padding (default md = 24px; sm = 16px)
import type { HTMLAttributes, ReactNode } from 'react';
import type { Track } from '../lib/plan.ts';

type Props = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article' | 'aside' | 'li';
  track?: Track;
  variant?: 'plain' | 'raised' | 'sunken';
  pad?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
  children?: ReactNode;
};

export function Card({ as: Tag = 'div', track, variant = 'plain', pad = 'md', interactive, className = '', children, ...rest }: Props) {
  const cls = ['card', variant !== 'plain' && `card-${variant}`, pad !== 'md' && `card-pad-${pad}`, interactive && 'card-interactive', className]
    .filter(Boolean).join(' ');
  return <Tag className={cls} data-track={track} {...rest}>{children}</Tag>;
}
