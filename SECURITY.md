# Security Policy

## Environment & Secret Hygiene

StrikeProof strictly separates public configuration from sensitive runtime credentials:

- **Never commit** `.env`, `.env.local`, or `contracts/.env`. These files are explicitly excluded in `.gitignore`.
- **Use `.env.example`** as a template only.
- **Testnet-Only Signer Keys:** Configure `PAYER_PRIVATE_KEY` and `DEPLOYER_PRIVATE_KEY` with dedicated, low-value testnet wallets only. Never store mainnet treasury keys in local environment files.
- **Vercel / Production Secrets:** Store `DEEPSEEK_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, and `PAYER_PRIVATE_KEY` inside encrypted platform environment variables (never in `NEXT_PUBLIC_*` variables).

## Reporting a Vulnerability

If you discover a security issue in `BountyMandateRegistry.sol`, the verifier sandbox, or the HSP settlement pipeline, please open a private security advisory on GitHub or contact the maintainers before public disclosure.
