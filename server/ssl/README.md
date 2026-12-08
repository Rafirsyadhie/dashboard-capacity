# HTTPS certificate

Put the certificate and private key for HTTPS here, as PEM files:

- `eos.cert`: the server certificate, with any intermediate certificates pasted below it
- `eos.key`: the private key

`server/.env` points to them with `TLS_CERT_FILE=ssl/eos.cert` and `TLS_KEY_FILE=ssl/eos.key`. They are used only with `NODE_ENV=production` (`start-eos.cmd`). Git ignores everything in this folder except this file, so the key is never committed. See [docs/DEPLOYMENT.md](../../docs/DEPLOYMENT.md) §4b.
