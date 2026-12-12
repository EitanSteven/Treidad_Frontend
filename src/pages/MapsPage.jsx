import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Feather,
  Flame,
  Globe,
  Layers,
  Map as MapIcon,
  MousePointer2,
  Pause,
  Play,
  Save,
  SlidersHorizontal,
  Tag,
  X,
  Zap,
} from 'lucide-react'
import GlobeCanvas3D from '../components/map/GlobeCanvas3D'
import FlatMap2D from '../components/map/FlatMap2D'
import CalibrationPanel from '../components/map/CalibrationPanel'
import TerritoryManagerPanel from '../components/map/TerritoryManagerPanel'
import AtmospherePanel from '../components/map/AtmospherePanel'
import BalancesPanel from '../components/map/BalancesPanel'
import TerritoryHoverCard from '../components/map/TerritoryHoverCard'
import MapSelectorLobby from '../components/map/MapSelectorLobby'
import Map2DEditorWorkspace from '../components/map/Map2DEditorWorkspace'
import TreidadMapViewer from '../components/map/TreidadMapViewer'
import ImageManagerModal from '../components/ImageManagerModal'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorState from '../components/ErrorState'
import { useAtlas } from '../lib/atlasContext'
import { useAuth } from '../lib/authContext'
import { getRouteForEntry } from '../lib/mapping'
import { createNewMapConfig, DEFAULT_MAP_CONFIG } from '../lib/mapSchema'
import {
  clearAtmosphere,
  createNextAtmosphereLayer,
  fillUniformAtmosphere,
  hydrateCanvasFromDataUrl,
  seedInitialAtmosphere,
} from '../math/atmosphere'
import {
  collectPaintedZoneCells,
  sampleRandomBreachFromZone,
  seedInitialBreachZone,
} from '../math/balances'

function createCanvas2D() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  return c
}

function getInteractionLabel(mode) {
  switch (mode) {
    case 'atmo-add':
      return 'Aerosol atmósfera (+)'
    case 'atmo-erase':
      return 'Borrador atmósfera (-)'
    case 'breach-add':
      return 'Pintar zona de Brechas'
    case 'breach-erase':
      return 'Borrar zona de Brechas'
    case 'place-balance':
      return 'Ubicar Balance Fijo'
    default:
      return null
  }
}

function Globe3DEditorWorkspace({
  config,
  onUpdateConfig,
  territories,
  wikiNotes,
  selectedId,
  onSelectId,
  onCreateTerritory,
  onUpdateTerritory,
  onUpdatePolygons,
  onSaveTerritory,
  onDeleteTerritory,
  savingTerritoryId,
  onSaveMap,
  savingMap,
  onPickGalleryImage,
  interactionMode,
  setInteractionMode,
  activeAtmosphereLayerId,
  setActiveAtmosphereLayerId,
  brush,
  setBrush,
  zoneBrush,
  setZoneBrush,
  atmosphereCanvasesRef,
  atmosphereVersion,
  onAtmosphereDirty,
  breachZoneCanvasRef,
  breachZoneVersion,
  onBreachZoneDirty,
  occasionalBreaches,
  onForceSpawnBreach,
  selectedFixedBalanceId,
  setSelectedFixedBalanceId,
  onPlaceFixedBalance,
  onBackToLobby,
}) {
  const [viewMode, setViewMode] = useState('3d') // '3d' | '2d'
  const [panelTab, setPanelTab] = useState('territories') // 'territories' | 'calibration'
  const [panelOpen, setPanelOpen] = useState(true)
  const [floatingModal, setFloatingModal] = useState(null) // null | 'atmosphere' | 'balances'
  const [showTerritories, setShowTerritories] = useState(true)
  const [showLabels, setShowLabels] = useState(true)
  const [autoRotate, setAutoRotate] = useState(false)
  const [hoverState, setHoverState] = useState({ territory: null, pos: null, uv: null })
  const [requested2DTool, setRequested2DTool] = useState(null)
  const [triggerEyedropperNotice, setTriggerEyedropperNotice] = useState(false)

  // Spacebar returns any active brush/placement/drawing tool to Navegar
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code !== 'Space') return
      const tag = e.target?.tagName
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        e.target?.isContentEditable
      ) {
        return
      }
      e.preventDefault()
      setInteractionMode('navigate')
      setRequested2DTool('explore')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setInteractionMode])

  const handleHoverTerritory = (territory, pos, uv) => {
    setHoverState({ territory, pos, uv })
  }

  const handleCreate = () => {
    onCreateTerritory()
    setViewMode('2d')
    setPanelTab('territories')
  }

  const atmoBrushShim = {
    mode:
      interactionMode === 'atmo-add'
        ? 'add'
        : interactionMode === 'atmo-erase'
          ? 'erase'
          : 'navigate',
    radius: brush.radius,
    strength: brush.strength,
  }

  const handleAtmoBrushChange = (next) => {
    setBrush({ radius: next.radius, strength: next.strength })
    if (next.mode === 'add') setInteractionMode('atmo-add')
    else if (next.mode === 'erase') setInteractionMode('atmo-erase')
    else setInteractionMode('navigate')
  }

  const handleAddAtmosphereLayer = () => {
    const existing = config.atmosphereLayers || []
    const newLayer = createNextAtmosphereLayer(existing)
    if (typeof document !== 'undefined') {
      atmosphereCanvasesRef.current[newLayer.id] = createCanvas2D()
    }
    onUpdateConfig((prev) => ({
      ...prev,
      atmosphereLayers: [...(prev.atmosphereLayers || []), newLayer],
    }))
    setActiveAtmosphereLayerId(newLayer.id)
    onAtmosphereDirty()
  }

  const handleDeleteAtmosphereLayer = (layerId) => {
    onUpdateConfig((prev) => {
      const next = (prev.atmosphereLayers || []).filter((l) => l.id !== layerId)
      if (activeAtmosphereLayerId === layerId) {
        setActiveAtmosphereLayerId(next[0]?.id || null)
      }
      return { ...prev, atmosphereLayers: next }
    })
    delete atmosphereCanvasesRef.current[layerId]
    onAtmosphereDirty()
  }

  const handleUpdateAtmosphereLayer = (layerId, patch) => {
    onUpdateConfig((prev) => ({
      ...prev,
      atmosphereLayers: (prev.atmosphereLayers || []).map((l) =>
        l.id === layerId ? { ...l, ...patch } : l
      ),
    }))
  }

  const handleAddFixedBalance = () => {
    const idx = (config.balances?.fixed?.length || 0) + 1
    const nextBalance = {
      id: `balance-fixed-${Date.now()}`,
      name: `Balance Fijo ${idx}`,
      lon: 12,
      lat: -8,
      size: 0.13,
      funnelHeight: 0.24,
      intensity: 1.0,
    }
    onUpdateConfig((prev) => ({
      ...prev,
      balances: {
        ...prev.balances,
        fixed: [...(prev.balances?.fixed || []), nextBalance],
      },
    }))
    setSelectedFixedBalanceId(nextBalance.id)
  }

  const handleUpdateFixedBalance = (id, patch) => {
    onUpdateConfig((prev) => ({
      ...prev,
      balances: {
        ...prev.balances,
        fixed: (prev.balances?.fixed || []).map((b) =>
          b.id === id ? { ...b, ...patch } : b
        ),
      },
    }))
  }

  const handleDeleteFixedBalance = (id) => {
    onUpdateConfig((prev) => {
      const next = (prev.balances?.fixed || []).filter((b) => b.id !== id)
      if (selectedFixedBalanceId === id) {
        setSelectedFixedBalanceId(next[0]?.id || null)
      }
      return {
        ...prev,
        balances: { ...prev.balances, fixed: next },
      }
    })
  }

  const handleUpdateOccasional = (patch) => {
    onUpdateConfig((prev) => ({
      ...prev,
      balances: {
        ...prev.balances,
        occasional: { ...(prev.balances?.occasional || {}), ...patch },
      },
    }))
  }

  const activeToolLabel = getInteractionLabel(interactionMode)

  return (
    <div className="relative flex h-full w-full flex-col bg-void text-text-primary">
      {/* Top Toolbar */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-deep/95 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToLobby}
            className="inline-flex items-center gap-1.5 border border-border-light bg-abyss px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:border-gold hover:text-gold transition-colors hex-clip-sm"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Mapas</span>
          </button>

          <div className="flex items-center gap-2">
            <Compass size={17} className="text-gold" aria-hidden="true" />
            <div>
              <h1
                className="text-sm sm:text-base font-bold uppercase tracking-[0.12em] text-text-primary"
                style={{ fontFamily: 'var(--font-cinzel)' }}
              >
                {config.title}
              </h1>
              <p className="hidden md:block text-[11px] font-mono text-text-muted">
                Globo 3D · Tag: [map3d]({config.slug}) · Pulsa Espacio para Navegar
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Modo de visualización del globo"
            className="flex items-center border border-border-light bg-abyss p-0.5 hex-clip-sm"
          >
            <button
              type="button"
              aria-pressed={viewMode === '3d'}
              onClick={() => {
                setViewMode('3d')
                setHoverState({ territory: null, pos: null, uv: null })
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === '3d' ? 'bg-gold text-void' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Globe size={14} aria-hidden="true" /> Globo 3D
            </button>
            <button
              type="button"
              aria-pressed={viewMode === '2d'}
              onClick={() => {
                setViewMode('2d')
                setHoverState({ territory: null, pos: null, uv: null })
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === '2d' ? 'bg-gold text-void' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <MapIcon size={14} aria-hidden="true" /> Plano 2D
            </button>
          </div>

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

          {viewMode === '3d' && (
            <button
              type="button"
              aria-pressed={autoRotate}
              onClick={() => setAutoRotate((v) => !v)}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-colors hex-clip-sm ${
                autoRotate
                  ? 'border-gold bg-gold text-void'
                  : 'border-border-light bg-surface text-text-secondary hover:text-gold'
              }`}
            >
              {autoRotate ? <Pause size={13} /> : <Play size={13} />}
              <span className="hidden lg:inline">Rotar</span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={panelOpen}
            onClick={() => setPanelOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-border-light bg-surface px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:border-gold hover:text-gold hex-clip-sm"
          >
            <SlidersHorizontal size={14} />
            <span className="hidden sm:inline">Panel</span>
          </button>

          <button
            type="button"
            disabled={savingMap}
            onClick={onSaveMap}
            className="inline-flex items-center gap-1.5 bg-gold px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-void hover:brightness-110 disabled:opacity-60 hex-clip-sm"
          >
            <Save size={14} />
            <span>{savingMap ? 'Guardando...' : 'Guardar en BD'}</span>
          </button>
        </div>
      </header>

      {/* Main Viewport + Clean 2-Tab Right Drawer */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <div className="relative flex-1 min-w-0 min-h-0">
          {viewMode === '3d' ? (
            <GlobeCanvas3D
              config={config}
              territories={territories}
              showBackground={true}
              showTerritories={showTerritories}
              showLabels={showLabels}
              hoveredId={hoverState.territory?.id || null}
              selectedId={selectedId}
              autoRotate={autoRotate}
              interactionMode={interactionMode}
              brush={brush}
              zoneBrush={zoneBrush}
              activeAtmosphereLayerId={activeAtmosphereLayerId}
              atmosphereCanvasesRef={atmosphereCanvasesRef}
              atmosphereVersion={atmosphereVersion}
              onAtmosphereDirty={onAtmosphereDirty}
              breachZoneCanvasRef={breachZoneCanvasRef}
              breachZoneVersion={breachZoneVersion}
              onBreachZoneDirty={onBreachZoneDirty}
              occasionalBreaches={occasionalBreaches}
              onPlaceFixedBalance={onPlaceFixedBalance}
              onHoverTerritory={handleHoverTerritory}
              onSelectTerritory={(t) => onSelectId(t.id)}
            />
          ) : (
            <FlatMap2D
              config={config}
              exclusive2D={false}
              editorMode={true}
              showBackground={true}
              onUpdateCrop={(crop) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  transform: { ...prev.transform, crop },
                }))
              }
              onPickFillColor={(hex) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  globeStyle: { ...prev.globeStyle, fillColor: hex },
                }))
              }
              territories={territories}
              showTerritories={showTerritories}
              showLabels={showLabels}
              selectedId={selectedId}
              hoveredId={hoverState.territory?.id || null}
              interactionMode={interactionMode}
              onSetInteractionMode={setInteractionMode}
              brush={brush}
              zoneBrush={zoneBrush}
              activeAtmosphereLayerId={activeAtmosphereLayerId}
              atmosphereCanvasesRef={atmosphereCanvasesRef}
              atmosphereVersion={atmosphereVersion}
              onAtmosphereDirty={onAtmosphereDirty}
              breachZoneCanvasRef={breachZoneCanvasRef}
              breachZoneVersion={breachZoneVersion}
              onBreachZoneDirty={onBreachZoneDirty}
              onPlaceFixedBalance={onPlaceFixedBalance}
              requestedTool={requested2DTool}
              onRequestedToolHandled={() => setRequested2DTool(null)}
              onHoverTerritory={handleHoverTerritory}
              onSelectTerritory={(t) => onSelectId(t.id)}
              onUpdateTerritoryPolygons={onUpdatePolygons}
            />
          )}

          {activeToolLabel && (
            <div className="pointer-events-auto absolute top-3 right-3 z-20 flex items-center gap-2 border border-gold/45 bg-abyss/92 px-3 py-1.5 text-[11px] text-gold-light shadow-lg backdrop-blur-md">
              <span>{activeToolLabel}</span>
              <button
                type="button"
                onClick={() => {
                  setInteractionMode('navigate')
                  setRequested2DTool('explore')
                }}
                className="inline-flex items-center gap-1 border border-border-light bg-surface px-2 py-0.5 text-[10px] font-semibold text-cyan hover:border-cyan"
              >
                <MousePointer2 size={11} /> Espacio = Navegar
              </button>
            </div>
          )}

          {triggerEyedropperNotice && viewMode === '2d' && (
            <div
              role="status"
              className="pointer-events-none absolute bottom-16 left-1/2 z-20 -translate-x-1/2 border border-cyan/50 bg-abyss/92 px-3 py-1.5 text-xs text-cyan shadow-lg"
            >
              Cuentagotas activo: haz click sobre el color del mapa para rellenar los espacios vacíos.
            </div>
          )}

          <TerritoryHoverCard territory={hoverState.territory} position={hoverState.pos} />

          {/* Bottom-Left Floating Phenomenon Triggers */}
          <div className="pointer-events-auto absolute bottom-3 left-3 z-30 flex items-center gap-2">
            <button
              type="button"
              aria-expanded={floatingModal === 'balances'}
              onClick={() =>
                setFloatingModal((prev) => (prev === 'balances' ? null : 'balances'))
              }
              className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] shadow-lg backdrop-blur-md transition-colors hex-clip-sm ${
                floatingModal === 'balances'
                  ? 'border-void-purple bg-void-purple text-void'
                  : 'border-void-purple/55 bg-abyss/90 text-void-purple hover:bg-void-purple/20'
              }`}
            >
              <Zap size={14} aria-hidden="true" />
              <span>Balances</span>
            </button>

            <button
              type="button"
              aria-expanded={floatingModal === 'atmosphere'}
              onClick={() =>
                setFloatingModal((prev) => (prev === 'atmosphere' ? null : 'atmosphere'))
              }
              className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] shadow-lg backdrop-blur-md transition-colors hex-clip-sm ${
                floatingModal === 'atmosphere'
                  ? 'border-ember bg-ember text-void'
                  : 'border-ember/55 bg-abyss/90 text-ember hover:bg-ember/20'
              }`}
            >
              <Flame size={14} aria-hidden="true" />
              <span>Atmósfera</span>
            </button>
          </div>

          {floatingModal && (
            <div
              role="dialog"
              aria-label={
                floatingModal === 'balances'
                  ? 'Editor de Balances'
                  : 'Editor de Atmósfera'
              }
              className="pointer-events-auto absolute bottom-14 left-3 z-30 flex max-h-[min(34rem,calc(100%-7.5rem))] w-[min(22.5rem,calc(100vw-1.5rem))] flex-col border border-gold/40 bg-deep/95 shadow-2xl backdrop-blur-md hex-clip-sm"
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-abyss/90 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  {floatingModal === 'balances' ? (
                    <Zap size={15} className="text-void-purple" aria-hidden="true" />
                  ) : (
                    <Flame size={15} className="text-ember" aria-hidden="true" />
                  )}
                  <div>
                    <h2
                      className="text-xs font-bold uppercase tracking-[0.14em] text-gold-light"
                      style={{ fontFamily: 'var(--font-cinzel)' }}
                    >
                      {floatingModal === 'balances'
                        ? 'Balances · Brechas'
                        : 'Atmósfera · Calor'}
                    </h2>
                    <p className="text-[10px] text-text-muted">
                      Puedes pintar o ubicar directo sobre el mapa mientras está abierta
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar panel flotante"
                  onClick={() => setFloatingModal(null)}
                  className="p-1 text-text-muted hover:text-ember"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5">
                {floatingModal === 'balances' ? (
                  <BalancesPanel
                    balancesConfig={config.balances}
                    selectedFixedId={selectedFixedBalanceId}
                    onSelectFixedId={setSelectedFixedBalanceId}
                    onAddFixed={handleAddFixedBalance}
                    onUpdateFixed={handleUpdateFixedBalance}
                    onDeleteFixed={handleDeleteFixedBalance}
                    onUpdateOccasional={handleUpdateOccasional}
                    interactionMode={interactionMode}
                    onSetInteractionMode={setInteractionMode}
                    zoneBrush={zoneBrush}
                    onZoneBrushChange={setZoneBrush}
                    onSeedZone={() => {
                      if (breachZoneCanvasRef.current) {
                        seedInitialBreachZone(breachZoneCanvasRef.current)
                        onBreachZoneDirty()
                      }
                    }}
                    onClearZone={() => {
                      if (breachZoneCanvasRef.current) {
                        clearAtmosphere(breachZoneCanvasRef.current)
                        onBreachZoneDirty()
                      }
                    }}
                    onForceSpawnBreach={onForceSpawnBreach}
                    activeOccasionalCount={occasionalBreaches.length}
                  />
                ) : (
                  <AtmospherePanel
                    layers={config.atmosphereLayers || []}
                    activeLayerId={activeAtmosphereLayerId}
                    onSelectLayer={setActiveAtmosphereLayerId}
                    onAddLayer={handleAddAtmosphereLayer}
                    onDeleteLayer={handleDeleteAtmosphereLayer}
                    onUpdateLayer={handleUpdateAtmosphereLayer}
                    brush={atmoBrushShim}
                    onBrushChange={handleAtmoBrushChange}
                    onSeedExample={() => {
                      const canvas = atmosphereCanvasesRef.current?.[activeAtmosphereLayerId]
                      if (canvas) {
                        seedInitialAtmosphere(canvas)
                        onAtmosphereDirty()
                      }
                    }}
                    onFillUniform={() => {
                      const canvas = atmosphereCanvasesRef.current?.[activeAtmosphereLayerId]
                      if (canvas) {
                        fillUniformAtmosphere(canvas, 0.42)
                        onAtmosphereDirty()
                      }
                    }}
                    onClearDensity={() => {
                      const canvas = atmosphereCanvasesRef.current?.[activeAtmosphereLayerId]
                      if (canvas) {
                        clearAtmosphere(canvas)
                        onAtmosphereDirty()
                      }
                    }}
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Uncluttered 2-Tab Right Drawer */}
        {panelOpen && (
          <aside className="w-[21rem] shrink-0 overflow-y-auto border-l border-border bg-deep/95 p-3.5 backdrop-blur-md">
            <div className="mb-3 grid grid-cols-2 border border-border-light bg-abyss p-0.5">
              <button
                type="button"
                onClick={() => {
                  setPanelTab('territories')
                  setInteractionMode('navigate')
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-colors ${
                  panelTab === 'territories'
                    ? 'bg-gold text-void'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Layers size={13} /> Territorios
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanelTab('calibration')
                  setInteractionMode('navigate')
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-colors ${
                  panelTab === 'calibration'
                    ? 'bg-gold text-void'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <SlidersHorizontal size={13} /> Globo & Cosmos
              </button>
            </div>

            {panelTab === 'territories' ? (
              <TerritoryManagerPanel
                territories={territories}
                wikiNotes={wikiNotes}
                selectedId={selectedId}
                onSelectId={onSelectId}
                onCreateTerritory={handleCreate}
                onUpdateTerritory={onUpdateTerritory}
                onSaveTerritory={onSaveTerritory}
                onDeleteTerritory={onDeleteTerritory}
                onPickTerritoryCover={
                  onPickGalleryImage ? (tid) => onPickGalleryImage(`territory:${tid}`) : undefined
                }
                savingTerritoryId={savingTerritoryId}
              />
            ) : (
              <CalibrationPanel
                config={config}
                onChange={(nextConfig) => onUpdateConfig(nextConfig)}
                onPickGalleryImage={onPickGalleryImage}
                onSwitchTo2DEyedropper={() => {
                  setViewMode('2d')
                  setRequested2DTool('eyedropper')
                  setTriggerEyedropperNotice(true)
                  setTimeout(() => setTriggerEyedropperNotice(false), 3800)
                }}
              />
            )}
          </aside>
        )}
      </div>
    </div>
  )
}

export default function MapsPage() {
  const { slug: routeSlug } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, token, logout } = useAuth()
  const {
    maps,
    territories,
    wikiNotes,
    loading,
    loaded,
    error,
    ensureLoaded,
    reload,
    upsertMapInState,
    addLocalMap,
    saveMapToApi,
    deleteMapFromApi,
    addLocalTerritory,
    updateLocalTerritory,
    saveTerritoryToApi,
    deleteTerritoryFromApi,
  } = useAtlas()

  useEffect(() => {
    if (isAuthenticated) {
      ensureLoaded()
    }
  }, [ensureLoaded, isAuthenticated])

  const [writerScreen, setWriterScreen] = useState(() => (routeSlug ? 'editor' : 'lobby')) // 'lobby' | 'editor' | 'reader'
  const [activeMapSlug, setActiveMapSlug] = useState(() => routeSlug || DEFAULT_MAP_CONFIG.slug)
  const [selectedId, setSelectedId] = useState(null)
  const [showTerritoriesReader, setShowTerritoriesReader] = useState(true)
  const [showLabelsReader, setShowLabelsReader] = useState(true)
  const [autoRotateReader, setAutoRotateReader] = useState(false)

  const [interactionMode, setInteractionMode] = useState('navigate')
  const [activeAtmosphereLayerId, setActiveAtmosphereLayerId] = useState(null)
  const [brush, setBrush] = useState({ radius: 0.08, strength: 0.22 })
  const [zoneBrush, setZoneBrush] = useState({ radius: 0.09 })
  const [atmosphereVersion, setAtmosphereVersion] = useState(0)
  const [breachZoneVersion, setBreachZoneVersion] = useState(0)
  const [selectedFixedBalanceId, setSelectedFixedBalanceId] = useState(null)
  const [occasionalBreaches, setOccasionalBreaches] = useState([])

  const [savingMap, setSavingMap] = useState(false)
  const [savingTerritoryId, setSavingTerritoryId] = useState(null)
  const [statusBanner, setStatusBanner] = useState(null) // { type: 'ok' | 'err', text }
  const [galleryTarget, setGalleryTarget] = useState(null) // null | 'lobby-new' | 'mapImageUrl' | 'cosmosBackgroundUrl' | 'territory:<id>'
  const [lobbyImageFromGallery, setLobbyImageFromGallery] = useState('')

  const toastTimerRef = useRef(null)
  const atmosphereCanvasesByMapRef = useRef({})
  const hydratedLayersRef = useRef(new Set())
  const breachZoneCanvasByMapRef = useRef({})
  const hydratedZonesRef = useRef(new Set())

  const showToast = (type, text) => {
    setStatusBanner({ type, text })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(
      () => setStatusBanner(null),
      type === 'err' ? 8500 : 3600
    )
  }

  useEffect(() => {
    if (routeSlug) {
      setActiveMapSlug(routeSlug)
      if (isAuthenticated) setWriterScreen('editor')
    }
  }, [isAuthenticated, routeSlug])

  const activeMap = useMemo(
    () => maps.find((m) => m.slug === activeMapSlug) || maps[0],
    [maps, activeMapSlug]
  )

  const activeAtmoRefShim = useRef({})
  const activeBreachZoneRefShim = useRef(null)

  const bumpAtmosphere = () => setAtmosphereVersion((v) => v + 1)
  const bumpBreachZone = () => setBreachZoneVersion((v) => v + 1)

  if (typeof document !== 'undefined' && activeMap && activeMap.mapType !== 'flat-2d') {
    const slug = activeMap.slug
    if (!atmosphereCanvasesByMapRef.current[slug]) {
      atmosphereCanvasesByMapRef.current[slug] = {}
    }
    const store = atmosphereCanvasesByMapRef.current[slug]
    for (const layer of activeMap.atmosphereLayers || []) {
      const hydrationKey = `${slug}::${layer.id}`
      if (!store[layer.id]) {
        const c = createCanvas2D()
        store[layer.id] = c
        if (layer.densityDataUrl && !hydratedLayersRef.current.has(hydrationKey)) {
          hydratedLayersRef.current.add(hydrationKey)
          hydrateCanvasFromDataUrl(c, layer.densityDataUrl, bumpAtmosphere)
        } else if (
          !activeMap.isPersisted &&
          layer.id === DEFAULT_MAP_CONFIG.atmosphereLayers[0].id &&
          slug === DEFAULT_MAP_CONFIG.slug
        ) {
          seedInitialAtmosphere(c)
        }
      }
    }
    activeAtmoRefShim.current = store

    if (!breachZoneCanvasByMapRef.current[slug]) {
      const zc = createCanvas2D()
      breachZoneCanvasByMapRef.current[slug] = zc
      const zoneUrl = activeMap.balances?.occasional?.breachZoneDataUrl
      if (zoneUrl && !hydratedZonesRef.current.has(slug)) {
        hydratedZonesRef.current.add(slug)
        hydrateCanvasFromDataUrl(zc, zoneUrl, bumpBreachZone)
      } else if (!activeMap.isPersisted && slug === DEFAULT_MAP_CONFIG.slug) {
        seedInitialBreachZone(zc)
      }
    }
    activeBreachZoneRefShim.current = breachZoneCanvasByMapRef.current[slug]
  }

  const zoneCellsRef = useRef([])
  useEffect(() => {
    zoneCellsRef.current = collectPaintedZoneCells(activeBreachZoneRefShim.current)
  }, [breachZoneVersion, activeMapSlug])

  const activeMapTerritories = useMemo(
    () =>
      territories.filter(
        (t) => (t.mapSlug || DEFAULT_MAP_CONFIG.slug) === (activeMap?.slug || DEFAULT_MAP_CONFIG.slug)
      ),
    [territories, activeMap?.slug]
  )

  useEffect(() => {
    if (!activeMapTerritories.some((t) => String(t.id) === String(selectedId))) {
      setSelectedId(activeMapTerritories[0]?.id || null)
    }
  }, [activeMapTerritories, selectedId])

  useEffect(() => {
    if (!activeMap || activeMap.mapType === 'flat-2d') return
    const layers = activeMap.atmosphereLayers || []
    if (!layers.some((l) => l.id === activeAtmosphereLayerId)) {
      setActiveAtmosphereLayerId(layers[0]?.id || null)
    }
    const fixed = activeMap.balances?.fixed || []
    if (!fixed.some((b) => b.id === selectedFixedBalanceId)) {
      setSelectedFixedBalanceId(fixed[0]?.id || null)
    }
  }, [activeMap, activeAtmosphereLayerId, selectedFixedBalanceId])

  const isEditorActive = isAuthenticated && writerScreen === 'editor'

  const spawnOccasionalBreach = () => {
    const occ = activeMap?.balances?.occasional || {}
    const spawned = sampleRandomBreachFromZone(zoneCellsRef.current, {
      minSize: occ.minSize ?? 0.07,
      maxSize: occ.maxSize ?? 0.16,
      funnelHeight: occ.funnelHeight ?? 0.22,
      durationSec: occ.durationSec ?? 6.5,
    })
    if (!spawned) return
    setOccasionalBreaches((prev) => {
      const maxC = occ.maxConcurrent ?? 4
      const trimmed = prev.length >= maxC ? prev.slice(prev.length - maxC + 1) : prev
      return [...trimmed, spawned]
    })
  }

  useEffect(() => {
    if (!isEditorActive || activeMap?.mapType === 'flat-2d') {
      setOccasionalBreaches([])
      return undefined
    }
    const occ = activeMap?.balances?.occasional
    if (!occ?.enabled) {
      setOccasionalBreaches([])
      return undefined
    }
    const intervalMs = Math.max(400, (occ.spawnIntervalSec ?? 3.5) * 1000)
    const id = window.setInterval(() => {
      const cells = zoneCellsRef.current
      if (!cells.length) return
      setOccasionalBreaches((prev) => {
        if (prev.length >= (occ.maxConcurrent ?? 4)) return prev
        const next = sampleRandomBreachFromZone(cells, {
          minSize: occ.minSize ?? 0.07,
          maxSize: occ.maxSize ?? 0.16,
          funnelHeight: occ.funnelHeight ?? 0.22,
          durationSec: occ.durationSec ?? 6.5,
        })
        return next ? [...prev, next] : prev
      })
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [
    isEditorActive,
    activeMap?.mapType,
    activeMap?.slug,
    activeMap?.balances?.occasional?.durationSec,
    activeMap?.balances?.occasional?.enabled,
    activeMap?.balances?.occasional?.funnelHeight,
    activeMap?.balances?.occasional?.maxConcurrent,
    activeMap?.balances?.occasional?.maxSize,
    activeMap?.balances?.occasional?.minSize,
    activeMap?.balances?.occasional?.spawnIntervalSec,
  ])

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now()
      setOccasionalBreaches((prev) => {
        if (prev.length === 0) return prev
        return prev
          .map((b) => {
            const elapsed = (now - b.createdAt) / 1000
            const progress = elapsed / b.durationSec
            if (progress >= 1) return null
            return { ...b, life: Math.sin(progress * Math.PI) }
          })
          .filter(Boolean)
      })
    }, 80)
    return () => window.clearInterval(id)
  }, [])

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (!loaded && loading) {
    return (
      <div className="py-12">
        <LoadingSpinner text="Cargando Atlas de Treidad..." />
      </div>
    )
  }

  if (error && !loaded) {
    return <ErrorState error={error} onRetry={reload} />
  }

  const handleApiAuthError = (err) => {
    if (err?.status === 401) {
      logout()
      navigate('/login', { replace: true, state: { from: location.pathname } })
      return true
    }
    return false
  }

  const handleSaveCurrentMap = async () => {
    if (!token || !activeMap || savingMap) return
    setSavingMap(true)
    try {
      const savedMap = await saveMapToApi(
        activeMap,
        {
          atmosphereCanvases: activeAtmoRefShim.current,
          breachZoneCanvas: activeBreachZoneRefShim.current,
        },
        token
      )
      setActiveMapSlug(savedMap.slug)

      // Persist all unsaved or edited territories for this map cleanly
      for (const terr of activeMapTerritories) {
        await saveTerritoryToApi({ ...terr, mapSlug: savedMap.slug }, token)
      }
      showToast('ok', `"${savedMap.title}" y sus territorios guardados en la base de datos.`)
    } catch (err) {
      if (!handleApiAuthError(err)) {
        showToast('err', err?.message || 'No se pudo guardar el mapa en la API.')
      }
    } finally {
      setSavingMap(false)
    }
  }

  const handleSaveSingleTerritory = async (territory) => {
    if (!token || !territory) return
    setSavingTerritoryId(territory.id)
    try {
      const saved = await saveTerritoryToApi(
        { ...territory, mapSlug: activeMap?.slug || territory.mapSlug },
        token
      )
      setSelectedId(saved.id)
      showToast('ok', `Territorio "${saved.title}" guardado.`)
    } catch (err) {
      if (!handleApiAuthError(err)) {
        showToast('err', err?.message || 'No se pudo guardar el territorio.')
      }
    } finally {
      setSavingTerritoryId(null)
    }
  }

  const handleDeleteTerritory = async (territory) => {
    try {
      await deleteTerritoryFromApi(territory, token)
      if (String(selectedId) === String(territory.id)) {
        setSelectedId(null)
      }
      showToast('ok', `Territorio "${territory.title}" eliminado.`)
    } catch (err) {
      if (!handleApiAuthError(err)) {
        showToast('err', err?.message || 'No se pudo eliminar el territorio.')
      }
    }
  }

  const handleCreateTerritory = () => {
    const idx = activeMapTerritories.length + 1
    const newTerr = {
      id: `local-terr-${Date.now()}`,
      noteId: null,
      isPersisted: false,
      title: `Territorio ${idx}`,
      slug: `mapa-territorio-${idx}-${Date.now().toString(36).slice(-3)}`,
      categoria: 'map',
      resumen: '',
      cover_image: '',
      mapSlug: activeMap.slug,
      linkedNote: null,
      style: {
        fillColor: '#9B6BFF',
        noFill: false,
        borderColor: '#4FE3D4',
        borderWidth: 2,
        fillOpacity: 0.25,
        hoverOpacity: 0.52,
      },
      labelAnchor: null,
      polygons: [],
    }
    addLocalTerritory(newTerr)
    setSelectedId(newTerr.id)
  }

  const handleDeleteMap = async (mapConfig) => {
    if (!window.confirm(`¿Eliminar "${mapConfig.title}" y sus territorios asociados?`)) return
    try {
      await deleteMapFromApi(mapConfig, token)
      if (activeMapSlug === mapConfig.slug) {
        const remaining = maps.find((m) => m.slug !== mapConfig.slug)
        if (remaining) setActiveMapSlug(remaining.slug)
      }
      showToast('ok', `Mapa "${mapConfig.title}" eliminado.`)
    } catch (err) {
      if (!handleApiAuthError(err)) {
        showToast('err', err?.message || 'No se pudo eliminar el mapa.')
      }
    }
  }

  const handlePlaceFixedBalance = ({ lon, lat }) => {
    if (!selectedFixedBalanceId) return
    upsertMapInState(
      (prev) => ({
        ...prev,
        balances: {
          ...prev.balances,
          fixed: (prev.balances?.fixed || []).map((b) =>
            b.id === selectedFixedBalanceId ? { ...b, lon, lat } : b
          ),
        },
      }),
      activeMap.slug
    )
    setInteractionMode('navigate')
  }

  const showReaderMode = !isAuthenticated || writerScreen === 'reader'

  return (
    <div className="relative h-full w-full overflow-hidden bg-void text-text-primary">
      {statusBanner && (
        <div
          role={statusBanner.type === 'err' ? 'alert' : 'status'}
          className={`fixed bottom-4 right-4 z-50 flex max-w-md items-center gap-2.5 border px-4 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur-md hex-clip-sm ${
            statusBanner.type === 'ok'
              ? 'border-whar/60 bg-deep/95 text-whar'
              : 'border-ember/70 bg-deep/95 text-ember'
          }`}
        >
          {statusBanner.type === 'ok' && <CheckCircle2 size={14} className="shrink-0" />}
          <span className="flex-1">{statusBanner.text}</span>
          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={() => setStatusBanner(null)}
            className="shrink-0 p-0.5 text-text-muted hover:text-text-primary"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {showReaderMode ? (
        <div className="flex h-full w-full flex-col">
          <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-deep/90 px-4 py-2.5 backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-gold mr-2">
                <Compass size={15} /> Atlas
              </span>
              {maps.map((m) => {
                const active = m.slug === activeMap?.slug
                const isGlobe = (m.mapType || 'globe-3d') === 'globe-3d'
                return (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => {
                      setActiveMapSlug(m.slug)
                      navigate(`/maps/${m.slug}`, { replace: true })
                    }}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold transition-colors hex-clip-sm ${
                      active
                        ? 'border-gold bg-gold text-void'
                        : 'border-border-light bg-surface text-text-secondary hover:border-gold hover:text-text-primary'
                    }`}
                  >
                    {isGlobe ? <Globe size={13} /> : <MapIcon size={13} />}
                    <span>{m.title}</span>
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={showTerritoriesReader}
                onClick={() => setShowTerritoriesReader((v) => !v)}
                className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-colors hex-clip-sm ${
                  showTerritoriesReader
                    ? 'border-cyan/50 bg-cyan/12 text-cyan'
                    : 'border-border-light bg-surface text-text-muted'
                }`}
              >
                {showTerritoriesReader ? <Eye size={14} /> : <EyeOff size={14} />}
                <span className="hidden sm:inline">Territorios</span>
              </button>

              <button
                type="button"
                aria-pressed={showLabelsReader}
                onClick={() => setShowLabelsReader((v) => !v)}
                className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-colors hex-clip-sm ${
                  showLabelsReader
                    ? 'border-gold/50 bg-gold/12 text-gold-light'
                    : 'border-border-light bg-surface text-text-muted'
                }`}
              >
                <Tag size={14} />
                <span className="hidden sm:inline">Etiquetas</span>
              </button>

              {activeMap?.mapType !== 'flat-2d' && (
                <button
                  type="button"
                  aria-pressed={autoRotateReader}
                  onClick={() => setAutoRotateReader((v) => !v)}
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-colors hex-clip-sm ${
                    autoRotateReader
                      ? 'border-gold bg-gold text-void'
                      : 'border-border-light bg-surface text-text-secondary hover:text-gold'
                  }`}
                >
                  {autoRotateReader ? <Pause size={13} /> : <Play size={13} />}
                  <span className="hidden md:inline">Rotar</span>
                </button>
              )}

              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => setWriterScreen('lobby')}
                  className="inline-flex items-center gap-1.5 border border-gold/50 bg-gold/15 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-gold-light hover:bg-gold hover:text-void hex-clip-sm"
                >
                  <Feather size={13} /> Estudio Escritor
                </button>
              )}
            </div>
          </header>

          <div className="flex-1 min-h-0">
            <TreidadMapViewer
              mapConfig={activeMap}
              territories={activeMapTerritories}
              showBackground={true}
              showTerritories={showTerritoriesReader}
              showLabels={showLabelsReader}
              autoRotate={autoRotateReader}
              onSelectTerritory={(t) => {
                const target = t.linkedNote
                const route = target?.route || (target ? getRouteForEntry(target) : null)
                if (route) navigate(route)
              }}
              className="h-full w-full"
            />
          </div>
        </div>
      ) : writerScreen === 'lobby' ? (
        <MapSelectorLobby
          maps={maps}
          territories={territories}
          onSelectMap={(slug) => {
            setActiveMapSlug(slug)
            setInteractionMode('navigate')
            setWriterScreen('editor')
            navigate(`/maps/${slug}`, { replace: true })
          }}
          onCreateMap={({ title, mapType, mapImageUrl }) => {
            const created = createNewMapConfig({
              title,
              mapType,
              mapImageUrl,
              existingMaps: maps,
            })
            addLocalMap(created)
            setActiveMapSlug(created.slug)
            setInteractionMode('navigate')
            setWriterScreen('editor')
          }}
          onDeleteMap={handleDeleteMap}
          onRefresh={reload}
          onSwitchToReader={() => setWriterScreen('reader')}
          onOpenGalleryPicker={() => setGalleryTarget('lobby-new')}
          externalNewImageUrl={lobbyImageFromGallery}
          onClearExternalNewImageUrl={() => setLobbyImageFromGallery('')}
        />
      ) : activeMap?.mapType === 'flat-2d' ? (
        <Map2DEditorWorkspace
          mapConfig={activeMap}
          onUpdateMap={(patch) => upsertMapInState(patch, activeMap.slug)}
          territories={activeMapTerritories}
          wikiNotes={wikiNotes}
          selectedId={selectedId}
          onSelectId={setSelectedId}
          onCreateTerritory={handleCreateTerritory}
          onUpdateTerritory={updateLocalTerritory}
          onUpdatePolygons={(id, polygons) => updateLocalTerritory(id, { polygons })}
          onSaveTerritory={handleSaveSingleTerritory}
          onDeleteTerritory={handleDeleteTerritory}
          onSaveMap={handleSaveCurrentMap}
          savingMap={savingMap}
          savingTerritoryId={savingTerritoryId}
          onPickGalleryImage={(target) => setGalleryTarget(target)}
          onBackToLobby={() => {
            setWriterScreen('lobby')
            navigate('/maps', { replace: true })
          }}
        />
      ) : (
        <Globe3DEditorWorkspace
          config={activeMap}
          onUpdateConfig={(updater) => upsertMapInState(updater, activeMap.slug)}
          territories={activeMapTerritories}
          wikiNotes={wikiNotes}
          selectedId={selectedId}
          onSelectId={setSelectedId}
          onCreateTerritory={handleCreateTerritory}
          onUpdateTerritory={updateLocalTerritory}
          onUpdatePolygons={(id, polygons) => updateLocalTerritory(id, { polygons })}
          onSaveTerritory={handleSaveSingleTerritory}
          onDeleteTerritory={handleDeleteTerritory}
          savingTerritoryId={savingTerritoryId}
          onSaveMap={handleSaveCurrentMap}
          savingMap={savingMap}
          onPickGalleryImage={(target) => setGalleryTarget(target)}
          interactionMode={interactionMode}
          setInteractionMode={setInteractionMode}
          activeAtmosphereLayerId={activeAtmosphereLayerId}
          setActiveAtmosphereLayerId={setActiveAtmosphereLayerId}
          brush={brush}
          setBrush={setBrush}
          zoneBrush={zoneBrush}
          setZoneBrush={setZoneBrush}
          atmosphereCanvasesRef={activeAtmoRefShim}
          atmosphereVersion={atmosphereVersion}
          onAtmosphereDirty={bumpAtmosphere}
          breachZoneCanvasRef={activeBreachZoneRefShim}
          breachZoneVersion={breachZoneVersion}
          onBreachZoneDirty={bumpBreachZone}
          occasionalBreaches={occasionalBreaches}
          onForceSpawnBreach={spawnOccasionalBreach}
          selectedFixedBalanceId={selectedFixedBalanceId}
          setSelectedFixedBalanceId={setSelectedFixedBalanceId}
          onPlaceFixedBalance={handlePlaceFixedBalance}
          onBackToLobby={() => {
            setInteractionMode('navigate')
            setWriterScreen('lobby')
            navigate('/maps', { replace: true })
          }}
        />
      )}

      {/* Galería de Supabase Storage reutilizable para texturas, fondos o portadas */}
      {isAuthenticated && (
        <ImageManagerModal
          open={Boolean(galleryTarget)}
          mode="cover"
          defaultFolder="maps"
          onClose={() => setGalleryTarget(null)}
          onSelect={(img) => {
            if (!img?.url) return
            if (galleryTarget === 'lobby-new') {
              setLobbyImageFromGallery(img.url)
            } else if (galleryTarget === 'mapImageUrl' && activeMap) {
              upsertMapInState({ mapImageUrl: img.url }, activeMap.slug)
            } else if (galleryTarget === 'cosmosBackgroundUrl' && activeMap) {
              upsertMapInState({ cosmosBackgroundUrl: img.url }, activeMap.slug)
            } else if (galleryTarget?.startsWith('territory:')) {
              const tid = galleryTarget.slice('territory:'.length)
              updateLocalTerritory(tid, { cover_image: img.url })
            }
            setGalleryTarget(null)
          }}
        />
      )}
    </div>
  )
}
