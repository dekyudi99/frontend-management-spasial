import React, { useState, useMemo } from "react";
import {
  X,
  Copy,
  Check,
  ExternalLink,
  Shapes,
  Image as ImageIcon,
  Folder,
  Globe,
  Layers,
  CheckCircle2,
  Info,
  Pencil,
} from "lucide-react";
import { Segmented, Spin, Tooltip, message } from "antd";
import {
  buildLayerServiceUrls,
  getTypeConfig,
  normalizeBbox,
} from "../../utils/geoUtils";
import { formatDateTime } from "../../utils/formatters";
import { useLanguage } from "../../context/LanguageContext";

const CopyableValue = ({ value, mono = false, className = "", copyTitle = "Copy" }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e) => {
    e.stopPropagation();
    if (!value) return;
    navigator.clipboard.writeText(String(value));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!value) {
    return <span className="text-xs text-slate-400">-</span>;
  }

  return (
    <div className={`flex items-start justify-between gap-1.5 group ${className}`}>
      <span
        className={`text-xs text-slate-700 break-all leading-relaxed ${
          mono ? "font-mono text-[11px]" : ""
        }`}
      >
        {value}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition shrink-0 cursor-pointer"
        title={copyTitle}
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-emerald-500" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
      </button>
    </div>
  );
};

const ServiceEndpointCard = ({
  badge,
  badgeClass,
  title,
  statusBadge,
  statusClass,
  items = [],
  muted = false,
  t,
}) => {
  const [copiedKey, setCopiedKey] = useState(null);

  const handleCopy = (key, url) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedKey(key);
    message.success(
      t("urlCopiedToast", "{service} {label} URL copied!", {
        service: badge,
        label: key,
      })
    );
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div
      className={`rounded-xl border p-2.5 space-y-2 transition ${
        muted
          ? "bg-slate-50/60 border-slate-200/70 opacity-75"
          : "bg-white border-slate-200/90 shadow-2xs"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border shrink-0 ${badgeClass}`}
          >
            {badge}
          </span>
          <span className="text-xs font-semibold text-slate-700 truncate">
            {title}
          </span>
        </div>
        {statusBadge && (
          <span
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full border shrink-0 ${statusClass}`}
          >
            {statusBadge}
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        {items.map((item) => {
          if (!item.url) return null;
          const isCopied = copiedKey === item.key;
          return (
            <div key={item.key} className="space-y-0.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                  {item.label}
                </span>
                <div className="flex items-center gap-1">
                  <Tooltip title={t("copyUrlTooltip", "Copy URL")}>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.key, item.url)}
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-blue-600 px-1.5 py-0.5 rounded hover:bg-blue-50 transition cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span className="text-emerald-600">
                            {t("copiedLabel", "Copied")}
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{t("copyLabel", "Copy")}</span>
                        </>
                      )}
                    </button>
                  </Tooltip>
                  {item.openable !== false && (
                    <Tooltip title={t("openInNewTab", "Open in new tab")}>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-0.5 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </Tooltip>
                  )}
                </div>
              </div>
              <div className="font-mono text-[10.5px] text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-2 py-1.5 break-all select-all leading-relaxed">
                {item.url}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const LayerInfoPanel = ({
  layer,
  isLeftPanelCollapsed = false,
  onClose,
  onEditName,
  onToggleServiceMode,
  hasTileError = false,
}) => {
  const { t, currentLanguage } = useLanguage();
  const [isUpdatingMode, setIsUpdatingMode] = useState(false);
  const [modeError, setModeError] = useState(null);

  const cfg = useMemo(() => {
    if (!layer) return null;
    return getTypeConfig(layer.data_type, layer.layer_type, layer);
  }, [layer]);

  const serviceUrls = useMemo(() => buildLayerServiceUrls(layer), [layer]);
  const normalizedBbox = useMemo(() => normalizeBbox(layer?.bbox), [layer?.bbox]);

  if (!layer || !cfg) return null;

  const isVector = cfg.isVector || layer.layer_type === "vector";
  const isRaster = !isVector;
  const isWmtsActive = layer.service_mode === "wmts" && layer.gwc_ready;

  const handleModeChange = async (newMode) => {
    const currentMode = isWmtsActive ? "wmts" : "wms";
    if (newMode === currentMode || isUpdatingMode) return;
    setIsUpdatingMode(true);
    setModeError(null);
    try {
      await onToggleServiceMode?.(layer.id, newMode);
    } catch (err) {
      setModeError(err.message || t("switchModeFailed", "Gagal mengubah mode layer."));
    } finally {
      setIsUpdatingMode(false);
    }
  };

  const bboxText = normalizedBbox
    ? normalizedBbox.map((v) => Number(v).toFixed(6)).join(", ")
    : null;

  const workspaceDisplay =
    layer.workspace_display_name && layer.workspace_display_name !== layer.workspace_name
      ? `${layer.workspace_display_name} (${layer.workspace_name})`
      : layer.workspace_name;

  const positionClass = isLeftPanelCollapsed
    ? "top-[74px] left-3.5 right-3.5 sm:right-auto sm:w-[440px] md:w-[470px]"
    : "top-3.5 left-3.5 right-3.5 sm:right-auto sm:left-[458px] sm:w-[430px] md:w-[470px]";

  return (
    <div
      className={`absolute ${positionClass} z-[1001] max-w-[calc(100vw-28px)] max-h-[calc(100vh-88px)] flex flex-col bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden animate-in fade-in slide-in-from-left-2 duration-200 pointer-events-auto`}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {/* Top accent bar */}
      <div className={`h-1 w-full shrink-0 ${cfg.dotColor}`} />

      {/* Header */}
      <div className="p-3.5 bg-gradient-to-r from-slate-50 to-blue-50/30 border-b border-slate-100 flex items-start justify-between gap-2.5 shrink-0">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className={`p-2 rounded-xl shrink-0 ${cfg.bgColor} ${cfg.textColor}`}>
            {isVector ? <Shapes className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                {t("layerInfoTitle", "Informasi Lengkap Layer")}
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <h3 className="text-sm font-bold text-slate-800 break-words leading-snug">
                {layer.display_name || layer.layer_name}
              </h3>
              {onEditName && (
                <Tooltip title={t("editLayerNameBtn", "Edit Layer Name")}>
                  <button
                    type="button"
                    onClick={() => onEditName(layer)}
                    className="p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </Tooltip>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              {workspaceDisplay && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                  <Folder className="w-3 h-3 text-blue-500 shrink-0" />
                  <span>{layer.workspace_display_name || layer.workspace_name}</span>
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${cfg.badgeBg} ${cfg.badgeText}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotColor}`} />
                {cfg.label}
              </span>
              <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200/70">
                EPSG:{layer.epsg || 4326}
              </span>
              {isWmtsActive ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  WMTS
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                  WMS
                </span>
              )}
              {layer.status === "PUBLISHED" && (
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-200 font-medium">
                  <CheckCircle2 className="w-3 h-3" />
                  {t("publishedStatus", "Published")}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition shrink-0 cursor-pointer"
          title={t("close", "Tutup")}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-4">
        {/* 1. Metadata Lengkap */}
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <span>{t("layerMetadata", "Metadata Layer")}</span>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                {t("columnWorkspace", "Workspace")}
              </span>
              <CopyableValue value={workspaceDisplay} copyTitle={t("copyLabel", "Copy")} />
            </div>

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                {t("typeLabel", "Format & Type")}
              </span>
              <p className="text-xs text-slate-700 mt-0.5">
                {cfg.label} ({isVector ? t("vector", "Vector") : t("raster", "Raster")})
                {layer.geom_type ? ` • ${layer.geom_type}` : ""}
              </p>
            </div>

            <div className="col-span-2">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                {t("geoServerName", "GeoServer Name")}
              </span>
              <CopyableValue
                value={layer.geoserver_name || layer.store_name || layer.table_name}
                mono
                copyTitle={t("copyLabel", "Copy")}
              />
            </div>

            <div className="col-span-2">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                {t("qualifiedLayerName", "Qualified Layer Name")}
              </span>
              <CopyableValue
                value={serviceUrls.layerQualified}
                mono
                copyTitle={t("copyLabel", "Copy")}
              />
            </div>

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                CRS / EPSG
              </span>
              <p className="text-xs font-mono text-slate-700 mt-0.5">
                EPSG:{layer.epsg || 4326}
              </p>
            </div>

            {isRaster && layer.width && layer.height ? (
              <div>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                  {t("dimensions", "Dimensions")}
                </span>
                <p className="text-xs text-slate-700 mt-0.5">
                  {layer.width} × {layer.height} px
                  {layer.bands ? ` • ${layer.bands} ${t("bandUnit", "band")}` : ""}
                </p>
              </div>
            ) : (
              <div>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                  {t("createdAtLabel", "Created At")}
                </span>
                <p className="text-xs text-slate-700 mt-0.5">
                  {formatDateTime(layer.created_at, currentLanguage)}
                </p>
              </div>
            )}

            {layer.feature_count !== undefined && layer.feature_count !== null && (
              <div>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                  {t("featureCountLabel", "Feature Count")}
                </span>
                <p className="text-xs text-slate-700 mt-0.5">
                  {Number(layer.feature_count).toLocaleString()}
                </p>
              </div>
            )}

            {isRaster && layer.width && layer.height && (
              <div>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                  {t("createdAtLabel", "Created At")}
                </span>
                <p className="text-xs text-slate-700 mt-0.5">
                  {formatDateTime(layer.created_at, currentLanguage)}
                </p>
              </div>
            )}

            {bboxText && (
              <div className="col-span-2">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                  Bounding Box (minX, minY, maxX, maxY)
                </span>
                <CopyableValue value={bboxText} mono copyTitle={t("copyLabel", "Copy")} />
              </div>
            )}

            {layer.description && (
              <div className="col-span-2">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide block">
                  {t("descriptionLabel", "Deskripsi")}
                </span>
                <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                  {layer.description}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 2. Mode Tampilan (WMS / WMTS) */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                {t("displayMode", "Mode Tampilan Peta")}
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isWmtsActive
                  ? t("wmtsActiveDesc", "WMTS: Cached by GeoWebCache for high speed")
                  : t("wmsActiveDesc", "WMS: Dynamic direct render")}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isUpdatingMode && <Spin size="small" />}
              <Segmented
                size="small"
                disabled={isUpdatingMode}
                value={isWmtsActive ? "wmts" : "wms"}
                onChange={handleModeChange}
                options={[
                  { label: "WMS", value: "wms" },
                  { label: "WMTS", value: "wmts" },
                ]}
              />
            </div>
          </div>

          {modeError && (
            <div className="text-xs text-red-600 bg-red-50 p-2 rounded-lg border border-red-200">
              {modeError}
            </div>
          )}

          {hasTileError && (
            <div className="text-xs text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200 flex items-center justify-between gap-2">
              <span>
                {t(
                  "wmtsCacheUnavailable",
                  "Cache tile tidak tersedia, coba kembali ke mode WMS."
                )}
              </span>
              <button
                type="button"
                onClick={() => handleModeChange("wms")}
                className="text-[11px] px-2 py-0.5 font-medium bg-amber-200 text-amber-900 rounded hover:bg-amber-300 transition shrink-0 cursor-pointer"
              >
                WMS
              </button>
            </div>
          )}
        </section>

        {/* 3. Link & Endpoint OGC */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Globe className="w-3.5 h-3.5 text-blue-500" />
            <span>{t("ogcEndpointsTitle", "Link & Endpoint OGC (WMS, WMTS, WCS, WFS)")}</span>
          </div>

          {/* Link OWS / GeoServer */}
          <ServiceEndpointCard
            t={t}
            badge="LINK"
            badgeClass="bg-slate-100 text-slate-700 border-slate-200"
            title="OWS / GeoServer Endpoint"
            statusBadge={
              serviceUrls.link
                ? t("statusAvailable", "Available")
                : t("statusUnavailable", "Unavailable")
            }
            statusClass="bg-emerald-50 text-emerald-700 border-emerald-200"
            items={[
              {
                key: "layer-preview",
                label: "Layer Preview (OpenLayers)",
                url: serviceUrls.previewUrl,
              },
              {
                key: "ows-link",
                label: "OWS Base URL (GIS Client)",
                url: serviceUrls.link,
                openable: false,
              },
            ]}
          />

          {/* WMS */}
          <ServiceEndpointCard
            t={t}
            badge="WMS"
            badgeClass="bg-blue-50 text-blue-700 border-blue-200"
            title="Web Map Service"
            statusBadge={t("statusActive", "Active")}
            statusClass="bg-emerald-50 text-emerald-700 border-emerald-200"
            items={[
              {
                key: "Base",
                label: "WMS Endpoint (QGIS / GIS Client)",
                url: serviceUrls.wms.base,
                openable: false,
              },
              {
                key: "GetCapabilities",
                label: "GetCapabilities (1.1.1)",
                url: serviceUrls.wms.capabilities,
              },
              {
                key: "GetMap",
                label: "GetMap Preview (PNG)",
                url: serviceUrls.wms.getMap,
              },
            ]}
          />

          {/* WMTS */}
          <ServiceEndpointCard
            t={t}
            badge="WMTS"
            badgeClass="bg-purple-50 text-purple-700 border-purple-200"
            title="Web Map Tile Service"
            statusBadge={
              layer.gwc_ready
                ? t("statusGwcReady", "GWC Ready")
                : t("statusGwcEndpoint", "GWC Endpoint")
            }
            statusClass={
              layer.gwc_ready
                ? "bg-purple-50 text-purple-700 border-purple-200"
                : "bg-slate-100 text-slate-600 border-slate-200"
            }
            items={[
              {
                key: "GetCapabilities",
                label: "GetCapabilities (1.0.0)",
                url: serviceUrls.wmts.capabilities,
              },
              {
                key: "GetTileSample",
                label: "GetTile Sample (PNG)",
                url: serviceUrls.wmts.getTileSample,
              },
              {
                key: "GetTile",
                label: "GetTile XYZ Template",
                url: serviceUrls.wmts.getTile,
                openable: false,
              },
            ]}
          />

          {/* WFS */}
          <ServiceEndpointCard
            t={t}
            badge="WFS"
            badgeClass="bg-emerald-50 text-emerald-700 border-emerald-200"
            title="Web Feature Service"
            statusBadge={
              isVector
                ? t("statusActiveVector", "Active (Vector)")
                : t("statusVectorOnly", "Vector Only")
            }
            statusClass={
              isVector
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-slate-100 text-slate-500 border-slate-200"
            }
            muted={!isVector}
            items={[
              {
                key: "GetCapabilities",
                label: "GetCapabilities (1.1.0)",
                url: serviceUrls.wfs.capabilities,
              },
              {
                key: "GetFeature",
                label: "GetFeature (GeoJSON)",
                url: serviceUrls.wfs.getFeature,
              },
            ]}
          />

          {/* WCS */}
          <ServiceEndpointCard
            t={t}
            badge="WCS"
            badgeClass="bg-amber-50 text-amber-700 border-amber-200"
            title="Web Coverage Service"
            statusBadge={
              isRaster
                ? t("statusActiveRaster", "Active (Raster)")
                : t("statusRasterOnly", "Raster Only")
            }
            statusClass={
              isRaster
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-slate-100 text-slate-500 border-slate-200"
            }
            muted={!isRaster}
            items={[
              {
                key: "GetCapabilities",
                label: "GetCapabilities (2.0.1)",
                url: serviceUrls.wcs.capabilities,
              },
              {
                key: "GetCoverage",
                label: "GetCoverage (GeoTIFF)",
                url: serviceUrls.wcs.getCoverage,
              },
            ]}
          />
        </section>
      </div>
    </div>
  );
};

export default LayerInfoPanel;
