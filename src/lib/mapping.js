import {
  Flame,
  Swords,
  Skull,
  Gem,
  Map,
  Users,
  Sparkles,
  Spool,
  Bug,
  Crown,
  Shield,
  Landmark,
  Eye,
  Zap,
  Leaf,
  Bone,
  Compass,
  Layers2,
  UtilityPole,
  Hexagon,
  Star,
} from 'lucide-react'

const KINGDOM_COLORS = {
  acnil: '#E8B24D',
  leim: '#FF7A45',
  sylvar: '#5CC97B',
  antimia: '#C4956A',
  thornel: '#9B6BFF',
}

const KINGDOM_ICONS = {
  acnil: Spool,
  leim: Hexagon,
  sylvar: Leaf,
  antimia: Layers2,
  thornel: UtilityPole,
}

const CATEGORY_META = {
  reino: { color: '#D4A843', icon: Landmark, label: 'Reinos' },
  personaje: { color: '#9B6BFF', icon: Users, label: 'Personajes' },
  magia: { color: '#4FE3D4', icon: Sparkles, label: 'Magia' },
  fauna: { color: '#5CC97B', icon: Bug, label: 'Fauna' },
  fragmento: { color: '#F0D78C', icon: Gem, label: 'Fragmentos' },
  region: { color: '#C4956A', icon: Map, label: 'Regiones' },
  balance: { color: '#FF7A45', icon: Zap, label: 'Balance' },
  objeto: { color: '#6FD6FF', icon: Shield, label: 'Objetos' },
  lugar: { color: '#4FE3D4', icon: Compass, label: 'Lugares' },
  escena: { color: '#9B6BFF', icon: Eye, label: 'Escenas' },
  treidad: { color: '#F0D78C', icon: Star, label: 'Treidad' },
  map: { color: '#4FE3D4', icon: Map, label: 'Territorio' },
}

function extractBaseCategory(categoria) {
  if (!categoria) return 'reino'
  if (categoria === 'treidad-personaje') return 'personaje'
  if (categoria === 'map-config') return 'map'
  return categoria.split('-')[0]
}

function extractKingdomSlug(categoria) {
  if (!categoria || categoria === 'treidad-personaje' || categoria === 'map-config') return null
  const parts = categoria.split('-')
  return parts.length > 1 ? parts[1] : null
}

export function getEntryMeta(entry) {
  const base = extractBaseCategory(entry?.categoria)
  const kingdomSlug = extractKingdomSlug(entry?.categoria)

  let color = CATEGORY_META[base]?.color || '#4FE3D4'
  let Icon = CATEGORY_META[base]?.icon || Gem
  const categoryLabel = CATEGORY_META[base]?.label || entry?.categoria || 'Nota'

  if (base === 'reino' && !kingdomSlug) {
    color = KINGDOM_COLORS[entry?.slug] || color
    Icon = KINGDOM_ICONS[entry?.slug] || Icon
  }

  if (kingdomSlug) {
    color = KINGDOM_COLORS[kingdomSlug] || color
    Icon = KINGDOM_ICONS[kingdomSlug] || Icon
  }

  if (base === 'personaje') {
    if (kingdomSlug === 'acnil') {
      color = KINGDOM_COLORS.acnil
      Icon = Crown
    } else if (kingdomSlug === 'leim') {
      color = KINGDOM_COLORS.leim
      Icon = Swords
    } else if (entry?.categoria === 'treidad-personaje') {
      color = '#F0D78C'
      Icon = Star
    }
  }

  if (base === 'magia') {
    color = '#4FE3D4'
    Icon = Sparkles
  } else if (base === 'fragmento') {
    color = '#F0D78C'
    Icon = Gem
  } else if (base === 'lugar') {
    color = KINGDOM_COLORS[kingdomSlug] || '#4FE3D4'
    Icon = Compass
  } else if (base === 'objeto') {
    color = KINGDOM_COLORS[kingdomSlug] || '#6FD6FF'
    Icon = Shield
  } else if (base === 'escena') {
    color = KINGDOM_COLORS[kingdomSlug] || '#9B6BFF'
    Icon = Eye
  } else if (base === 'treidad') {
    color = '#F0D78C'
    Icon = Star
  }

  return { color, Icon, categoryLabel, baseCategory: base, kingdomSlug }
}

export function getRouteForEntry(entry) {
  if (!entry) return null
  const base = extractBaseCategory(entry.categoria)
  const kingdomSlug = extractKingdomSlug(entry.categoria)

  if (base === 'reino' && !kingdomSlug) return `/kingdoms/${entry.slug}`
  if (base === 'personaje') return `/characters/${entry.id}`
  if (base === 'magia') return `/magic/${entry.id}`
  return `/notes/${entry.id}`
}

export const CATEGORIES = [
  {
    key: 'reino',
    label: 'Reinos',
    icon: Landmark,
    desc: 'Las tierras que se alzaron alrededor de los Fragmentos Blancos del Bosque.',
    route: '/kingdoms',
  },
  {
    key: 'personaje',
    label: 'Personajes',
    icon: Users,
    desc: 'Quienes cargan, estudian o enfrentan el poder de las Treidades.',
    route: '/characters',
  },
  {
    key: 'magia',
    label: 'Magia',
    icon: Sparkles,
    desc: 'Los sistemas y escuelas que dan forma al maná y los vínculos arcanos.',
    route: '/magic',
  },
]

export const KINGDOM_RESOURCES = [
  { key: 'personaje', label: 'Personajes', icon: Users },
  { key: 'magia', label: 'Magia', icon: Sparkles },
  { key: 'objeto', label: 'Objetos', icon: Shield },
  { key: 'fragmento', label: 'Fragmentos', icon: Gem },
  { key: 'lugar', label: 'Lugares', icon: Compass },
  { key: 'escena', label: 'Escenas', icon: Eye },
  { key: 'fauna', label: 'Fauna', icon: Bug },
  { key: 'reino', label: 'Territorios', icon: Map },
]
