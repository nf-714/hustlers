import { ROUNDS } from "../engine/data";

export function TopBar({
  round,
  done,
  onRules,
  onLog,
  showProgress = true,
}: {
  round: number;
  done?: boolean;
  onRules?: () => void;
  onLog?: () => void;
  showProgress?: boolean;
}) {
  const pct = done ? 1 : round / ROUNDS;
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark">
          <i />
        </span>
        <span className="brand-name">HUSTLE</span>
      </div>
      {showProgress ? (
        <div className="progress">
          <span className="mono-small">
            ROUND {round} / {ROUNDS}
          </span>
          <span className="progress-track">
            <span className="progress-fill" style={{ width: `${Math.min(1, pct) * 100}%` }} />
          </span>
        </div>
      ) : (
        <span />
      )}
      <div className="top-actions">
        {onRules && (
          <button className="chip-btn" onClick={onRules}>
            RULES
          </button>
        )}
        {onLog && (
          <button className="chip-btn" onClick={onLog}>
            LOG
          </button>
        )}
      </div>
    </header>
  );
}
