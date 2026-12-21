import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { X509Certificate } from 'node:crypto'

// Only the public root is distributed. Discard its signing key immediately
// after issuing a single short-lived certificate for this computer.
export function cameraTls(addresses: string[], directory = 'certs-local') {
  if (process.env.CAMERA_CERT && process.env.CAMERA_KEY)
    return {
      cert: readFileSync(process.env.CAMERA_CERT),
      key: readFileSync(process.env.CAMERA_KEY),
      local: false,
    }
  const ips = ['127.0.0.1', ...addresses]
  const read = () => ({
    cert: readFileSync(join(directory, 'server.pem')),
    key: readFileSync(join(directory, 'server.key')),
    root: readFileSync(join(directory, 'Natal.cer')),
    local: true,
  })
  try {
    const existing = read()
    const cert = new X509Certificate(existing.cert)
    if (
      Date.parse(cert.validTo) > Date.now() + 86400000 &&
      ips.every((ip) => cert.checkIP(ip)) &&
      cert.verify(new X509Certificate(existing.root).publicKey)
    )
      return existing
  } catch {
    /* New installation, expired certificate or change of address. */
  }
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const dir = mkdtempSync(join(tmpdir(), 'natal-tls-'))
  const run = (...args: string[]) => execFileSync('openssl', args, { cwd: dir, stdio: 'pipe' })
  try {
    writeFileSync(
      join(dir, 'config.cnf'),
      `[req]
distinguished_name=dn
[dn]
[root]
basicConstraints=critical,CA:TRUE,pathlen:0
keyUsage=critical,keyCertSign,cRLSign
subjectKeyIdentifier=hash
[server]
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:localhost,${ips.map((ip) => 'IP:' + ip).join(',')}
authorityKeyIdentifier=keyid
`,
    )
    const request = ['req', '-config', 'config.cnf', '-new', '-newkey', 'rsa:2048', '-sha256', '-nodes']
    run(
      ...request,
      '-x509',
      '-days',
      '15',
      '-extensions',
      'root',
      '-subj',
      '/CN=Natal em Familia - Cameras',
      '-keyout',
      'root.key',
      '-out',
      'root.pem',
    )
    run(...request, '-subj', '/CN=Natal em Familia', '-keyout', 'server.key', '-out', 'server.csr')
    run(
      'x509',
      '-req',
      '-in',
      'server.csr',
      '-CA',
      'root.pem',
      '-CAkey',
      'root.key',
      '-CAcreateserial',
      '-days',
      '14',
      '-sha256',
      '-extfile',
      'config.cnf',
      '-extensions',
      'server',
      '-out',
      'server.pem',
    )
    run('x509', '-in', 'root.pem', '-outform', 'der', '-out', 'Natal.cer')
    for (const file of ['server.pem', 'server.key', 'Natal.cer'])
      writeFileSync(join(directory, file), readFileSync(join(dir, file)), { mode: 0o600 })
    return read()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
