export default function IntegrationCredentialModal({ title, credential, onClose }) {
  if (!credential) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="integration-credential-title" className="w-full max-w-xl space-y-4 rounded-xl border border-line bg-white p-6 shadow-2xl">
        <div>
          <h2 id="integration-credential-title" className="text-lg font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-sm text-muted">The secret is shown once. Copy it to the trusted integration now; rotating it revokes the previous credential.</p>
        </div>
        <CredentialField label="Credential ID" value={credential.credentialId} />
        <CredentialField label="Credential secret (hex)" value={credential.credentialSecret} />
        <div className="rounded-lg bg-panel p-3 text-xs text-muted">
          Sign the exact JSON request body with HMAC-SHA256 using the decoded hex secret. The message to sign is <code className="text-ink">&lt;unix-timestamp-ms&gt;.&lt;raw-body-bytes&gt;</code>. Send the signature with <code className="text-ink">X-Credential-Id</code>, <code className="text-ink">X-Timestamp</code>, and <code className="text-ink">X-Signature</code>. Requests expire after five minutes and are replay protected.
        </div>
        <p className="break-all text-xs text-muted">Endpoint: <code className="text-ink">{credential.endpoint}</code></p>
        <div className="flex justify-end"><button type="button" className="btn-primary text-xs" onClick={onClose}>I saved the credential</button></div>
      </section>
    </div>
  );
}

function CredentialField({ label, value }) {
  return (
    <label className="label block">
      {label}
      <textarea readOnly rows={2} className="input mt-1 select-all font-mono text-xs" value={value} onFocus={(event) => event.target.select()} />
    </label>
  );
}
