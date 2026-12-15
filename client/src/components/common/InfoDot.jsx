/**
 * InfoDot — a small "(i)" with a contextual tooltip (native title). Used to
 * explain controls and metrics in plain language, per the ease-of-use goal.
 */
import { HelpCircle } from 'lucide-react';

export default function InfoDot({ text }) {
  return (
    <span className="hint" title={text} style={{ cursor: 'help' }}>
      <HelpCircle size={14} />
    </span>
  );
}
