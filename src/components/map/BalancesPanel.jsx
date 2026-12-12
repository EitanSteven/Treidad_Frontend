import {
  Crosshair,
  Eraser,
  MousePointer2,
  Plus,
  Sparkles,
  SprayCan,
  Trash2,
  Zap,
} from 'lucide-react'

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
        className="w-full accent-[#9B6BFF]"
      />
    </div>
  )
}

export default function BalancesPanel({
  balancesConfig,
  selectedFixedId,
  onSelectFixedId,
  onAddFixed,
  onUpdateFixed,
  onDeleteFixed,
  onUpdateOccasional,
  interactionMode,
  onSetInteractionMode,
  zoneBrush,
  onZoneBrushChange,
  onSeedZone,
  onClearZone,
  onForceSpawnBreach,
  activeOccasionalCount = 0,
}) {
  const fixedList = balancesConfig?.fixed || []
  const occasional = balancesConfig?.occasional || {}
  const selectedFixed = fixedList.find((b) => b.id === selectedFixedId) || null

  return (
    <div className="space-y-4 text-xs">
      {/* A) BALANCES FIJOS (ligados a ubicación y tamaño fijos) */}
      <section className="space-y-2.5 border border-border bg-abyss/60 p-3 hex-clip-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Zap size={14} className="text-void-purple" aria-hidden="true" />
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
              Balances Fijos ({fixedList.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onAddFixed}
            className="inline-flex items-center gap-1 bg-gold px-2 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-void hover:brightness-110 hex-clip-sm"
          >
            <Plus size={12} /> Fijo
          </button>
        </div>

        {fixedList.length > 0 ? (
          <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
            {fixedList.map((b) => {
              const active = b.id === selectedFixed?.id
              return (
                <li
                  key={b.id}
                  className={`flex items-center justify-between gap-2 border px-2 py-1.5 transition-colors ${
                    active
                      ? 'border-void-purple bg-void-purple/15 text-text-primary'
                      : 'border-border bg-surface/70 text-text-secondary hover:border-border-light'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectFixedId(b.id)}
                    className="flex flex-1 items-center justify-between gap-2 text-left min-w-0"
                  >
                    <span className="truncate font-semibold">{b.name}</span>
                    <span className="shrink-0 font-mono text-[10px] text-cyan">
                      {Math.round(b.lon)}°, {Math.round(b.lat)}°
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Eliminar ${b.name}`}
                    onClick={() => onDeleteFixed(b.id)}
                    className="shrink-0 p-1 text-text-muted hover:text-ember"
                  >
                    <Trash2 size={12} />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="border border-dashed border-border p-2 text-center text-[11px] text-text-muted">
            Sin Balances fijos. Añade uno para anclar una brecha permanente.
          </p>
        )}

        {selectedFixed && (
          <div className="space-y-2.5 border-t border-border pt-2.5">
            <div className="space-y-1">
              <label htmlFor="balance-name" className="text-text-secondary">
                Nombre del Balance fijo
              </label>
              <input
                id="balance-name"
                type="text"
                value={selectedFixed.name}
                onChange={(e) => onUpdateFixed(selectedFixed.id, { name: e.target.value })}
                className="w-full border border-border-light bg-surface px-2.5 py-1.5 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
              />
            </div>

            <button
              type="button"
              aria-pressed={interactionMode === 'place-balance'}
              onClick={() =>
                onSetInteractionMode(
                  interactionMode === 'place-balance' ? 'navigate' : 'place-balance'
                )
              }
              className={`flex w-full items-center justify-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                interactionMode === 'place-balance'
                  ? 'border-white bg-white text-void'
                  : 'border-void-purple/50 bg-void-purple/15 text-text-primary hover:bg-void-purple hover:text-void'
              }`}
            >
              <Crosshair size={13} />
              {interactionMode === 'place-balance'
                ? 'Haz click en el mapa 3D o 2D...'
                : 'Ubicar haciendo click en mapa'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <SliderRow
                id="balance-lon"
                label="Longitud"
                value={selectedFixed.lon}
                min={-180}
                max={180}
                step={1}
                unit="°"
                onChange={(v) => onUpdateFixed(selectedFixed.id, { lon: v })}
              />
              <SliderRow
                id="balance-lat"
                label="Latitud"
                value={selectedFixed.lat}
                min={-85}
                max={85}
                step={1}
                unit="°"
                onChange={(v) => onUpdateFixed(selectedFixed.id, { lat: v })}
              />
            </div>

            <SliderRow
              id="balance-size"
              label="Tamaño fijo de la brecha"
              value={selectedFixed.size}
              min={0.04}
              max={0.28}
              step={0.01}
              onChange={(v) => onUpdateFixed(selectedFixed.id, { size: v })}
            />

            <SliderRow
              id="balance-funnel"
              label="Altura malla de gravedad"
              value={selectedFixed.funnelHeight ?? 0.24}
              min={0.08}
              max={0.48}
              step={0.02}
              unit=" R"
              onChange={(v) => onUpdateFixed(selectedFixed.id, { funnelHeight: v })}
            />
          </div>
        )}
      </section>

      {/* B) ZONA DE BRECHAS OCASIONALES (independiente) */}
      <section className="space-y-3 border border-border bg-abyss/60 p-3 hex-clip-sm">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-cyan">
            Brechas Ocasionales ({activeOccasionalCount})
          </h3>
          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-text-primary">
            <input
              type="checkbox"
              checked={Boolean(occasional.enabled)}
              onChange={(e) => onUpdateOccasional({ enabled: e.target.checked })}
              className="accent-[#9B6BFF]"
            />
            Activas
          </label>
        </div>

        <div className="flex items-center justify-between">
          <label htmlFor="show-breach-zone" className="text-text-secondary">
            Mostrar zona pintada
          </label>
          <input
            id="show-breach-zone"
            type="checkbox"
            checked={Boolean(occasional.showZoneOverlay)}
            onChange={(e) => onUpdateOccasional({ showZoneOverlay: e.target.checked })}
            className="accent-[#9B6BFF]"
          />
        </div>

        <div
          role="group"
          aria-label="Herramienta de zona de brechas"
          className="grid grid-cols-3 gap-1 border border-border-light bg-surface p-0.5"
        >
          {[
            { id: 'navigate', label: 'Navegar', Icon: MousePointer2 },
            { id: 'breach-add', label: 'Pintar zona', Icon: SprayCan },
            { id: 'breach-erase', label: 'Borrar zona', Icon: Eraser },
          ].map(({ id, label, Icon }) => {
            const active = interactionMode === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => onSetInteractionMode(id)}
                className={`inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? id === 'breach-add'
                      ? 'bg-void-purple text-void'
                      : id === 'breach-erase'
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

        {(interactionMode === 'breach-add' || interactionMode === 'breach-erase') && (
          <p className="border border-void-purple/40 bg-void-purple/10 px-2.5 py-1.5 text-[11px] text-text-primary">
            Pinta con click izquierdo sobre el globo 3D o plano 2D donde puedan surgir brechas ocasionales.
          </p>
        )}

        <SliderRow
          id="zone-brush-radius"
          label="Radio pincel de zona"
          value={zoneBrush.radius}
          min={0.03}
          max={0.22}
          step={0.01}
          onChange={(v) => onZoneBrushChange({ ...zoneBrush, radius: v })}
        />

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onSeedZone}
            className="inline-flex items-center gap-1 border border-border-light bg-surface px-2 py-1 text-[11px] text-text-secondary hover:border-gold hover:text-gold"
          >
            <Sparkles size={11} /> Zona ejemplo
          </button>
          <button
            type="button"
            onClick={onForceSpawnBreach}
            className="border border-cyan/45 bg-cyan/10 px-2 py-1 text-[11px] font-semibold text-cyan hover:bg-cyan hover:text-void"
          >
            Lanzar brecha ahora
          </button>
          <button
            type="button"
            onClick={onClearZone}
            className="inline-flex items-center gap-1 border border-border-light bg-surface px-2 py-1 text-[11px] text-ember hover:bg-ember/15"
          >
            <Trash2 size={11} /> Limpiar
          </button>
        </div>

        <div className="space-y-2.5 border-t border-border pt-2.5">
          <SliderRow
            id="spawn-interval"
            label="Ritmo de aparición"
            value={occasional.spawnIntervalSec ?? 3.5}
            min={0.8}
            max={15}
            step={0.2}
            unit=" s"
            onChange={(v) => onUpdateOccasional({ spawnIntervalSec: v })}
          />

          <SliderRow
            id="max-concurrent"
            label="Máximo simultáneas"
            value={occasional.maxConcurrent ?? 4}
            min={1}
            max={10}
            step={1}
            onChange={(v) => onUpdateOccasional({ maxConcurrent: v })}
          />

          <div className="grid grid-cols-2 gap-2">
            <SliderRow
              id="min-breach-size"
              label="Tamaño mín."
              value={occasional.minSize ?? 0.07}
              min={0.03}
              max={0.22}
              step={0.01}
              onChange={(v) =>
                onUpdateOccasional({
                  minSize: v,
                  maxSize: Math.max(v, occasional.maxSize ?? 0.16),
                })
              }
            />
            <SliderRow
              id="max-breach-size"
              label="Tamaño máx."
              value={occasional.maxSize ?? 0.16}
              min={0.04}
              max={0.28}
              step={0.01}
              onChange={(v) =>
                onUpdateOccasional({
                  maxSize: v,
                  minSize: Math.min(v, occasional.minSize ?? 0.07),
                })
              }
            />
          </div>

          <SliderRow
            id="breach-duration"
            label="Duración de cada brecha"
            value={occasional.durationSec ?? 6.5}
            min={2}
            max={15}
            step={0.5}
            unit=" s"
            onChange={(v) => onUpdateOccasional({ durationSec: v })}
          />

          <SliderRow
            id="occasional-funnel-height"
            label="Altura embudo ocasional"
            value={occasional.funnelHeight ?? 0.22}
            min={0.08}
            max={0.45}
            step={0.02}
            unit=" R"
            onChange={(v) => onUpdateOccasional({ funnelHeight: v })}
          />
        </div>
      </section>
    </div>
  )
}
