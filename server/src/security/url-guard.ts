import { lookup } from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'
import { Agent, fetch } from 'undici'
import { SafeUrlSchema } from '../schemas.ts'

const TIMEOUT_MS = 10_000
const MAX_BYTES = 2 * 1024 * 1024
const MAX_REDIRECTS = 5

/** A URL we refuse or fail to fetch; the message is safe to show to the user. */
export class UrlGuardError extends Error {
  override name = 'UrlGuardError'
}

const blocked = new BlockList()
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  blocked.addSubnet(network, prefix)

// IPv6 is an allowlist: only global unicast, minus the ranges that embed an IPv4 address.
const globalV6 = new BlockList()
globalV6.addSubnet('2000::', 3, 'ipv6')
for (const [network, prefix] of [
  ['2001::', 32],
  ['2001:db8::', 32],
  ['2002::', 16],
] as const)
  blocked.addSubnet(network, prefix, 'ipv6')

export function isPublicAddress(address: string) {
  const version = isIP(address)
  if (version === 4) return !blocked.check(address)
  return version === 6 && globalV6.check(address, 'ipv6') && !blocked.check(address, 'ipv6')
}

/** Resolves a host and refuses it if any of its addresses is private. */
async function resolvePublic(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, '')
  const addresses = await lookup(host, { all: true }).catch(() => {
    throw new UrlGuardError(`Hôte introuvable : ${host}`)
  })
  if (addresses.length === 0 || !addresses.every((a) => isPublicAddress(a.address)))
    throw new UrlGuardError(`Adresse locale ou privée refusée : ${host}`)
  return addresses
}

/** Validates the protocol and the resolved addresses, then returns the normalized URL. */
export async function assertPublicUrl(input: string) {
  const parsed = SafeUrlSchema.safeParse(input)
  if (!parsed.success) throw new UrlGuardError('URL refusée : seuls http et https sont acceptés.')
  await resolvePublic(new URL(parsed.data).hostname)
  return parsed.data
}

// The socket connects to the addresses checked here, so a second DNS answer cannot redirect it (DNS rebinding).
const guardedAgent = new Agent({
  connect: {
    lookup: (hostname, options, callback) => {
      resolvePublic(hostname).then(
        (addresses) =>
          options.all
            ? callback(null, addresses)
            : callback(null, addresses[0]!.address, addresses[0]!.family),
        (error: Error) => callback(error, ''),
      )
    },
  },
})

export type Page = { url: string; body: string }

/** Downloads a public page: 10 s and 2 MB at most, every redirect checked again. */
export async function fetchPage(input: string): Promise<Page> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  let url = input
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    // Needed on top of the agent's check: sockets skip the lookup when the host is an IP address.
    url = await assertPublicUrl(url)
    const response = await fetch(url, {
      dispatcher: guardedAgent,
      redirect: 'manual',
      signal,
      headers: {
        'User-Agent': 'SlyBot/1.0',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, application/json, text/html;q=0.9',
      },
    }).catch((error: Error) => {
      if (signal.aborted) throw new UrlGuardError('Délai de 10 s dépassé.')
      throw error.cause instanceof UrlGuardError ? error.cause : new UrlGuardError('Connexion impossible.')
    })

    const location = response.headers.get('location')
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel()
      url = new URL(location, url).href
      continue
    }
    if (!response.ok) {
      await response.body?.cancel()
      throw new UrlGuardError(`Réponse HTTP ${response.status}.`)
    }
    const bytes = await readLimited(response.body ?? [], MAX_BYTES).catch((error: Error) => {
      throw signal.aborted ? new UrlGuardError('Délai de 10 s dépassé.') : error
    })
    return { url, body: decode(bytes, response.headers.get('content-type') ?? '') }
  }
  throw new UrlGuardError('Trop de redirections.')
}

/** Counts decompressed bytes, so a small compressed bomb is stopped too. */
export async function readLimited(chunks: AsyncIterable<Uint8Array> | Iterable<Uint8Array>, limit: number) {
  const parts: Uint8Array[] = []
  let size = 0
  for await (const chunk of chunks) {
    size += chunk.byteLength
    if (size > limit) throw new UrlGuardError('Réponse trop volumineuse (2 Mo maximum).')
    parts.push(chunk)
  }
  return Buffer.concat(parts)
}

function decode(bytes: Buffer, contentType: string) {
  const declared = /charset=["']?([\w-]+)/i.exec(contentType) ??
    /(?:charset|encoding)=["']?([\w-]+)/i.exec(bytes.toString('latin1', 0, 1024))
  try {
    return new TextDecoder(declared?.[1] ?? 'utf-8').decode(bytes)
  } catch {
    return bytes.toString('utf8')
  }
}
