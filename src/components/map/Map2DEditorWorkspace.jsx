import { useRef, useState } from 'react'
import {
  ArrowLeft,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Map as MapIcon,
  Save,
  SlidersHorizontal,
  Tag,
  Upload,
} from 'lucide-react'
import FlatMap2D from './FlatMap2D'
import TerritoryManagerPanel from './TerritoryManagerPanel'
import TerritoryHoverCard from './TerritoryHoverCard'
import { uploadImage } from '../../api/notes'
import { serializeMapConfigNote } from '../../lib/mapSchema'
import { useAuth } from '../../lib/authContext'

export default function Map2DEditorWorkspace({
  mapConfig,
  onUpdateMap,
  territories,
  wikiNotes,
  selectedId,
  onSelectId,
  onCreateTerritory,
  onUpdateTerritory,
  onUpdatePolygons,
  onSaveTerritory,
  onDeleteTerritory,
  onSaveMap,
  savingMap = false,
  savingTerritoryId = null,
  onPickGalleryImage,
  onBackToLobby,
  onOpenNote,
}) {
  const { token } = useAuth()
  const [panelOpen, setPanelOpen] = useState(true)
  const [showTerritories, setShowTerritories] = useState(true)
  const [showLabels, setShowLabels] = useState(true)
  const [hoverState, setHoverState] = useState({ territory: null, pos: null, uv: null })
  const [copiedConfig, setCopiedConfig] = useState(false)
  const [uploadingImg, setUploadingImg] = useState(false)
  const fileInputRef = useRef(null)

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (token) {
      setUploadingImg(true)
      try {
        const uploaded = await uploadImage({ file, folder: 'maps' }, token)
        if (uploaded?.url) {
          onUpdateMap({ mapImageUrl: uploaded.url })
        }
      } finally {
        setUploadingImg(false)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateMap({ mapImageUrl: reader.result })
      }
    }
    reader.readAsDataURL(file)
  }

  const handleCopyMapJson = async () => {
    const serialized = serializeMapConfigNote(mapConfig)
    await navigator.clipboard.writeText(serialized.content_md)
    setCopiedConfig(true)
    setTimeout(() => setCopiedConfig(false), 1800)
  }

  return (
    <div className="relative flex h-full w-full flex-col bg-void text-text-primary">
      {/* Barra superior exclusiva 2D */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-deep/95 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToLobby}
            className="inline-flex items-center gap-1.5 border border-border-light bg-surface px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:border-gold hover:text-gold hex-clip-sm"
          >
            <ArrowLeft size={14} /> Mapas
          </button>
          <MapIcon size={18} className="text-gold" aria-hidden="true" />
          <div>
            <div className="flex items-center gap-2">
              <h1
                className="text-sm sm:text-base font-bold uppercase tracking-[0.12em] text-text-primary"
                style={{ fontFamily: 'var(--font-cinzel)' }}
              >
                {mapConfig.title}
              </h1>
              <span className="border border-gold/45 bg-gold/12 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-gold-light">
                Editor 2D
              </span>
            </div>
            <p className="hidden sm:block text-[11px] font-mono text-text-muted">
              Pulsa <span className="text-cyan">Espacio</span> para soltar herramienta y volver a Explorar · Etiqueta:{' '}
              <span className="text-gold-light">[map2d]({mapConfig.slug})</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={showTerritories}
            onClick={() => setShowTerritories((v) => !v)}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-colors hex-clip-sm ${
              showTerritories
                ? 'border-cyan/50 bg-cyan/12 text-cyan'
                : 'border-border-light bg-surface text-text-muted'
            }`}
          >
            {showTerritories ? <Eye size={14} /> : <EyeOff size={14} />}
            <span className="hidden md:inline">Territorios</span>
          </button>

          <button
            type="button"
            aria-pressed={showLabels}
            onClick={() => setShowLabels((v) => !v)}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-colors hex-clip-sm ${
              showLabels
                ? 'border-gold/50 bg-gold/12 text-gold-light'
                : 'border-border-light bg-surface text-text-muted'
            }`}
          >
            <Tag size={14} />
            <span className="hidden md:inline">Etiquetas</span>
          </button>

          <button
            type="button"
            aria-pressed={panelOpen}
            onClick={() => setPanelOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-border-light bg-surface px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:border-gold hover:text-gold hex-clip-sm"
          >
            <SlidersHorizontal size={14} />
            <span className="hidden sm:inline">Panel</span>
          </button>

          {onSaveMap && (
            <button
              type="button"
              disabled={savingMap}
              onClick={onSaveMap}
              className="inline-flex items-center gap-1.5 bg-gold px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-void hover:brightness-110 disabled:opacity-60 hex-clip-sm"
            >
              <Save size={14} />
              <span>{savingMap ? 'Guardando...' : 'Guardar en BD'}</span>
            </button>
          )}
        </div>
      </header>

      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <div className="relative flex-1 min-w-0 min-h-0">
          <FlatMap2D
            config={mapConfig}
            exclusive2D={true}
            editorMode={true}
            territories={territories}
            showTerritories={showTerritories}
            showLabels={showLabels}
            selectedId={selectedId}
            hoveredId={hoverState.territory?.id || null}
            onHoverTerritory={(territory, pos, uv) =>
              setHoverState({ territory, pos, uv })
            }
            onSelectTerritory={(t) => {
              onSelectId(t.id)
              onOpenNote?.(t)
            }}
            onUpdateTerritoryPolygons={onUpdatePolygons}
          />
          <TerritoryHoverCard territory={hoverState.territory} position={hoverState.pos} />
        </div>

        {panelOpen && (
          <aside className="w-[21rem] shrink-0 overflow-y-auto border-l border-border bg-deep/95 p-3.5 backdrop-blur-md space-y-5">
            {/* Datos e Imagen del Mapa 2D */}
            <section className="space-y-3 border border-border bg-abyss/60 p-3 hex-clip-sm text-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                  Propiedades del Mapa 2D
                </h2>
                <button
                  type="button"
                  onClick={handleCopyMapJson}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan hover:underline"
                >
                  <Copy size={11} />
                  {copiedConfig ? 'Copiado' : 'JSON config'}
                </button>
              </div>

              <div className="space-y-1">
                <label htmlFor="map2d-title" className="text-text-secondary">
                  Título
                </label>
                <input
                  id="map2d-title"
                  type="text"
                  value={mapConfig.title}
                  onChange={(e) => onUpdateMap({ title: e.target.value })}
                  className="w-full border border-border-light bg-surface px-2.5 py-1.5 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="map2d-image" className="text-text-secondary">
                  Imagen del plano (Galería, URL o subir)
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    id="map2d-image"
                    type="text"
                    value={mapConfig.mapImageUrl}
                    onChange={(e) => onUpdateMap({ mapImageUrl: e.target.value })}
                    className="flex-1 min-w-[8rem] border border-border-light bg-surface px-2.5 py-1.5 font-mono text-[11px] text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
                  />
                  {onPickGalleryImage && (
                    <button
                      type="button"
                      onClick={() => onPickGalleryImage('mapImageUrl')}
                      className="inline-flex shrink-0 items-center gap-1 border border-gold/45 bg-gold/10 px-2 py-1.5 text-[11px] font-semibold text-gold-light hover:bg-gold hover:text-void"
                    >
                      <ImageIcon size={12} /> Galería
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingImg}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex shrink-0 items-center gap-1 border border-cyan/45 bg-cyan/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan hover:bg-cyan hover:text-void disabled:opacity-50"
                  >
                    <Upload size={12} /> {uploadingImg ? '...' : 'Subir'}
                  </button>
                </div>
              </div>
            </section>

            {/* Gestor de Territorios */}
            <TerritoryManagerPanel
              territories={territories}
              wikiNotes={wikiNotes}
              selectedId={selectedId}
              onSelectId={onSelectId}
              onCreateTerritory={onCreateTerritory}
              onUpdateTerritory={onUpdateTerritory}
              onSaveTerritory={onSaveTerritory}
              onDeleteTerritory={onDeleteTerritory}
              onPickTerritoryCover={
                onPickGalleryImage ? (tid) => onPickGalleryImage(`territory:${tid}`) : undefined
              }
              savingTerritoryId={savingTerritoryId}
            />
          </aside>
        )}
      </div>
    </div>
  )
}
