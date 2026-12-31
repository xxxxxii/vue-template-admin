<script setup lang="ts">
import { computed, inject, onMounted, onUnmounted, ref, watch } from 'vue'
import { load as loadAmap } from '@amap/amap-jsapi-loader'
import {
  defaultMapVisualOptions,
  screenMapKey,
  type AmapMap,
  type ResolvedMapVisualOptions,
  type ScreenMapApi,
  type ScreenMapMarker,
  type ScreenMapVisualOptions,
} from '../map-api'
import { getMapStyle, getMapStyleKey, type MapStyleKey } from '../map-styles'
import { loadRegionGeoJson } from '../map-regions'
import type { ScreenComponentOptions } from '../types'

type Pair = [number, number]

interface AmapOverlay {
  [key: string]: unknown
  setOptions?: (options: Record<string, unknown>) => void
}

interface AmapNamespace {
  Map: new (container: HTMLElement, options: Record<string, unknown>) => AmapMap
  Polygon: new (options: Record<string, unknown>) => AmapOverlay
  Marker: new (options: Record<string, unknown>) => AmapOverlay
}

interface RegionGeometry {
  type?: string
  coordinates?: number[][][] | number[][][][]
}

interface RegionFeature {
  geometry?: RegionGeometry
}

interface RegionCollection {
  features?: RegionFeature[]
}

const props = defineProps<{
  options?: ScreenComponentOptions | null
}>()

const runtimeOptions = ref<ScreenMapVisualOptions>({})
const registry = inject(screenMapKey, null)
const containerRef = ref<HTMLDivElement | null>(null)
const loading = ref(true)
const loadError = ref('')

const readBoolean = (runtime: unknown, prop: unknown, fallback: boolean): boolean => {
  if (typeof runtime === 'boolean') return runtime
  if (typeof prop === 'boolean') return prop
  return fallback
}

const readString = (runtime: unknown, prop: unknown, fallback: string): string => {
  if (typeof runtime === 'string' && runtime) return runtime
  if (typeof prop === 'string' && prop) return prop
  return fallback
}

const readNumber = (runtime: unknown, prop: unknown, fallback: number): number => {
  const value = Number(runtime ?? prop)
  return Number.isFinite(value) ? value : fallback
}

const visual = computed<ResolvedMapVisualOptions>(() => ({
  region: readString(
    runtimeOptions.value.region,
    props.options?.region,
    defaultMapVisualOptions.region,
  ),
  mapStyle: getMapStyleKey(
    readString(
      runtimeOptions.value.mapStyle,
      props.options?.mapStyle,
      defaultMapVisualOptions.mapStyle,
    ),
  ),
  showArea: readBoolean(
    runtimeOptions.value.showArea,
    props.options?.showArea,
    defaultMapVisualOptions.showArea,
  ),
  showBorder: readBoolean(
    runtimeOptions.value.showBorder,
    props.options?.showBorder,
    defaultMapVisualOptions.showBorder,
  ),
  borderWidth: Math.min(
    6,
    Math.max(
      0.5,
      readNumber(
        runtimeOptions.value.borderWidth,
        props.options?.borderWidth,
        defaultMapVisualOptions.borderWidth,
      ),
    ),
  ),
  view3D: readBoolean(
    runtimeOptions.value.view3D,
    props.options?.view3D,
    defaultMapVisualOptions.view3D,
  ),
  pitch: Math.min(
    70,
    Math.max(
      0,
      readNumber(runtimeOptions.value.pitch, props.options?.pitch, defaultMapVisualOptions.pitch),
    ),
  ),
  rotation: Math.min(
    360,
    Math.max(
      0,
      readNumber(
        runtimeOptions.value.rotation,
        props.options?.rotation,
        defaultMapVisualOptions.rotation,
      ),
    ),
  ),
  maskEnabled: readBoolean(
    runtimeOptions.value.maskEnabled,
    props.options?.maskEnabled,
    defaultMapVisualOptions.maskEnabled,
  ),
  maskColor: readString(
    runtimeOptions.value.maskColor,
    props.options?.maskColor,
    defaultMapVisualOptions.maskColor,
  ),
  maskOpacity: Math.min(
    1,
    Math.max(
      0,
      readNumber(
        runtimeOptions.value.maskOpacity,
        props.options?.maskOpacity,
        defaultMapVisualOptions.maskOpacity,
      ),
    ),
  ),
  zoomScale: Math.min(
    3,
    Math.max(
      0.5,
      readNumber(
        runtimeOptions.value.zoomScale,
        props.options?.zoomScale,
        defaultMapVisualOptions.zoomScale,
      ),
    ),
  ),
  roam: readBoolean(runtimeOptions.value.roam, props.options?.roam, defaultMapVisualOptions.roam),
}))

/** 地图与遮罩就绪前的兜底底色，按遮罩颜色与透明度混合，避免高德默认白底闪烁 */
const backdropColor = computed(() => visual.value.maskColor)
const backdropOpacity = computed(() => (visual.value.maskEnabled ? visual.value.maskOpacity : 0))

/** 高德 JS API 只需加载一次，多个地图实例（画布/预览）共享同一 Promise */
let amapLoadPromise: Promise<AmapNamespace> | null = null
function loadAmapSdk(key: string): Promise<AmapNamespace> {
  amapLoadPromise ??= loadAmap({ key, version: '2.0' }).then(
    (sdk) => sdk as AmapNamespace,
    (error) => {
      amapLoadPromise = null
      throw error
    },
  )
  return amapLoadPromise
}

let amap: AmapNamespace | null = null
let map: AmapMap | null = null
let overlays: AmapOverlay[] = []
let maskOverlays: AmapOverlay[] = []
let regionOverlays: AmapOverlay[] = []
let fitOverlays: AmapOverlay[] = []
let markerOverlays: AmapOverlay[] = []
let resizeObserver: ResizeObserver | null = null
let resizeFrame = 0
let maskFrame = 0
let viewChangeHandler: (() => void) | null = null
let lastSize = { width: 0, height: 0 }
let initToken = 0
let regionToken = 0
let destroyed = false
let started = false
let lastRegion = ''
let lastStyle: MapStyleKey | null = null
let lastPitch = 0
let lastRotation = 0
let lastOverlaySignature = ''
let lastStructureSignature = ''
let lastInteractionsSignature = ''
let lastView3D = false
let lastZoomScale = 1
let renderFrame = 0
let pendingFitView = false
let currentRegion = ''

const WORLD_RING: Pair[] = [
  [-180, -85],
  [180, -85],
  [180, 85],
  [-180, 85],
  [-180, -85],
]

/**
 * 遮罩按当前视野外扩一圈并切成不超过 45° 的小块，而不是绘制跨 ±180° 的世界矩形。
 * 3D 视角下世界级大多边形会被 WebGL 近平面错误裁剪，出现半屏硬边深色块。
 */
function getViewportMaskPaths(instance: AmapMap): Pair[][] {
  const bounds = instance.getBounds?.()
  if (!bounds) return [WORLD_RING]
  const sw = bounds.getSouthWest()
  const ne = bounds.getNorthEast()
  if (!Number.isFinite(sw.lng) || !Number.isFinite(ne.lng)) return [WORLD_RING]
  const padLng = Math.max(2, (ne.lng - sw.lng) * 0.75)
  const padLat = Math.max(2, (ne.lat - sw.lat) * 0.75)
  const x0 = Math.max(-180, sw.lng - padLng)
  const x1 = Math.min(180, ne.lng + padLng)
  const y0 = Math.max(-85, sw.lat - padLat)
  const y1 = Math.min(85, ne.lat + padLat)
  if (x1 <= x0 || y1 <= y0) return [WORLD_RING]

  const maxSpan = 45
  const cols = Math.max(1, Math.ceil((x1 - x0) / maxSpan))
  const rows = Math.max(1, Math.ceil((y1 - y0) / maxSpan))
  const paths: Pair[][] = []
  for (let col = 0; col < cols; col++) {
    const left = x0 + ((x1 - x0) * col) / cols
    const right = x0 + ((x1 - x0) * (col + 1)) / cols
    for (let row = 0; row < rows; row++) {
      const bottom = y0 + ((y1 - y0) * row) / rows
      const top = y0 + ((y1 - y0) * (row + 1)) / rows
      paths.push([
        [left, bottom],
        [right, bottom],
        [right, top],
        [left, top],
        [left, bottom],
      ])
    }
  }
  return paths
}

/** 提取区域多边形，每个元素是一组环（第一个为外环） */
function getPolygonRings(geoJson: unknown): number[][][][] {
  const collection = geoJson as RegionCollection
  const polygons: number[][][][] = []
  collection.features?.forEach((feature) => {
    const geometry = feature.geometry
    if (!geometry || !Array.isArray(geometry.coordinates)) return
    if (geometry.type === 'Polygon') {
      polygons.push(geometry.coordinates as number[][][])
      return
    }
    if (geometry.type === 'MultiPolygon') {
      ;(geometry.coordinates as number[][][][]).forEach((rings) => polygons.push(rings))
    }
  })
  return polygons
}

function clearOverlays(): void {
  if (!map) return
  overlays.forEach((overlay) => map?.remove(overlay))
  overlays = []
  maskOverlays = []
  regionOverlays = []
  fitOverlays = []
}

function clearMarkerOverlays(): void {
  markerOverlays.forEach((overlay) => map?.remove(overlay))
  markerOverlays = []
}

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[char] ?? char
  })

/** 生成标记点的 HTML 内容：名称 + 数值气泡，底部圆点落在坐标上 */
function buildMarkerContent(marker: ScreenMapMarker): string {
  const color = marker.color || '#4fd1ff'
  const name = escapeHtml(marker.name ?? '')
  const value = marker.value === undefined || marker.value === null ? '' : escapeHtml(String(marker.value))
  const valueHtml = value
    ? `<span style="color:${color};font-size:12px;font-weight:700;font-family:'DIN Alternate','Helvetica Neue',monospace;">${value}</span>`
    : ''
  return `<div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
    <div style="display:flex;align-items:center;gap:6px;padding:2px 8px;white-space:nowrap;background:rgba(6,18,34,0.85);border:1px solid ${color}66;border-radius:10px;box-shadow:0 0 10px ${color}55;">
      <span style="color:#eaf4ff;font-size:12px;">${name}</span>${valueHtml}
    </div>
    <span style="width:8px;height:8px;border-radius:50%;background:${color};box-shadow:0 0 8px ${color};"></span>
  </div>`
}

/** 绘制数据标记点，覆盖上一次的标记 */
function renderMarkers(markers: ScreenMapMarker[]): void {
  if (!map || !amap) return
  clearMarkerOverlays()
  const instance = map
  const ns = amap
  markers.forEach((marker) => {
    if (!Number.isFinite(marker.lng) || !Number.isFinite(marker.lat)) return
    const overlay = new ns.Marker({
      position: [marker.lng, marker.lat],
      anchor: 'bottom-center',
      zIndex: 120,
      bubble: true,
      content: buildMarkerContent(marker),
    })
    instance.add(overlay)
    markerOverlays.push(overlay)
  })
}

/** 计算区域整体中心点，用于按缩放比例重新定位 */
function getRegionCenter(geoJson: unknown): [number, number] {
  let minLng = 180
  let maxLng = -180
  let minLat = 90
  let maxLat = -90
  getPolygonRings(geoJson).forEach((rings) => {
    rings[0]?.forEach(([lng = 0, lat = 0]) => {
      minLng = Math.min(minLng, lng)
      maxLng = Math.max(maxLng, lng)
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
    })
  })
  if (minLng > maxLng) return [104.2, 35.8]
  return [(minLng + maxLng) / 2, (minLat + maxLat) / 2]
}

/** Douglas-Peucker 抽稀：减少高德矢量多边形顶点，提升拖动/缩放流畅度 */
function simplifyRing(ring: number[][], epsilon: number): number[][] {
  if (ring.length <= 4) return ring
  const keep = new Uint8Array(ring.length)
  keep[0] = 1
  keep[ring.length - 1] = 1
  const epsSq = epsilon * epsilon
  const stack: Array<[number, number]> = [[0, ring.length - 1]]
  while (stack.length > 0) {
    const [start, end] = stack.pop() as [number, number]
    if (end - start < 2) continue
    const a = ring[start] as [number, number]
    const b = ring[end] as [number, number]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const lenSq = dx * dx + dy * dy
    let maxDistSq = 0
    let maxIndex = -1
    for (let i = start + 1; i < end; i++) {
      const p = ring[i] as [number, number]
      const distSq =
        lenSq === 0
          ? (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2
          : (() => {
              const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq))
              return (p[0] - (a[0] + t * dx)) ** 2 + (p[1] - (a[1] + t * dy)) ** 2
            })()
      if (distSq > maxDistSq) {
        maxDistSq = distSq
        maxIndex = i
      }
    }
    if (maxDistSq > epsSq && maxIndex > 0) {
      keep[maxIndex] = 1
      stack.push([start, maxIndex], [maxIndex, end])
    }
  }
  return ring.filter((_, index) => keep[index] === 1)
}

/** 按环的跨度自适应抽稀阈值，兼顾小行政区细节与大区域性能 */
function adaptiveEpsilon(ring: number[][]): number {
  let minLng = Infinity
  let maxLng = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const point of ring) {
    const lng = point[0] ?? 0
    const lat = point[1] ?? 0
    if (lng < minLng) minLng = lng
    if (lng > maxLng) maxLng = lng
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }
  return Math.max(0.02, Math.max(maxLng - minLng, maxLat - minLat) * 0.005)
}

function ringArea(ring: number[][]): number {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i] as [number, number]
    const b = ring[(i + 1) % ring.length] as [number, number]
    sum += a[0] * b[1] - b[0] * a[1]
  }
  return Math.abs(sum) / 2
}

/** 精简后的区域外环按区域缓存；过滤微小岛礁并按跨度抽稀，区域与遮罩共享以确保边界贴合 */
const baseRegionCache = new Map<string, number[][][]>()

function getBaseRings(region: string, geoJson: unknown): number[][][] {
  const cached = baseRegionCache.get(region)
  if (cached) return cached
  const outerRings = getPolygonRings(geoJson)
    .map((rings) => rings[0])
    .filter((ring): ring is number[][] => Array.isArray(ring) && ring.length > 2)
  const totalArea = outerRings.reduce((sum, ring) => sum + ringArea(ring), 0)
  const rings = outerRings
    .filter((ring) => ringArea(ring) >= totalArea * 0.0002)
    .map((ring) => simplifyRing(ring, adaptiveEpsilon(ring)))
  baseRegionCache.set(region, rings)
  return rings
}

/** 按当前视野重建分块遮罩覆盖物 */
function rebuildMaskOverlays(config: ResolvedMapVisualOptions): void {
  if (!map || !amap) return
  const instance = map
  const ns = amap
  maskOverlays.forEach((overlay) => {
    instance.remove(overlay)
    const index = overlays.indexOf(overlay)
    if (index >= 0) overlays.splice(index, 1)
  })
  maskOverlays = []
  if (!config.maskEnabled || config.maskOpacity <= 0) return
  getViewportMaskPaths(instance).forEach((path) => {
    const mask = new ns.Polygon({
      path,
      fillColor: config.maskColor,
      fillOpacity: config.maskOpacity,
      strokeWeight: 0,
      bubble: true,
      zIndex: 60,
    })
    instance.add(mask)
    overlays.push(mask)
    maskOverlays.push(mask)
  })
}

/** 按视野范围绘制区域外遮罩，并适配区域视野 */
function renderRegion(needFitView = false): void {
  if (!map || !amap || !currentGeoJson) return
  const instance = map
  const ns = amap
  const config = visual.value
  const style = getMapStyle(config.mapStyle)
  clearOverlays()

  rebuildMaskOverlays(config)

  // 面填充与边界合并为单个多边形，覆盖物数量减半；使用缓存的精简外环
  if (config.showArea || config.showBorder) {
    getBaseRings(currentRegion, currentGeoJson).forEach((outerRing) => {
      if (outerRing.length < 3) return
      const polygon = new ns.Polygon({
        path: outerRing,
        fillColor: config.showArea ? style.fillColor : 'transparent',
        fillOpacity: config.showArea ? style.fillOpacity : 0,
        strokeColor: config.showBorder ? style.strokeColor : 'transparent',
        strokeOpacity: config.showBorder ? style.strokeOpacity : 0,
        strokeWeight: config.showBorder ? config.borderWidth : 0,
        bubble: true,
        zIndex: 70,
      })
      instance.add(polygon)
      overlays.push(polygon)
      regionOverlays.push(polygon)
      fitOverlays.push(polygon)
    })
  }

  if (needFitView && fitOverlays.length > 0) {
    // 确保视野尺寸已同步后再拟合，否则 0×0 视口会让 setFitView 退化到世界视野
    instance.resize?.()
    instance.setFitView(fitOverlays, true, [40, 40, 40, 40])
    if (Math.abs(config.zoomScale - 1) > 0.01) {
      const baseZoom = instance.getZoom?.() ?? 4
      const targetZoom = Math.min(18, Math.max(2, baseZoom + Math.log2(config.zoomScale)))
      instance.setZoomAndCenter(targetZoom, getRegionCenter(currentGeoJson))
    }
    lastZoomScale = config.zoomScale
    // 视野已变化，同步刷新遮罩覆盖范围
    refreshMaskPath()
  }
}

/** 拖动/缩放结束后按新视野更新遮罩，避免遮罩边缘露出或拖出超大范围 */
function refreshMaskPath(): void {
  rebuildMaskOverlays(visual.value)
}

let currentGeoJson: unknown = null

/** 仅原地更新覆盖物样式，避免调整颜色/线宽/透明度时反复 remove/add 触发 WebGL 重建 */
function applyOverlayStyles(): void {
  if (!map) return
  const config = visual.value
  const style = getMapStyle(config.mapStyle)
  const maskOptions = {
    fillColor: config.maskColor,
    fillOpacity: config.maskOpacity,
  }
  maskOverlays.forEach((overlay) => overlay.setOptions?.(maskOptions))
  const regionOptions = {
    fillColor: config.showArea ? style.fillColor : 'transparent',
    fillOpacity: config.showArea ? style.fillOpacity : 0,
    strokeColor: config.showBorder ? style.strokeColor : 'transparent',
    strokeOpacity: config.showBorder ? style.strokeOpacity : 0,
    strokeWeight: config.showBorder ? config.borderWidth : 0,
  }
  regionOverlays.forEach((overlay) => overlay.setOptions?.(regionOptions))
}

/** 决定覆盖物是否需要增删重建；仅样式参数变化时走 setOptions 轻量路径 */
function structureSignature(config: ResolvedMapVisualOptions): string {
  return [
    config.region,
    config.maskEnabled && config.maskOpacity > 0,
    config.showArea || config.showBorder,
  ].join('|')
}

function overlaySignature(config: ResolvedMapVisualOptions): string {
  return [
    structureSignature(config),
    config.mapStyle,
    config.showArea,
    config.showBorder,
    config.borderWidth,
    config.maskColor,
    config.maskOpacity,
  ].join('|')
}

/** 按帧合并配置变更；仅区域切换/首次加载时重新适配视野，保留用户缩放与拖动状态 */
function scheduleRenderRegion(force = false, fitView = false): void {
  const config = visual.value
  const signature = overlaySignature(config)
  if (!force && signature === lastOverlaySignature) return
  const structureChanged = force || structureSignature(config) !== lastStructureSignature
  lastOverlaySignature = signature
  lastStructureSignature = structureSignature(config)
  if (fitView) pendingFitView = true
  if (renderFrame) cancelAnimationFrame(renderFrame)
  renderFrame = requestAnimationFrame(() => {
    renderFrame = 0
    const shouldFit = pendingFitView
    pendingFitView = false
    if (structureChanged) renderRegion(shouldFit)
    else applyOverlayStyles()
  })
}

/** 缩放比例变化只调整视野，不重建任何覆盖物；按前后比例增量计算，避免连续调整时累积偏移 */
function applyZoomScale(config: ResolvedMapVisualOptions): void {
  if (!map || !fitOverlays.length || Math.abs(config.zoomScale - lastZoomScale) <= 0.01) return
  const ratio = config.zoomScale / (lastZoomScale || 1)
  lastZoomScale = config.zoomScale
  if (Math.abs(ratio - 1) <= 0.01) return
  const baseZoom = map.getZoom?.() ?? 4
  const targetZoom = Math.min(18, Math.max(2, baseZoom + Math.log2(ratio)))
  map.setZoomAndCenter(targetZoom, getRegionCenter(currentGeoJson))
}

async function applyRegion(region: string): Promise<void> {
  if (!map) return
  const token = ++regionToken
  try {
    const geoJson = await loadRegionGeoJson(region)
    if (token !== regionToken || !map) return
    currentGeoJson = geoJson
    currentRegion = region
    scheduleRenderRegion(true, true)
  } catch (error) {
    console.warn(`[big-screen] 区域地图加载失败：${region}`, error)
  }
}

function applyStyle(styleKey: MapStyleKey): void {
  if (!map) return
  map.setMapStyle(getMapStyle(styleKey).amapStyle)
}

function applyInteractions(config: ResolvedMapVisualOptions): void {
  if (!map) return
  const signature = String(config.roam)
  if (signature === lastInteractionsSignature) return
  lastInteractionsSignature = signature
  map.setStatus({
    dragEnable: config.roam,
    zoomEnable: config.roam,
    rotateEnable: config.roam,
    pitchEnable: config.roam,
    doubleClickZoom: config.roam,
    scrollWheel: config.roam,
    keyboardEnable: config.roam,
  })
}

function applyView(config: ResolvedMapVisualOptions): void {
  if (!map || !config.view3D) return
  if (config.pitch !== lastPitch) {
    lastPitch = config.pitch
    map.setPitch(config.pitch)
  }
  if (config.rotation !== lastRotation) {
    lastRotation = config.rotation
    map.setRotation(config.rotation)
  }
}

function destroyMap(): void {
  if (renderFrame) cancelAnimationFrame(renderFrame)
  if (resizeFrame) cancelAnimationFrame(resizeFrame)
  if (maskFrame) cancelAnimationFrame(maskFrame)
  renderFrame = 0
  resizeFrame = 0
  maskFrame = 0
  if (map && viewChangeHandler) {
    map.off?.('moveend', viewChangeHandler)
    map.off?.('zoomend', viewChangeHandler)
  }
  viewChangeHandler = null
  lastSize = { width: 0, height: 0 }
  lastOverlaySignature = ''
  lastStructureSignature = ''
  lastInteractionsSignature = ''
  lastZoomScale = 1
  pendingFitView = false
  resizeObserver?.disconnect()
  resizeObserver = null
  clearMarkerOverlays()
  clearOverlays()
  map?.destroy()
  map = null
  amap = null
  currentGeoJson = null
  currentRegion = ''
  started = false
  loading.value = true
}

async function initMap(): Promise<void> {
  if (!containerRef.value || destroyed) return
  const token = ++initToken
  destroyMap()

  const key = (import.meta.env.VITE_AMAP_KEY ?? '').trim()
  const securityCode = (import.meta.env.VITE_AMAP_SECURITY_CODE ?? '').trim()
  if (!key) {
    loading.value = false
    loadError.value = '未配置高德 Key，请在 .env.development 中设置 VITE_AMAP_KEY'
    return
  }
  if (securityCode) {
    window._AMapSecurityConfig = { securityJsCode: securityCode }
  }

  const config = visual.value
  try {
    amap = await loadAmapSdk(key)
    if (token !== initToken || destroyed || !containerRef.value) return

    map = new amap.Map(containerRef.value, {
      viewMode: config.view3D ? '3D' : '2D',
      zoom: 4,
      center: [104.2, 35.8],
      pitch: config.view3D ? config.pitch : 0,
      rotation: config.view3D ? config.rotation : 0,
      mapStyle: getMapStyle(config.mapStyle).amapStyle,
      // 大屏底图只保留背景/道路/POI，关闭 3D 楼块与室内图，显著降低 WebGL 每帧开销
      features: ['bg', 'road', 'point'],
      showBuildingBlock: false,
      buildingAnimation: false,
      showIndoorMap: false,
      // 由 ResizeObserver 显式触发 resize，关闭高德内置尺寸轮询以降低拖动时的主线程开销
      resizeEnable: false,
      doubleClickZoom: true,
      zooms: [2, 18],
    })
    lastStyle = config.mapStyle
    lastRegion = config.region
    lastView3D = config.view3D
    lastPitch = config.view3D ? config.pitch : 0
    lastRotation = config.view3D ? config.rotation : 0

    const instance = map
    const start = () => {
      if (started || token !== initToken) return
      started = true
      applyInteractions(config)
      applyView(config)
      instance.resize?.()
      void applyRegion(config.region)
      loading.value = false
      loadError.value = ''
      registry?.register(mapApi)
    }
    if (instance.on) instance.on('complete', start)
    else start()

    viewChangeHandler = () => {
      if (maskFrame) cancelAnimationFrame(maskFrame)
      maskFrame = requestAnimationFrame(() => {
        maskFrame = 0
        refreshMaskPath()
      })
    }
    instance.on?.('moveend', viewChangeHandler)
    instance.on?.('zoomend', viewChangeHandler)

    // 按帧合并尺寸变化并跳过重复尺寸，避免布局抖动时频繁触发高德重算画布
    resizeObserver = new ResizeObserver((entries) => {
      const size = entries[0]?.contentRect
      if (!size) return
      if (size.width === lastSize.width && size.height === lastSize.height) return
      lastSize = { width: size.width, height: size.height }
      if (resizeFrame) cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0
        instance.resize?.()
      })
    })
    resizeObserver.observe(containerRef.value)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error)
    loading.value = false
  }
}

function applyOptions(): void {
  if (!map) {
    void initMap()
    return
  }
  const config = visual.value
  // 高德 viewMode 创建后不可切换，3D 视角变更时重建实例
  if (config.view3D !== lastView3D) {
    void initMap()
    return
  }
  if (config.mapStyle !== lastStyle) {
    lastStyle = config.mapStyle
    applyStyle(config.mapStyle)
  }
  applyInteractions(config)
  applyView(config)
  applyZoomScale(config)
  scheduleRenderRegion()

  if (config.region !== lastRegion) {
    lastRegion = config.region
    void applyRegion(config.region)
  }
}

const mapApi: ScreenMapApi = {
  update(options) {
    runtimeOptions.value = { ...runtimeOptions.value, ...options }
    applyOptions()
  },
  reset() {
    runtimeOptions.value = {}
    applyOptions()
  },
  getOptions: () => visual.value,
  getInstance: () => map,
  isAvailable: () => map !== null,
  setMarkers: (markers) => renderMarkers(markers),
  clearMarkers: () => clearMarkerOverlays(),
}

onMounted(() => {
  void initMap()
})

onUnmounted(() => {
  destroyed = true
  registry?.unregister(mapApi)
  destroyMap()
})

watch(
  () => props.options,
  () => {
    applyOptions()
  },
  { deep: true },
)
</script>

<template>
  <div
    class="preset-amap"
    :style="{
      '--map-backdrop': backdropColor,
      '--map-backdrop-opacity': backdropOpacity,
    }"
  >
    <div ref="containerRef" class="map-canvas"></div>
    <div v-if="loading && !loadError" class="map-mask">地图加载中…</div>
    <div v-else-if="loadError" class="map-mask is-error">{{ loadError }}</div>
  </div>
</template>

<style scoped>
/* 缩放画布内按实际显示尺寸渲染地图，抵消外层 scale，避免拖动位移失真与高分辨率重绘卡顿 */
.preset-amap {
  position: relative;
  width: calc(100% * var(--map-render-scale, 1));
  height: calc(100% * var(--map-render-scale, 1));
  transform: scale(var(--map-render-inverse-scale, 1));
  transform-origin: top left;
  min-height: 0;
  overflow: hidden;
  border-radius: 8px;
  /* 按遮罩颜色与透明度混合，透出大屏底色，与遮罩绘制后的效果一致 */
  background: color-mix(
    in srgb,
    var(--map-backdrop) calc(var(--map-backdrop-opacity) * 100%),
    transparent
  );
}

/* 高德容器默认白底，改为透明以免叠加遮罩色或露出白色 */
.preset-amap :deep(.amap-container),
.preset-amap :deep(.amap-maps) {
  background: transparent;
}

.preset-amap::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: '';
  box-shadow: inset 0 0 60px rgb(3 10 20 / 85%);
}

.map-canvas {
  position: absolute;
  inset: 0;
}

.map-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  color: #8fa6c4;
  font-size: 12px;
  text-align: center;
  pointer-events: none;
}

.map-mask.is-error {
  color: #ffb4b4;
}

.preset-amap :deep(.amap-logo),
.preset-amap :deep(.amap-copyright) {
  font-size: 10px;
  opacity: 0.7;
}
</style>
