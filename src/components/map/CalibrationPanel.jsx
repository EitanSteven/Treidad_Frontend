import { Copy, Image as ImageIcon, RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { DEFAULT_MAP_CONFIG, serializeMapConfigNote } from '../../lib/mapSchema'
import { generateNebulaDataUrl } from '../../lib/cosmosPresets'

function SliderRow({ id, label, value, min, max, step, unit = '', onChange }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-text-secondary">
          {label}
        </label>
        <span className="font-mono text-[11px] text-gold-light">
          {Number(value).toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}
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
        className="w-full accent-[#D4A843]"
      />
    </div>
  )
}

export default function CalibrationPanel({
  config,
  onChange,
  onSwitchTo2DEyedropper,
  onPickGalleryImage,
}) {
  const [copiedJson, setCopiedJson] = useState(false)
  const [lockUniformScale, setLockUniformScale] = useState(true)

  const updateTransform = (patch) => {
    onChange({
      ...config,
      transform: { ...config.transform, ...patch },
    })
  }

  const updateCrop = (patch) => {
    onChange({
      ...config,
      transform: {
        ...config.transform,
        crop: { ...config.transform.crop, ...patch },
      },
    })
  }

  const updateStyle = (patch) => {
    onChange({
      ...config,
      globeStyle: { ...config.globeStyle, ...patch },
    })
  }

  const handleCopyConfigJson = async () => {
    const payload = serializeMapConfigNote(config)
    await navigator.clipboard.writeText(payload.content_md)
    setCopiedJson(true)
    setTimeout(() => setCopiedJson(false), 1800)
  }

  return (
    <div className="space-y-5 text-xs">
      {/* Imagen fuente y Proyección */}
      <section className="space-y-3 border border-border bg-abyss/60 p-3 hex-clip-sm">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
          Imagen y Proyección 3D
        </h3>

        <div className="space-y-1">
          <label htmlFor="map-img-url" className="text-text-secondary">
            URL del mapa (DB o local)
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="map-img-url"
              type="text"
              value={config.mapImageUrl}
              onChange={(e) => onChange({ ...config, mapImageUrl: e.target.value })}
              className="flex-1 min-w-0 border border-border-light bg-surface px-2.5 py-1.5 font-mono text-[11px] text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
            />
            {onPickGalleryImage && (
              <button
                type="button"
                onClick={() => onPickGalleryImage('mapImageUrl')}
                className="inline-flex shrink-0 items-center gap-1 border border-cyan/45 bg-cyan/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan hover:bg-cyan hover:text-void"
              >
                <ImageIcon size={12} /> Galería
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="projection-mode" className="text-text-secondary">
            Fórmula de proyección inversa
          </label>
          <select
            id="projection-mode"
            value={config.projection}
            onChange={(e) => onChange({ ...config, projection: e.target.value })}
            className="w-full border border-border-light bg-surface px-2.5 py-1.5 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
          >
            <option value="azimuthal-equal-area">
              Azimutal Lambert (Ideal mapas dibujados / regionales)
            </option>
            <option value="mercator">
              Mercator inversa (Meridianos rectos)
            </option>
            <option value="equirectangular">
              Equirectangular (Planisferio 360° × 180°)
            </option>
          </select>
        </div>
      </section>

      {/* Posición y Escala en el Globo */}
      <section className="space-y-3 border border-border bg-abyss/60 p-3 hex-clip-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
            Posición y Escala en Globo
          </h3>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...config,
                projection: DEFAULT_MAP_CONFIG.projection,
                transform: DEFAULT_MAP_CONFIG.transform,
                globeStyle: DEFAULT_MAP_CONFIG.globeStyle,
              })
            }
            className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-cyan"
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>

        <SliderRow
          id="center-lon"
          label="Longitud centro"
          value={config.transform.centerLon}
          min={-180}
          max={180}
          step={1}
          unit="°"
          onChange={(v) => updateTransform({ centerLon: v })}
        />

        <SliderRow
          id="center-lat"
          label="Latitud centro"
          value={config.transform.centerLat}
          min={-85}
          max={85}
          step={1}
          unit="°"
          onChange={(v) => updateTransform({ centerLat: v })}
        />

        <SliderRow
          id="rotation-deg"
          label="Rotación plana"
          value={config.transform.rotationDeg}
          min={-180}
          max={180}
          step={1}
          unit="°"
          onChange={(v) => updateTransform({ rotationDeg: v })}
        />

        <div className="flex items-center justify-between pt-1">
          <label htmlFor="uniform-scale" className="text-text-secondary">
            Bloquear proporción X/Y
          </label>
          <input
            id="uniform-scale"
            type="checkbox"
            checked={lockUniformScale}
            onChange={(e) => setLockUniformScale(e.target.checked)}
            className="accent-[#4FE3D4]"
          />
        </div>

        {lockUniformScale ? (
          <SliderRow
            id="scale-uniform"
            label="Escala angular"
            value={config.transform.scaleX}
            min={0.25}
            max={2.4}
            step={0.02}
            unit="×"
            onChange={(v) => updateTransform({ scaleX: v, scaleY: v })}
          />
        ) : (
          <>
            <SliderRow
              id="scale-x"
              label="Escala horizontal (X)"
              value={config.transform.scaleX}
              min={0.25}
              max={2.4}
              step={0.02}
              unit="×"
              onChange={(v) => updateTransform({ scaleX: v })}
            />
            <SliderRow
              id="scale-y"
              label="Escala vertical (Y)"
              value={config.transform.scaleY}
              min={0.25}
              max={2.4}
              step={0.02}
              unit="×"
              onChange={(v) => updateTransform({ scaleY: v })}
            />
          </>
        )}

        <SliderRow
          id="edge-feather"
          label="Suavizado de bordes"
          value={config.transform.edgeFeather}
          min={0}
          max={0.25}
          step={0.005}
          onChange={(v) => updateTransform({ edgeFeather: v })}
        />
      </section>

      {/* Recorte (Crop) y Cuentagotas de Relleno */}
      <section className="space-y-3 border border-border bg-abyss/60 p-3 hex-clip-sm">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
          Recorte y Color de Relleno
        </h3>

        <div className="grid grid-cols-2 gap-2">
          <SliderRow
            id="crop-x"
            label="Recorte X"
            value={config.transform.crop.x}
            min={0}
            max={0.85}
            step={0.01}
            onChange={(v) => updateCrop({ x: v })}
          />
          <SliderRow
            id="crop-y"
            label="Recorte Y"
            value={config.transform.crop.y}
            min={0}
            max={0.85}
            step={0.01}
            onChange={(v) => updateCrop({ y: v })}
          />
          <SliderRow
            id="crop-w"
            label="Ancho"
            value={config.transform.crop.w}
            min={0.1}
            max={1}
            step={0.01}
            onChange={(v) => updateCrop({ w: Math.min(v, 1 - config.transform.crop.x) })}
          />
          <SliderRow
            id="crop-h"
            label="Alto"
            value={config.transform.crop.h}
            min={0.1}
            max={1}
            step={0.01}
            onChange={(v) => updateCrop({ h: Math.min(v, 1 - config.transform.crop.y) })}
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <label htmlFor="fill-color" className="text-text-secondary">
            Color espacios vacíos
          </label>
          <div className="flex items-center gap-2">
            <input
              id="fill-color"
              type="color"
              value={config.globeStyle.fillColor}
              onChange={(e) => updateStyle({ fillColor: e.target.value.toUpperCase() })}
              className="h-7 w-9 border border-border-light bg-surface p-0.5"
            />
            <span className="font-mono text-[11px] text-text-primary">
              {config.globeStyle.fillColor}
            </span>
          </div>
        </div>

        {onSwitchTo2DEyedropper && (
          <button
            type="button"
            onClick={onSwitchTo2DEyedropper}
            className="w-full border border-cyan/40 bg-cyan/10 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-cyan hover:bg-cyan hover:text-void transition-colors"
          >
            Pickear color desde vista 2D (Cuentagotas)
          </button>
        )}

        <SliderRow
          id="graticule-opacity"
          label="Grilla meridianos / paralelos"
          value={config.globeStyle.graticuleOpacity}
          min={0}
          max={0.5}
          step={0.02}
          onChange={(v) => updateStyle({ graticuleOpacity: v })}
        />
      </section>

      {/* Cosmos Mixto */}
      <section className="space-y-3 border border-border bg-abyss/60 p-3 hex-clip-sm">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
          Cosmos (Fondo DB + Estrellas)
        </h3>

        <div className="space-y-1">
          <label htmlFor="cosmos-url" className="text-text-secondary">
            URL imagen espacial (Database)
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="cosmos-url"
              type="text"
              placeholder="https://... (dejar vacío para vacío estelar puro)"
              value={config.cosmosBackgroundUrl}
              onChange={(e) => onChange({ ...config, cosmosBackgroundUrl: e.target.value })}
              className="flex-1 min-w-0 border border-border-light bg-surface px-2.5 py-1.5 font-mono text-[11px] text-text-primary placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-gold"
            />
            {onPickGalleryImage && (
              <button
                type="button"
                onClick={() => onPickGalleryImage('cosmosBackgroundUrl')}
                className="inline-flex shrink-0 items-center gap-1 border border-cyan/45 bg-cyan/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan hover:bg-cyan hover:text-void"
              >
                <ImageIcon size={12} /> Galería
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() =>
              onChange({ ...config, cosmosBackgroundUrl: generateNebulaDataUrl('treidad') })
            }
            className="inline-flex items-center gap-1 border border-border-light bg-surface px-2 py-1 text-[11px] text-text-secondary hover:border-cyan hover:text-cyan"
          >
            <Sparkles size={12} /> Demo Nebulosa Treidad
          </button>
          <button
            type="button"
            onClick={() =>
              onChange({ ...config, cosmosBackgroundUrl: generateNebulaDataUrl('void') })
            }
            className="inline-flex items-center gap-1 border border-border-light bg-surface px-2 py-1 text-[11px] text-text-secondary hover:border-cyan hover:text-cyan"
          >
            Demo Vacío Profundo
          </button>
          {config.cosmosBackgroundUrl && (
            <button
              type="button"
              onClick={() => onChange({ ...config, cosmosBackgroundUrl: '' })}
              className="border border-border-light px-2 py-1 text-[11px] text-text-muted hover:text-ember"
            >
              Quitar fondo
            </button>
          )}
        </div>

        <SliderRow
          id="cosmos-opacity"
          label="Mezcla imagen cósmica"
          value={config.cosmosOpacity}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => onChange({ ...config, cosmosOpacity: v })}
        />
      </section>

      <button
        type="button"
        onClick={handleCopyConfigJson}
        className="flex w-full items-center justify-center gap-2 border border-gold/45 bg-gold/15 px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] text-gold-light hover:bg-gold hover:text-void transition-colors hex-clip-sm"
      >
        <Copy size={14} />
        {copiedJson ? 'JSON map-config copiado' : 'Copiar JSON map-config'}
      </button>
    </div>
  )
}
