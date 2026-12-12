import { Check, Code2, Copy, Image as ImageIcon, Plus, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { serializeTerritoryNote, slugifyMapTitle } from '../../lib/mapSchema'

export default function TerritoryManagerPanel({
  territories,
  wikiNotes,
  selectedId,
  onSelectId,
  onCreateTerritory,
  onUpdateTerritory,
  onSaveTerritory,
  onDeleteTerritory,
  onPickTerritoryCover,
  savingTerritoryId = null,
}) {
  const [showJson, setShowJson] = useState(false)
  const [copiedId, setCopiedId] = useState(null)

  const selected = territories.find((t) => String(t.id) === String(selectedId)) || null
  const jsonPayload = selected ? serializeTerritoryNote(selected) : null

  const handleCopyJson = async () => {
    if (!jsonPayload || !selected) return
    await navigator.clipboard.writeText(jsonPayload.content_md)
    setCopiedId(selected.id)
    setTimeout(() => setCopiedId(null), 1800)
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
          Territorios ({territories.length})
        </span>
        <button
          type="button"
          onClick={onCreateTerritory}
          className="inline-flex items-center gap-1 bg-gold px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-void hover:brightness-110 hex-clip-sm"
        >
          <Plus size={13} /> Nuevo
        </button>
      </div>

      {/* Lista de territorios */}
      <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
        {territories.map((t) => {
          const active = String(t.id) === String(selectedId)
          const ringCount = t.polygons?.length || 0
          return (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onSelectId(t.id)}
                className={`flex w-full items-center justify-between gap-2 border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'border-gold bg-gold/12 text-text-primary'
                    : 'border-border bg-abyss/60 text-text-secondary hover:border-border-light hover:text-text-primary'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <span
                    className="h-3 w-3 shrink-0 border border-white/40"
                    style={{ backgroundColor: t.style?.fillColor || '#D4A843' }}
                  />
                  <span className="truncate font-semibold">{t.title}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-text-muted">
                  {!t.noteId && <span className="text-ember mr-1">●</span>}
                  {ringCount} {ringCount === 1 ? 'pol.' : 'pols.'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {/* Editor de territorio seleccionado */}
      {selected ? (
        <div className="space-y-3 border border-border bg-abyss/60 p-3 hex-clip-sm">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-cyan">
              Nota: categoria &quot;map&quot;
            </h3>
            <div className="flex items-center gap-2">
              {onSaveTerritory && (
                <button
                  type="button"
                  disabled={savingTerritoryId === selected.id}
                  onClick={() => onSaveTerritory(selected)}
                  className="inline-flex items-center gap-1 border border-gold/50 bg-gold/15 px-2 py-1 text-[11px] font-bold text-gold-light hover:bg-gold hover:text-void disabled:opacity-50"
                >
                  <Save size={11} />
                  {savingTerritoryId === selected.id ? 'Guardando...' : selected.noteId ? 'Actualizar' : 'Guardar'}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDeleteTerritory(selected)}
                className="inline-flex items-center gap-1 text-[11px] text-ember hover:underline"
              >
                <Trash2 size={12} /> Eliminar
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="terr-title" className="text-text-secondary">
              Título del territorio
            </label>
            <input
              id="terr-title"
              type="text"
              value={selected.title}
              onChange={(e) =>
                onUpdateTerritory(selected.id, {
                  title: e.target.value,
                  slug: selected.noteId ? selected.slug : `mapa-${slugifyMapTitle(e.target.value)}`,
                })
              }
              className="w-full border border-border-light bg-surface px-2.5 py-1.5 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="terr-note" className="text-text-secondary">
              Nota adjunta (al hacer click)
            </label>
            <select
              id="terr-note"
              value={selected.linkedNote?.id || ''}
              onChange={(e) => {
                const chosen = wikiNotes.find((n) => String(n.id) === e.target.value) || null
                onUpdateTerritory(selected.id, {
                  linkedNote: chosen,
                  resumen: selected.resumen || chosen?.resumen || '',
                  cover_image: selected.cover_image || chosen?.cover_image || '',
                })
              }}
              className="w-full border border-border-light bg-surface px-2.5 py-1.5 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
            >
              <option value="">Sin nota adjunta</option>
              {wikiNotes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title} ({n.categoria})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="terr-resumen" className="text-text-secondary">
              Resumen en hover (campo resumen)
            </label>
            <textarea
              id="terr-resumen"
              rows={2}
              value={selected.resumen || ''}
              onChange={(e) => onUpdateTerritory(selected.id, { resumen: e.target.value })}
              className="w-full border border-border-light bg-surface px-2.5 py-1.5 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="terr-cover" className="text-text-secondary">
              Imagen preview (cover_image)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="terr-cover"
                type="text"
                placeholder="https://..."
                value={selected.cover_image || ''}
                onChange={(e) => onUpdateTerritory(selected.id, { cover_image: e.target.value })}
                className="flex-1 min-w-0 border border-border-light bg-surface px-2.5 py-1.5 font-mono text-[11px] text-text-primary focus-visible:outline-2 focus-visible:outline-gold"
              />
              {onPickTerritoryCover && (
                <button
                  type="button"
                  onClick={() => onPickTerritoryCover(selected.id)}
                  className="inline-flex shrink-0 items-center gap-1 border border-cyan/45 bg-cyan/10 px-2 py-1.5 text-[11px] font-semibold text-cyan hover:bg-cyan hover:text-void"
                >
                  <ImageIcon size={12} /> Galería
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between border border-border px-2 py-1.5">
                <label htmlFor="terr-fill" className="text-text-secondary">
                  Relleno
                </label>
                <input
                  id="terr-fill"
                  type="color"
                  disabled={Boolean(selected.style?.noFill)}
                  value={selected.style?.fillColor || '#D4A843'}
                  onChange={(e) =>
                    onUpdateTerritory(selected.id, {
                      style: { ...selected.style, fillColor: e.target.value.toUpperCase() },
                    })
                  }
                  className="h-6 w-8 bg-transparent disabled:opacity-35"
                />
              </div>
              <div className="flex items-center justify-between border border-border px-2 py-1.5">
                <label htmlFor="terr-border" className="text-text-secondary">
                  Borde
                </label>
                <input
                  id="terr-border"
                  type="color"
                  value={selected.style?.borderColor || '#F0D78C'}
                  onChange={(e) =>
                    onUpdateTerritory(selected.id, {
                      style: { ...selected.style, borderColor: e.target.value.toUpperCase() },
                    })
                  }
                  className="h-6 w-8 bg-transparent"
                />
              </div>
            </div>

            <div className="space-y-1 border border-border px-2.5 py-2">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="terr-fill-opacity" className="text-text-secondary">
                  Transparencia del relleno
                </label>
                <span className="font-mono text-gold-light">
                  {selected.style?.noFill
                    ? '0%'
                    : `${Math.round((selected.style?.fillOpacity ?? 0.25) * 100)}%`}
                </span>
              </div>
              <input
                id="terr-fill-opacity"
                type="range"
                disabled={Boolean(selected.style?.noFill)}
                min={0}
                max={1}
                step={0.05}
                value={selected.style?.noFill ? 0 : (selected.style?.fillOpacity ?? 0.25)}
                onChange={(e) => {
                  const val = parseFloat(e.target.value)
                  onUpdateTerritory(selected.id, {
                    style: {
                      ...selected.style,
                      fillOpacity: val,
                      hoverOpacity: val === 0 ? 0 : Number(Math.min(1, val + 0.12).toFixed(2)),
                    },
                  })
                }}
                className="w-full accent-[#4FE3D4] disabled:opacity-35"
              />
            </div>

            <label className="flex items-center justify-between gap-2 border border-border px-2.5 py-1.5 text-[11px] text-text-secondary">
              <span>Sin relleno (transparente)</span>
              <input
                id="terr-no-fill"
                type="checkbox"
                checked={Boolean(selected.style?.noFill)}
                onChange={(e) =>
                  onUpdateTerritory(selected.id, {
                    style: { ...selected.style, noFill: e.target.checked },
                  })
                }
                className="accent-[#4FE3D4]"
              />
            </label>

            <div className="space-y-1 border border-border px-2.5 py-2">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="terr-border-width" className="text-text-secondary">
                  Anchura del borde
                </label>
                <span className="font-mono text-gold-light">
                  {Number(selected.style?.borderWidth ?? 2).toFixed(1)} px
                </span>
              </div>
              <input
                id="terr-border-width"
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={selected.style?.borderWidth ?? 2}
                onChange={(e) =>
                  onUpdateTerritory(selected.id, {
                    style: { ...selected.style, borderWidth: parseFloat(e.target.value) },
                  })
                }
                className="w-full accent-[#D4A843]"
              />
            </div>
          </div>

          <div className="space-y-1.5 border border-border bg-surface/50 p-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-text-secondary">
              <span>Polígonos / secciones ({selected.polygons?.length || 0})</span>
            </div>
            {selected.polygons?.length > 0 ? (
              <ul className="max-h-32 space-y-1 overflow-y-auto pr-0.5">
                {selected.polygons.map((ring, rIdx) => (
                  <li
                    key={rIdx}
                    className="flex items-center justify-between gap-2 border border-border-light/70 bg-abyss/80 px-2 py-1 text-[11px]"
                  >
                    <span className="font-mono text-text-primary">
                      Polígono #{rIdx + 1}{' '}
                      <span className="text-text-muted">({ring.length} vértices)</span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Eliminar polígono ${rIdx + 1} de ${selected.title}`}
                      title="Eliminar solo este polígono"
                      onClick={() =>
                        onUpdateTerritory(selected.id, {
                          polygons: selected.polygons.filter((_, idx) => idx !== rIdx),
                        })
                      }
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-ember hover:bg-ember/20 transition-colors"
                    >
                      <Trash2 size={11} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-text-muted">
                Sin polígonos. Usa &quot;Pintar territorio&quot; en el plano 2D.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowJson((v) => !v)}
              className="inline-flex items-center gap-1 border border-border-light bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-text-secondary hover:text-cyan"
            >
              <Code2 size={13} /> {showJson ? 'Ocultar JSON' : 'Ver JSON nota'}
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1 border border-gold/45 bg-gold/15 px-2.5 py-1.5 text-[11px] font-bold text-gold-light hover:bg-gold hover:text-void"
            >
              {copiedId === selected.id ? <Check size={13} /> : <Copy size={13} />}
              {copiedId === selected.id ? 'Copiado' : 'Copiar content_md'}
            </button>
          </div>

          {showJson && jsonPayload && (
            <pre className="max-h-48 overflow-auto border border-border bg-void p-2.5 font-mono text-[10px] leading-relaxed text-cyan">
              {JSON.stringify(
                {
                  title: jsonPayload.title,
                  categoria: jsonPayload.categoria,
                  resumen: jsonPayload.resumen,
                  cover_image: jsonPayload.cover_image,
                  content_md: JSON.parse(
                    jsonPayload.content_md.replace(/```json\n|\n```/g, '')
                  ),
                },
                null,
                2
              )}
            </pre>
          )}
        </div>
      ) : (
        <p className="border border-dashed border-border p-3 text-center text-text-muted">
          Selecciona un territorio del mapa o crea uno nuevo para pintar sus límites en modo 2D.
        </p>
      )}
    </div>
  )
}
