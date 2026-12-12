import { Eraser, Flame, MousePointer2, Plus, Sparkles, SprayCan, Trash2 } from 'lucide-react'

const HEAT_PRESETS = [
  { id: 'thermal', label: 'Calor Treidad', cool: '#4FE3D4', hot: '#FF7A45' },
  { id: 'solar', label: 'Brasa Solar', cool: '#D4A843', hot: '#FF4E2A' },
  { id: 'arcane', label: 'Plasma Arcano', cool: '#4FE3D4', hot: '#9B6BFF' },
]

function SliderRow({ id, label, value, min, max, step, unit = '', onChange }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-text-secondary">
          {label}
        </label>
        <span className="font-mono text-[11px] text-gold-light">
          {Number(value).toFixed(step < 0.01 ? 3 : step < 1 ? 2 : 0)}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#FF7A45]"
      />
    </div>
  )
}

export default function AtmospherePanel({
  layers = [],
  activeLayerId,
  onSelectLayer,
  onAddLayer,
  onDeleteLayer,
  onUpdateLayer,
  brush,
  onBrushChange,
  onFillUniform,
  onClearDensity,
  onSeedExample,
}) {
  const activeLayer = layers.find((l) => l.id === activeLayerId) || null
  const orderedLayers = [...layers].sort((a, b) => (b.height || 0) - (a.height || 0))

  const updateAtmo = (patch) => {
    if (!activeLayer) return
    onUpdateLayer(activeLayer.id, patch)
  }

  return (
    <div className="space-y-4 text-xs">
      {/* Selector de capas de atmósfera (siempre una más alta que la anterior al añadir) */}
      <section className="space-y-2.5 border border-border bg-abyss/60 p-3 hex-clip-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Flame size={14} className="text-ember" aria-hidden="true" />
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
              Capas de Atmósfera ({layers.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onAddLayer}
            className="inline-flex items-center gap-1 bg-gold px-2 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-void hover:brightness-110 hex-clip-sm"
          >
            <Plus size={12} /> Añadir
          </button>
        </div>

        {orderedLayers.length > 0 ? (
          <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
            {orderedLayers.map((layer) => {
              const selected = layer.id === activeLayer?.id
              return (
                <li
                  key={layer.id}
                  className={`flex items-center justify-between gap-2 border px-2 py-1.5 transition-colors ${
                    selected
                      ? 'border-ember bg-ember/12 text-text-primary'
                      : 'border-border bg-surface/70 text-text-secondary hover:border-border-light'
                  }`}
                >
                  <input
                    type="checkbox"
                    aria-label={`Activar ${layer.name}`}
                    checked={Boolean(layer.enabled)}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, { enabled: e.target.checked })
                    }
                    className="shrink-0 accent-[#FF7A45]"
                  />
                  <button
                    type="button"
                    onClick={() => onSelectLayer(layer.id)}
                    className="flex flex-1 items-center justify-between gap-2 text-left min-w-0"
                  >
                    <span className="flex items-center gap-1.5 truncate font-semibold">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 border border-white/40"
                        style={{
                          background: `linear-gradient(135deg, ${layer.colorCool}, ${layer.colorHot})`,
                        }}
                      />
                      <span className="truncate">{layer.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-gold-light">
                      {Number(layer.height || 0).toFixed(3)} R
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Eliminar ${layer.name}`}
                    title="Eliminar capa"
                    onClick={() => onDeleteLayer(layer.id)}
                    className="shrink-0 p-1 text-text-muted hover:text-ember"
                  >
                    <Trash2 size={12} />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="border border-dashed border-border p-2.5 text-center text-[11px] text-text-muted">
            Sin capas creadas. Pulsa &quot;Añadir&quot; para crear la primera.
          </p>
        )}
      </section>

      {activeLayer && (
        <>
          {/* Herramienta Aerosol sobre capa seleccionada */}
          <section className="space-y-3 border border-border bg-abyss/60 p-3 hex-clip-sm">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-ember">
              Aerosol · {activeLayer.name}
            </h3>

            <div
              role="group"
              aria-label="Modo de herramienta de aerosol"
              className="grid grid-cols-3 gap-1 border border-border-light bg-surface p-0.5"
            >
              {[
                { id: 'navigate', label: 'Navegar', Icon: MousePointer2 },
                { id: 'add', label: 'Aerosol +', Icon: SprayCan },
                { id: 'erase', label: 'Enfriar -', Icon: Eraser },
              ].map(({ id, label, Icon }) => {
                const active = brush.mode === id
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onBrushChange({ ...brush, mode: id })}
                    className={`inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-semibold transition-colors ${
                      active
                        ? id === 'add'
                          ? 'bg-ember text-void'
                          : id === 'erase'
                            ? 'bg-cyan text-void'
                            : 'bg-gold text-void'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <Icon size={12} aria-hidden="true" />
                    {label}
                  </button>
                )
              })}
            </div>

            {brush.mode !== 'navigate' && (
              <p className="border border-ember/35 bg-ember/10 px-2.5 py-1.5 text-[11px] text-gold-light">
                {brush.mode === 'add'
                  ? 'Pinta calor en esta capa con click izquierdo (click derecho rota en 3D).'
                  : 'Reduce densidad de esta capa con click izquierdo.'}
              </p>
            )}

            <SliderRow
              id="brush-radius"
              label="Radio del aerosol"
              value={brush.radius}
              min={0.02}
              max={0.22}
              step={0.005}
              onChange={(v) => onBrushChange({ ...brush, radius: v })}
            />

            <SliderRow
              id="brush-strength"
              label="Flujo / Presión"
              value={brush.strength}
              min={0.04}
              max={0.6}
              step={0.02}
              onChange={(v) => onBrushChange({ ...brush, strength: v })}
            />

            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={onSeedExample}
                className="inline-flex items-center gap-1 border border-border-light bg-surface px-2 py-1 text-[11px] text-text-secondary hover:border-gold hover:text-gold"
              >
                <Sparkles size={11} /> Focos ejemplo
              </button>
              <button
                type="button"
                onClick={onFillUniform}
                className="border border-border-light bg-surface px-2 py-1 text-[11px] text-text-secondary hover:border-cyan hover:text-cyan"
              >
                Capa uniforme
              </button>
              <button
                type="button"
                onClick={onClearDensity}
                className="inline-flex items-center gap-1 border border-border-light bg-surface px-2 py-1 text-[11px] text-ember hover:bg-ember/15"
              >
                <Trash2 size={11} /> Limpiar
              </button>
            </div>
          </section>

          {/* Altura, Nombre y Noise Estacionario */}
          <section className="space-y-3 border border-border bg-abyss/60 p-3 hex-clip-sm">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
              Propiedades de la Capa
            </h3>

            <div className="space-y-1">
              <label htmlFor="atmo-layer-name" className="text-text-secondary">
                Nombre de capa
              </label>
              <input
                id="atmo-layer-name"
                type="text"
                value={activeLayer.name}
                onChange={(e) => updateAtmo({ name: e.target.value })}
                className="w-full border border-border-light bg-surface px-2.5 py-1.5 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="atmo-noise-type" className="text-text-secondary">
                Tipo de Noise (animación in-situ)
              </label>
              <select
                id="atmo-noise-type"
                value={activeLayer.noiseType}
                onChange={(e) => updateAtmo({ noiseType: e.target.value })}
                className="w-full border border-border-light bg-surface px-2.5 py-1.5 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
              >
                <option value="fbm">FBM 4D Suave (Bruma / Velo térmico)</option>
                <option value="turbulence">Turbulencia 4D (Ondas de calor)</option>
                <option value="ridged">Crestas Arcanas (Venas energéticas)</option>
                <option value="voronoi">Voronoi Celular (Efervescencia fija)</option>
              </select>
            </div>

            <SliderRow
              id="atmo-height"
              label="Altura sobre el planeta"
              value={activeLayer.height}
              min={0.005}
              max={0.35}
              step={0.005}
              unit=" R"
              onChange={(v) => updateAtmo({ height: v })}
            />

            <SliderRow
              id="atmo-noise-scale"
              label="Escala del patrón (frecuencia)"
              value={activeLayer.noiseScale}
              min={1.5}
              max={14}
              step={0.25}
              onChange={(v) => updateAtmo({ noiseScale: v })}
            />

            <SliderRow
              id="atmo-speed"
              label="Velocidad animación textura"
              value={activeLayer.animSpeed}
              min={0}
              max={2.5}
              step={0.05}
              unit="×"
              onChange={(v) => updateAtmo({ animSpeed: v })}
            />

            <SliderRow
              id="atmo-intensity"
              label="Intensidad de calor"
              value={activeLayer.intensity}
              min={0.2}
              max={2.2}
              step={0.05}
              onChange={(v) => updateAtmo({ intensity: v })}
            />

            <div className="space-y-1.5 pt-1">
              <span className="text-text-secondary block">Paleta térmica</span>
              <div className="flex flex-wrap gap-1.5">
                {HEAT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateAtmo({ colorCool: p.cool, colorHot: p.hot })}
                    className="inline-flex items-center gap-1.5 border border-border-light bg-surface px-2 py-1 text-[11px] text-text-secondary hover:border-gold hover:text-text-primary"
                  >
                    <span
                      className="inline-block h-2.5 w-4"
                      style={{ background: `linear-gradient(90deg, ${p.cool}, ${p.hot})` }}
                    />
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="flex items-center justify-between border border-border px-2 py-1">
                  <label htmlFor="atmo-cool" className="text-text-secondary">
                    Baja
                  </label>
                  <input
                    id="atmo-cool"
                    type="color"
                    value={activeLayer.colorCool}
                    onChange={(e) => updateAtmo({ colorCool: e.target.value.toUpperCase() })}
                    className="h-6 w-8 bg-transparent"
                  />
                </div>
                <div className="flex items-center justify-between border border-border px-2 py-1">
                  <label htmlFor="atmo-hot" className="text-text-secondary">
                    Alta
                  </label>
                  <input
                    id="atmo-hot"
                    type="color"
                    value={activeLayer.colorHot}
                    onChange={(e) => updateAtmo({ colorHot: e.target.value.toUpperCase() })}
                    className="h-6 w-8 bg-transparent"
                  />
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
