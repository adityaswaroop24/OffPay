# OffPay security roadmap

Keep OffPay in controlled test-money use. Start with wallet protection and transport security before adding Bluetooth or scaling infrastructure. The current Expo prototype uses a local Wi-Fi relay. Offline sends remain pending until the relay confirms them.

## Current baseline

The relay checks balances, applies debits and credits atomically and deduplicates transfer references. The prototype stores a reusable wallet secret in local SQLite and sends it over local HTTP. Device authentication is conditional. No independent security audit has been completed.

## Implementation order

1. Protect device keys with iOS Keychain and Android Keystore. Encrypt sensitive local records, authenticate users and require approval bound to the exact recipient and amount. Test cancellation, device loss and recovery.
2. Replace the development relay with an authenticated HTTPS API. Use a TypeScript backend, PostgreSQL ledger and Docker for reproducible development. Test access control, backups and restoration.
3. Sign transfer instructions and enforce replay protection, spending limits and reconciliation. Test duplicate retries, conflicting offline spends, interrupted writes and restored devices. Signatures alone cannot prevent offline double spending. Keep receipts pending until confirmed.
4. Add Bluetooth handoff after validating the transfer protocol. Test two devices with no network and reconnect them in both orders. Verify that rejected transfers release reservations and balances reconcile.
5. Add fraud monitoring, privacy-aware audit logs and incident response. Review against OWASP MASVS and ASVS, then arrange independent testing and resolve findings.
6. Before real funds, validate payment partner requirements, applicable obligations and settlement processes. Revisit Kubernetes only when scaling or availability needs justify the operational cost.

## References

- [OWASP MASVS](https://mas.owasp.org/MASVS/)
- [OWASP transaction authorization](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html)
- [Kubernetes overview](https://kubernetes.io/docs/concepts/overview/)
