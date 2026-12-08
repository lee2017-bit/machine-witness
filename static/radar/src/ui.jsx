import React from 'react';

export function Button({ appearance = 'default', children, ...rest }) {
  return (
    <button className={`btn btn-${appearance}`} {...rest}>
      {children}
    </button>
  );
}

export function Banner({ tone = 'info', title, children, onClose }) {
  return (
    <div className={`banner banner-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <div>
        {title ? <b>{title}</b> : null}
        {children ? <div className="banner-body">{children}</div> : null}
      </div>
      {onClose ? (
        <button className="banner-close" aria-label="Dismiss" onClick={onClose}>
          ×
        </button>
      ) : null}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty card">
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}

const VERDICT_TEXT = {
  effective: ['success', 'Fix verified'],
  not_effective: ['removed', 'No measurable drop'],
  monitoring: ['inprogress', 'Verifying'],
  insufficient_data: ['default', 'Not enough data'],
};

export function VerdictLozenge({ verdict }) {
  const [tone, text] = VERDICT_TEXT[verdict] || ['default', verdict];
  return <span className={`lozenge lz-${tone}`}>{text}</span>;
}

const STATUS_TEXT = {
  open: ['moved', 'Needs action'],
  verifying: ['inprogress', 'Verifying fix'],
  effective: ['success', 'Closed: fix worked'],
  not_effective: ['removed', 'Reopened'],
};

export function StatusLozenge({ status }) {
  const [tone, text] = STATUS_TEXT[status] || ['default', status];
  return <span className={`lozenge lz-${tone}`}>{text}</span>;
}

export function timeAgo(ts, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} d ago`;
}
