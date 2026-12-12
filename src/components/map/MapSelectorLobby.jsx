import { useRef, useState } from 'react'
import {
  CheckCircle2,
  Eye,
  Globe,
  Image as ImageIcon,
  Layers,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { uploadImage } from '../../api/notes'
import { resolveMapImageUrl } from '../../lib/mapSchema'
import { useAuth } from '../../lib/authContext'

export default function MapSelectorLobby({
  maps = [],
  territories = [],
  onSelectMap,
  onCreateMap,
  onDeleteMap,
  onRefresh,
  onSwitchToReader,
  onOpenGalleryPicker,
  externalNewImageUrl = '',
  onClearExternalNewImageUrl,
}) {
  const { token } = useAuth()
  const [filterType, setFilterType] = useState('all')
  const [creatingType, setCreatingType] = useState(null)
  const [newTitle, setNewTitle] = useState('')
  const [newImageUrl, setNewImageUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const fileInputRef = useRef(null)

  const resolvedPreviewUrl = externalNewImageUrl || newImageUrl

  const countTerritories = (slug) =>
    territories.filter((t) => (t.mapSlug || 'mapa-treidad') === slug).length

  const filteredMaps = maps.filter((m) =>
    filterType === 'all' ? true : (m.mapType || 'globe-3d') === filterType
  )

  const globes = filteredMaps.filter((m) => (m.mapType || 'globe-3d') === 'globe-3d')
  const flats = filteredMaps.filter((m) => m.mapType === 'flat-2d')

  const openCreator = (type) => {
    setCreatingType(type)
    setNewTitle('')
    onClearExternalNewImageUrl?.()
    setNewImageUrl(
      resolveMapImageUrl(
        type === 'flat-2d' ? '/maps/ciudad-lyca-demo.svg' : '/maps/treidad-map.png'
      )
    )
    setUploadError('')
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadError('')

    if (token) {
      setUploading(true)
      try {
        const uploaded = await uploadImage({ file, folder: 'maps' }, token)
        if (uploaded?.url) {
          onClearExternalNewImageUrl?.()
          setNewImageUrl(uploaded.url)
        }
      } catch (err) {
        setUploadError(err?.message || 'No se pudo subir la imagen a Storage.')
      } finally {
        setUploading(false)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onClearExternalNewImageUrl?.()
        setNewImageUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleConfirmCreate = (e) => {
    e.preventDefault()
    if (!creatingType) return
    onCreateMap({
      title: newTitle.trim(),
      mapType: creatingType,
      mapImageUrl: resolvedPreviewUrl.trim(),
    })
    onClearExternalNewImageUrl?.()
    setCreatingType(null)
  }

  return (
    <div className="h-full w-full overflow-y-auto bg-void px-4 sm:px-8 py-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Cabecera del Lobby */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
          <div className="space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-cyan">
              Estudio Cartográfico · Modo Escritor
            </span>
            <h1
              className="text-2xl sm:text-3xl font-bold text-text-primary"
              style={{ fontFamily: 'var(--font-cinzel)' }}
            >
              Elige un Mapa o Crea uno Nuevo
            </h1>
            <p className="max-w-2xl text-sm text-text-secondary">
              Trabaja sobre el globo terráqueo 3D (con proyecciones, atmósferas y Balances) o abre el editor exclusivo 2D para ciudades, regiones y continentes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onSwitchToReader && (
              <button
                type="button"
                onClick={onSwitchToReader}
                className="inline-flex items-center gap-1.5 border border-border-light bg-surface px-3.5 py-2 text-xs font-semibold text-text-secondary hover:border-cyan hover:text-cyan transition-colors hex-clip-sm"
              >
                <Eye size={14} /> Vista lector
              </button>
            )}
            <button
              type="button"
              onClick={() => openCreator('flat-2d')}
              className="inline-flex items-center gap-1.5 bg-gold px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-void hover:brightness-110 transition-all hex-clip-sm"
            >
              <Plus size={15} /> Nuevo Mapa 2D
            </button>
            <button
              type="button"
              onClick={() => openCreator('globe-3d')}
              className="inline-flex items-center gap-1.5 border border-cyan/50 bg-cyan/12 px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-cyan hover:bg-cyan hover:text-void transition-colors hex-clip-sm"
            >
              <Globe size={15} /> Nuevo Globo 3D
            </button>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                title="Recargar mapas desde la API"
                className="inline-flex items-center gap-1.5 border border-border-light bg-surface px-3 py-2 text-xs text-text-muted hover:text-text-primary hex-clip-sm"
              >
                <RefreshCw size={13} /> Sincronizar
              </button>
            )}
          </div>
        </div>

        {/* Formulario inline de creación */}
        {creatingType && (
          <form
            onSubmit={handleConfirmCreate}
            className="border border-gold/45 bg-deep/95 p-5 shadow-2xl hex-clip space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                {creatingType === 'flat-2d' ? (
                  <MapIcon size={17} className="text-gold" />
                ) : (
                  <Globe size={17} className="text-cyan" />
                )}
                <h2
                  className="text-base font-bold text-gold-light"
                  style={{ fontFamily: 'var(--font-cinzel)' }}
                >
                  {creatingType === 'flat-2d'
                    ? 'Crear Nuevo Mapa 2D (Ciudad / Continente)'
                    : 'Crear Nuevo Globo 3D'}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Cancelar creación"
                onClick={() => setCreatingType(null)}
                className="p-1 text-text-muted hover:text-ember"
              >
                <X size={16} />
              </button>
            </div>

            {uploadError && (
              <p className="border border-ember/50 bg-ember/10 px-3 py-2 text-xs text-ember">
                {uploadError}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-map-title"
                  className="text-xs font-semibold uppercase tracking-[0.12em] text-gold"
                >
                  Nombre del mapa *
                </label>
                <input
                  id="new-map-title"
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={
                    creatingType === 'flat-2d'
                      ? 'Ej: Puerto de Acnil o Continente Whar'
                      : 'Ej: Nuevo Mundo / Plano Astral'
                  }
                  className="w-full border border-border-light bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-map-img"
                  className="text-xs font-semibold uppercase tracking-[0.12em] text-gold"
                >
                  Imagen del mapa (Galería, URL o subir)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="new-map-img"
                    type="text"
                    value={resolvedPreviewUrl}
                    onChange={(e) => {
                      onClearExternalNewImageUrl?.()
                      setNewImageUrl(e.target.value)
                    }}
                    placeholder="https://... o sube una imagen"
                    className="flex-1 min-w-0 border border-border-light bg-surface px-3 py-2 font-mono text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
                  />
                  {onOpenGalleryPicker && (
                    <button
                      type="button"
                      onClick={onOpenGalleryPicker}
                      className="inline-flex shrink-0 items-center gap-1 border border-gold/45 bg-gold/10 px-2.5 py-2 text-xs font-semibold text-gold-light hover:bg-gold hover:text-void"
                    >
                      <ImageIcon size={13} /> Galería
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex shrink-0 items-center gap-1.5 border border-cyan/45 bg-cyan/10 px-3 py-2 text-xs font-semibold text-cyan hover:bg-cyan hover:text-void disabled:opacity-50"
                  >
                    <Upload size={13} /> {uploading ? 'Subiendo...' : 'Subir'}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <span>Tipo:</span>
                <button
                  type="button"
                  onClick={() => setCreatingType('flat-2d')}
                  className={`border px-2.5 py-1 text-xs font-semibold ${
                    creatingType === 'flat-2d'
                      ? 'border-gold bg-gold text-void'
                      : 'border-border-light bg-surface text-text-secondary'
                  }`}
                >
                  Mapa 2D exclusivo
                </button>
                <button
                  type="button"
                  onClick={() => setCreatingType('globe-3d')}
                  className={`border px-2.5 py-1 text-xs font-semibold ${
                    creatingType === 'globe-3d'
                      ? 'border-cyan bg-cyan text-void'
                      : 'border-border-light bg-surface text-text-secondary'
                  }`}
                >
                  Globo 3D
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCreatingType(null)}
                  className="border border-border-light bg-surface px-4 py-2 text-xs text-text-secondary hover:text-text-primary"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-gold px-5 py-2 text-xs font-bold uppercase tracking-[0.12em] text-void hover:brightness-110 hex-clip-sm"
                >
                  Crear y abrir editor
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Filtro rápido */}
        <div className="flex items-center gap-2">
          {[
            { id: 'all', label: `Todos (${maps.length})` },
            {
              id: 'globe-3d',
              label: `Globos 3D (${maps.filter((m) => (m.mapType || 'globe-3d') === 'globe-3d').length})`,
            },
            {
              id: 'flat-2d',
              label: `Mapas 2D (${maps.filter((m) => m.mapType === 'flat-2d').length})`,
            },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterType(f.id)}
              className={`border px-3 py-1.5 text-xs font-semibold transition-colors hex-clip-sm ${
                filterType === f.id
                  ? 'border-gold bg-gold/18 text-gold-light'
                  : 'border-border bg-surface/70 text-text-secondary hover:text-text-primary'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Sección Globos 3D */}
        {globes.length > 0 && (
          <section className="space-y-3">
            <h2
              className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-cyan"
              style={{ fontFamily: 'var(--font-cinzel)' }}
            >
              <Globe size={16} /> Globos Terráqueos 3D
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {globes.map((m) => (
                <MapCard
                  key={m.slug}
                  map={m}
                  territoryCount={countTerritories(m.slug)}
                  onOpen={() => onSelectMap(m.slug)}
                  onDelete={maps.length > 1 ? () => onDeleteMap(m) : null}
                />
              ))}
            </div>
          </section>
        )}

        {/* Sección Mapas 2D */}
        {flats.length > 0 && (
          <section className="space-y-3">
            <h2
              className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-gold-light"
              style={{ fontFamily: 'var(--font-cinzel)' }}
            >
              <MapIcon size={16} /> Mapas Planos 2D (Ciudades y Continentes)
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {flats.map((m) => (
                <MapCard
                  key={m.slug}
                  map={m}
                  territoryCount={countTerritories(m.slug)}
                  onOpen={() => onSelectMap(m.slug)}
                  onDelete={maps.length > 1 ? () => onDeleteMap(m) : null}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

function MapCard({ map, territoryCount, onOpen, onDelete }) {
  const isGlobe = (map.mapType || 'globe-3d') === 'globe-3d'
  return (
    <article className="group flex flex-col overflow-hidden border border-border bg-deep/90 transition-colors hover:border-gold/55 hex-clip">
      <div className="relative h-40 w-full overflow-hidden border-b border-border bg-abyss">
        {map.mapImageUrl ? (
          <img
            src={map.mapImageUrl}
            alt={map.title}
            className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-text-muted">
            <ImageIcon size={28} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-deep via-deep/20 to-transparent" />
        <span
          className={`absolute left-3 top-3 inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] backdrop-blur-sm ${
            isGlobe
              ? 'border-cyan/50 bg-abyss/85 text-cyan'
              : 'border-gold/50 bg-abyss/85 text-gold-light'
          }`}
        >
          {isGlobe ? <Globe size={11} /> : <MapIcon size={11} />}
          {isGlobe ? 'Globo 3D' : 'Plano 2D'}
        </span>
        <span
          className={`absolute right-3 top-3 inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] backdrop-blur-sm ${
            map.isPersisted
              ? 'border-whar/50 bg-abyss/85 text-whar'
              : 'border-border-light bg-abyss/85 text-text-muted'
          }`}
        >
          {map.isPersisted && <CheckCircle2 size={10} />}
          {map.isPersisted ? 'En BD' : 'Plantilla'}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div className="space-y-1">
          <h3
            className="text-base font-bold text-text-primary"
            style={{ fontFamily: 'var(--font-cinzel)' }}
          >
            {map.title}
          </h3>
          <p className="font-mono text-[11px] text-cyan">slug: {map.slug}</p>
          {map.resumen && (
            <p className="text-xs text-text-secondary line-clamp-2">{map.resumen}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/80 pt-3 text-[11px] font-mono text-text-muted">
          <span className="inline-flex items-center gap-1">
            <Layers size={12} className="text-gold" /> {territoryCount} territorios
          </span>
          {isGlobe && (
            <>
              <span>· {map.atmosphereLayers?.length || 0} atmósf.</span>
              <span>· {map.balances?.fixed?.length || 0} balances</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpen}
            className="flex-1 bg-gold px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] text-void hover:brightness-110 transition-all hex-clip-sm"
          >
            Editar mapa
          </button>
          {onDelete && (
            <button
              type="button"
              title="Eliminar mapa"
              aria-label={`Eliminar ${map.title}`}
              onClick={onDelete}
              className="border border-ember/40 bg-ember/10 p-2 text-ember hover:bg-ember hover:text-void transition-colors hex-clip-sm"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
