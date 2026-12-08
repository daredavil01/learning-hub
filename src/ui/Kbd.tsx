// Keyboard key caps. <Kbd>C</Kbd> · <Keys keys={['G', 'T']} /> renders "G then T" with an accessible name.
// isMac() picks ⌘ vs Ctrl for labels: <Keys keys={[mod(), 'K']} />.
export function Kbd({ children }: { children: string }) {
  return <kbd>{children}</kbd>;
}

export function Keys({ keys, sequence }: { keys: string[]; sequence?: boolean }) {
  const name = keys.join(sequence ? ' then ' : ' + ');
  return (
    <span className="keys" aria-label={name}>
      {keys.map((k, i) => (
        <span key={i} aria-hidden="true">{i > 0 && sequence && <span className="keys-then">then</span>}<kbd>{k}</kbd></span>
      ))}
    </span>
  );
}

export const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const mod = () => (isMac() ? '⌘' : 'Ctrl');
