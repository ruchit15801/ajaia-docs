import type { User } from "../types";

interface HeaderProps {
  user: User;
  demoUsers: User[];
  onNavigateHome: () => void;
  onSwitchUser: (userId: string) => void;
  onLogout: () => void;
  switching: boolean;
}

export function Header({
  user,
  demoUsers,
  onNavigateHome,
  onSwitchUser,
  onLogout,
  switching
}: HeaderProps) {
  return (
    <header className="top-header">
      <div className="header-inner">
        <button
          type="button"
          className="brand-link"
          onClick={onNavigateHome}
          aria-label="Ajaia Docs workspace"
        >
          <span className="brand-mark" aria-hidden="true">
            A
          </span>
          <span>Ajaia Docs</span>
        </button>

        <div className="header-account">
          <label htmlFor="account-switcher" className="account-label">
            Active account:
          </label>
          <select
            id="account-switcher"
            name="accountSwitcher"
            className="account-select"
            value={user.id}
            disabled={switching}
            onChange={(event) => onSwitchUser(event.target.value)}
          >
            {demoUsers.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name} ({candidate.email})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={onLogout}
            disabled={switching}
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
