import { Capacitor } from '@capacitor/core'
import { supabase } from './supabase'

export type AuthDeepLinkKind = 'login' | 'reset'

export interface PhoneCountry {
  iso: string
  dial: string
  name: string
  flag: string
}

/** URL a la que vuelve Supabase después de Google o después del correo de recuperación. */
export function authRedirectUrl(kind: 'oauth' | 'recovery'): string {
  if (Capacitor.isNativePlatform()) {
    return kind === 'oauth'
      ? 'com.inven.easy://auth-callback'
      : 'com.inven.easy://reset-password'
  }
  return kind === 'oauth'
    ? `${window.location.origin}/`
    : `${window.location.origin}/reset-password`
}

// ===== DETECCIÓN AUTOMÁTICA DE PAÍS PARA TELÉFONOS =====

// Código ISO del país → código telefónico internacional.
const ISO_DIAL: Record<string, string> = Object.fromEntries(
  (
    'AD:376,AE:971,AF:93,AG:1268,AI:1264,AL:355,AM:374,AO:244,AQ:672,AR:54,AS:1684,AT:43,AU:61,AW:297,AX:358,AZ:994,' +
    'BA:387,BB:1246,BD:880,BE:32,BF:226,BG:359,BH:973,BI:257,BJ:229,BL:590,BM:1441,BN:673,BO:591,BQ:599,BR:55,BS:1242,BT:975,BW:267,BY:375,BZ:501,' +
    'CA:1,CC:61,CD:243,CF:236,CG:242,CH:41,CI:225,CK:682,CL:56,CM:237,CN:86,CO:57,CR:506,CU:53,CV:238,CW:599,CX:61,CY:357,CZ:420,' +
    'DE:49,DJ:253,DK:45,DM:1767,DO:1809,DZ:213,' +
    'EC:593,EE:372,EG:20,EH:212,ER:291,ES:34,ET:251,' +
    'FI:358,FJ:679,FK:500,FM:691,FO:298,FR:33,' +
    'GA:241,GB:44,GD:1473,GE:995,GF:594,GG:44,GH:233,GI:350,GL:299,GM:220,GN:224,GP:590,GQ:240,GR:30,GT:502,GU:1671,GW:245,GY:592,' +
    'HK:852,HN:504,HR:385,HT:509,HU:36,' +
    'ID:62,IE:353,IL:972,IM:44,IN:91,IO:246,IQ:964,IR:98,IS:354,IT:39,' +
    'JE:44,JM:1876,JO:962,JP:81,' +
    'KE:254,KG:996,KH:855,KI:686,KM:269,KN:1869,KP:850,KR:82,KW:965,KY:1345,KZ:7,' +
    'LA:856,LB:961,LC:1758,LI:423,LK:94,LR:231,LS:266,LT:370,LU:352,LV:371,LY:218,' +
    'MA:212,MC:377,MD:373,ME:382,MF:590,MG:261,MH:692,MK:389,ML:223,MM:95,MN:976,MO:853,MP:1670,MQ:596,MR:222,MS:1664,MT:356,MU:230,MV:960,MW:265,MX:52,MY:60,MZ:258,' +
    'NA:264,NC:687,NE:227,NF:672,NG:234,NI:505,NL:31,NO:47,NP:977,NR:674,NU:683,NZ:64,' +
    'OM:968,' +
    'PA:507,PE:51,PF:689,PG:675,PH:63,PK:92,PL:48,PM:508,PR:1787,PS:970,PT:351,PW:680,PY:595,' +
    'QA:974,' +
    'RE:262,RO:40,RS:381,RU:7,RW:250,' +
    'SA:966,SB:677,SC:248,SD:249,SE:46,SG:65,SH:290,SI:386,SJ:47,SK:421,SL:232,SM:378,SN:221,SO:252,SR:597,SS:211,ST:239,SV:503,SX:1721,SY:963,SZ:268,' +
    'TC:1649,TD:235,TG:228,TH:66,TJ:992,TK:690,TL:670,TM:993,TN:216,TO:676,TR:90,TT:1868,TV:688,TW:886,TZ:255,' +
    'UA:380,UG:256,US:1,UY:598,UZ:998,' +
    'VA:39,VC:1784,VE:58,VG:1284,VI:1340,VN:84,VU:678,' +
    'WF:681,WS:685,' +
    'YE:967,YT:262,' +
    'ZA:27,ZM:260,ZW:263'
  )
    .split(',')
    .map((pair) => pair.split(':') as [string, string])
)

// Prefijos ordenados del más largo al más corto para reconocer el país.
const DIAL_ENTRIES = Object.entries(ISO_DIAL).sort(
  (a, b) => b[1].length - a[1].length
)

const TZ_TO_ISO: Record<string, string> = {
  'America/Bogota': 'CO',
  'America/Mexico_City': 'MX',
  'America/Lima': 'PE',
  'America/Santiago': 'CL',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Caracas': 'VE',
  'America/Guayaquil': 'EC',
  'America/La_Paz': 'BO',
  'America/Asuncion': 'PY',
  'America/Montevideo': 'UY',
  'America/Panama': 'PA',
  'America/Costa_Rica': 'CR',
  'America/Guatemala': 'GT',
  'America/El_Salvador': 'SV',
  'America/Tegucigalpa': 'HN',
  'America/Managua': 'NI',
  'America/Santo_Domingo': 'DO',
  'America/Puerto_Rico': 'PR',
  'America/Havana': 'CU',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'Europe/Madrid': 'ES',
  'Europe/London': 'GB',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Rome': 'IT',
  'Europe/Lisbon': 'PT',
  'Europe/Brussels': 'BE',
  'Europe/Amsterdam': 'NL',
  'Europe/Zurich': 'CH',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/Copenhagen': 'DK',
  'Europe/Warsaw': 'PL',
  'Europe/Moscow': 'RU',
  'Asia/Tokyo': 'JP',
  'Asia/Shanghai': 'CN',
  'Asia/Kolkata': 'IN',
  'Asia/Dubai': 'AE',
  'Africa/Lagos': 'NG',
  'Africa/Johannesburg': 'ZA',
  'Africa/Cairo': 'EG',
  'Australia/Sydney': 'AU',
  'Pacific/Auckland': 'NZ',
}

function flagEmoji(iso: string): string {
  return iso
    .toUpperCase()
    .split('')
    .map((ch) => String.fromCodePoint(0x1f1e6 + ch.charCodeAt(0) - 65))
    .join('')
}

function countryName(iso: string): string {
  try {
    const names = new Intl.DisplayNames(['es'], { type: 'region' })
    return names.of(iso) || iso
  } catch {
    return iso
  }
}

function infoForIso(iso: string): PhoneCountry {
  const code = ISO_DIAL[iso] ? iso : 'CO'
  return {
    iso: code,
    dial: `+${ISO_DIAL[code]}`,
    name: countryName(code),
    flag: flagEmoji(code),
  }
}

/** País del dispositivo según el idioma o la zona horaria; si no, Colombia. */
export function detectDeviceCountry(): PhoneCountry {
  try {
    const nav = typeof navigator !== 'undefined' ? navigator : undefined
    const locales = nav ? [nav.language, ...(nav.languages || [])] : []
    for (const loc of locales) {
      if (!loc) continue
      try {
        const region = new Intl.Locale(loc).region
        if (region && ISO_DIAL[region]) return infoForIso(region)
      } catch {
        // locale no válido: probar con el texto
      }
      const region = String(loc).split(/[-_]/)[1]?.toUpperCase()
      if (region && ISO_DIAL[region]) return infoForIso(region)
    }
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const iso = tz ? TZ_TO_ISO[tz] : undefined
    if (iso && ISO_DIAL[iso]) return infoForIso(iso)
  } catch {
    // sin acceso al idioma o la zona horaria
  }
  return infoForIso('CO')
}

/** Busca el país cuyo prefijo coincide con los primeros dígitos. */
function matchCountry(digits: string): string | null {
  if (!digits) return null
  for (const [iso, dial] of DIAL_ENTRIES) {
    if (digits.startsWith(dial)) {
      // Para prefijos compartidos (1, 7) se exige un largo mínimo razonable.
      return iso
    }
  }
  return null
}

/**
 * País detectado a partir del número escrito.
 * Si empieza con "+" o "00", se reconoce el prefijo internacional.
 * Si es un número local, se usa el país del dispositivo.
 */
export function detectCountryFromPhone(raw: string): PhoneCountry {
  const value = raw.trim()
  const digits = value.replace(/\D/g, '')
  if (!digits) return detectDeviceCountry()

  if (value.startsWith('+') || value.startsWith('00')) {
    const intlDigits = value.startsWith('+') ? digits : digits.slice(2)
    const iso = matchCountry(intlDigits)
    if (iso) return infoForIso(iso)
    return detectDeviceCountry()
  }

  // Número largo sin "+": probablemente ya trae el código de país.
  if (digits.length >= 11) {
    const iso = matchCountry(digits)
    if (iso) return infoForIso(iso)
  }
  return detectDeviceCountry()
}

/**
 * Deja el teléfono en formato internacional: +573001234567.
 * Si no trae código de país, agrega el país detectado automáticamente.
 */
export function normalizePhone(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  if (value.startsWith('+')) return '+' + value.slice(1).replace(/\D/g, '')
  if (value.startsWith('00')) return '+' + value.slice(2).replace(/\D/g, '')

  const digits = value.replace(/\D/g, '')
  if (!digits) return ''

  // Número largo que ya incluye código de país (por ejemplo 573001234567).
  if (digits.length >= 11 && matchCountry(digits)) return '+' + digits

  return `${detectDeviceCountry().dial}${digits}`
}

export function isValidPhone(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone)
}

/**
 * Procesa el enlace que abre la app después de Google o del correo de recuperación.
 * Devuelve 'login' o 'reset' si la sesión quedó lista, o null si no aplica.
 */
export async function handleAuthDeepLink(url: string): Promise<AuthDeepLinkKind | null> {
  if (!url || !url.startsWith('com.inven.easy://')) return null

  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }

  const kind: AuthDeepLinkKind = parsed.hostname === 'reset-password' ? 'reset' : 'login'

  // El usuario canceló en Google o el enlace trajo un error.
  if (parsed.searchParams.get('error')) return 'login'

  const code = parsed.searchParams.get('code')
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''))
  const accessToken = hash.get('access_token')
  const refreshToken = hash.get('refresh_token')

  try {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      if (error) throw error
    } else if (accessToken && refreshToken) {
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      })
      if (error) throw error
    } else {
      return null
    }
    return kind
  } catch (err) {
    console.warn('No se pudo completar el enlace de acceso:', err)
    return null
  }
}
