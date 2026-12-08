import fs from 'node:fs';
import tls from 'node:tls';
import { env, resolveServerPath, tlsEnabled } from '../config/env.js';

function fail(message) {
  console.error(`Invalid HTTPS configuration: ${message}`);
  process.exit(1);
}

function readPem(name, file) {
  const full = resolveServerPath(file);
  let text;
  try {
    text = fs.readFileSync(full, 'utf8');
  } catch (err) {
    fail(`${name} cannot be read (${full}): ${err.code ?? err.message}`);
  }
  if (!text.includes('-----BEGIN')) {
    fail(
      `${name} (${full}) is not a PEM file. Convert it first, e.g. ` +
        (name === 'TLS_KEY_FILE'
          ? '`openssl pkey -inform der -in server.key -out server-pem.key`'
          : '`openssl x509 -inform der -in server.cert -out server-pem.cert`'),
    );
  }
  return text;
}

/**
 * Options for https.createServer, or null when HTTPS is off. Exits with a readable message when
 * a file is missing, is not PEM, or the key does not belong to the certificate.
 * Put any intermediate certificates in the same file, below the server certificate.
 */
export function loadTlsOptions() {
  if (!tlsEnabled) return null;
  const options = {
    cert: readPem('TLS_CERT_FILE', env.TLS_CERT_FILE),
    key: readPem('TLS_KEY_FILE', env.TLS_KEY_FILE),
    passphrase: env.TLS_KEY_PASSPHRASE,
    minVersion: 'TLSv1.2',
  };
  try {
    tls.createSecureContext(options);
  } catch (err) {
    const hint = /bad decrypt|passphrase/i.test(err.message)
      ? ' (the key is protected: set TLS_KEY_PASSPHRASE)'
      : /mismatch/i.test(err.message)
        ? ' (the key does not belong to this certificate)'
        : '';
    fail(`${err.message}${hint}`);
  }
  return options;
}
