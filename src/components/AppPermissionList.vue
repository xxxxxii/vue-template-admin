<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowDown, Search } from '@element-plus/icons-vue'
import type { MenuItem, MenuType } from '@/api/types'

/** 末级权限项（树的最叶子节点） */
interface LeafItem {
  id: number
  title: string
  permission: string
  type: MenuType
  fullPath: string
}

/** 同一父节点下的末级权限集合，横向平铺为一行 */
interface LeafGroup {
  id: number
  /** 组标题（父节点名）；与分区同名或为顶级叶子时为空，避免重复 */
  title: string
  leafIds: number[]
  leaves: LeafItem[]
}

/** 树形分区（顶层节点），可折叠 */
interface Section {
  id: number
  title: string
  groups: LeafGroup[]
  leafIds: number[]
}

const props = withDefaults(
  defineProps<{
    data: MenuItem[]
    modelValue?: number[]
    /** 列表视口最大高度（px） */
    height?: number
  }>(),
  {
    modelValue: () => [],
    height: 380,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: number[]): void
}>()

// 树 -> 分区（顶层节点）-> 组（叶子直接父节点）-> 末级叶子平铺；parentMap 供保存时补齐祖先
const flattenState = computed(() => {
  const parentMap = new Map<number, number>()
  const titleMap = new Map<number, string>()

  const collectLeaves = (list: MenuItem[], prefix: string): LeafItem[] => {
    const leaves: LeafItem[] = []
    list.forEach((item) => {
      const fullPath = prefix ? `${prefix} / ${item.title}` : item.title
      parentMap.set(item.id, item.parentId)
      titleMap.set(item.id, item.title)
      if (item.children?.length) {
        leaves.push(...collectLeaves(item.children, fullPath))
      } else {
        leaves.push({
          id: item.id,
          title: item.title,
          permission: item.permission,
          type: item.type,
          fullPath,
        })
      }
    })
    return leaves
  }

  const sectionList = props.data.map<Section>((top) => {
    const leaves = collectLeaves([top], '')
    const groupMap = new Map<number, LeafGroup>()
    leaves.forEach((leaf) => {
      const parentId = parentMap.get(leaf.id) ?? 0
      let group = groupMap.get(parentId)
      if (!group) {
        const parentTitle = parentId === top.id || parentId === 0 ? '' : (titleMap.get(parentId) ?? '')
        group = { id: parentId || leaf.id, title: parentTitle, leafIds: [], leaves: [] }
        groupMap.set(parentId, group)
      }
      group.leaves.push(leaf)
      group.leafIds.push(leaf.id)
    })
    return {
      id: top.id,
      title: top.title,
      groups: [...groupMap.values()],
      leafIds: leaves.map((leaf) => leaf.id),
    }
  })

  return { sections: sectionList, parentMap }
})

const sections = computed(() => flattenState.value.sections)

const toLeafIds = (ids: number[]) => {
  const leafIds = new Set(sections.value.flatMap((section) => section.leafIds))
  return ids.filter((id) => leafIds.has(id))
}

const checked = ref(new Set<number>(toLeafIds(props.modelValue)))

// 外部（如重新打开授权弹窗）传入新的授权数据时同步；自身 emit 引起的回写直接跳过
watch(
  () => props.modelValue,
  (value) => {
    const next = toLeafIds(value)
    if (next.length === checked.value.size && next.every((id) => checked.value.has(id))) return
    checked.value = new Set(next)
  },
)

const keyword = ref('')
const typeFilter = ref<MenuType | ''>('')
const viewportRef = ref<HTMLElement>()

const matchLeaf = (leaf: LeafItem, q: string) => {
  if (typeFilter.value && leaf.type !== typeFilter.value) return false
  if (!q) return true
  return leaf.fullPath.toLowerCase().includes(q) || leaf.permission.toLowerCase().includes(q)
}

const filteredSections = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return sections.value
    .map((section) => ({
      ...section,
      groups: section.groups
        .map((group) => ({ ...group, leaves: group.leaves.filter((leaf) => matchLeaf(leaf, q)) }))
        .filter((group) => group.leaves.length),
    }))
    .filter((section) => section.groups.length)
})

const totalLeafCount = computed(() =>
  sections.value.reduce((count, section) => count + section.leafIds.length, 0),
)

// 折叠状态：分区与中间层级组可折叠，末级平铺叶子不单独折叠；
// 叶子数量很大时默认折叠全部分区，避免首屏渲染过多 DOM
const collapsed = ref(new Set<string>())

const sectionKey = (id: number) => `s${id}`
const groupKey = (sectionId: number, groupId: number) => `s${sectionId}-g${groupId}`

watch(
  sections,
  (next) => {
    collapsed.value =
      totalLeafCount.value > 300 ? new Set(next.map((section) => sectionKey(section.id))) : new Set()
  },
  { immediate: true },
)

const toggleCollapse = (key: string) => {
  const next = new Set(collapsed.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  collapsed.value = next
}

const resetScroll = () => {
  if (viewportRef.value) viewportRef.value.scrollTop = 0
}

watch(filteredSections, resetScroll)

const emitChange = (next: Set<number>) => {
  checked.value = next
  // 补齐祖先 id：父级菜单的路由权限标识（如 system:user）依赖这些 id 派生
  const result = new Set<number>(next)
  const { parentMap } = flattenState.value
  next.forEach((id) => {
    let parentId = parentMap.get(id) ?? 0
    while (parentId) {
      result.add(parentId)
      parentId = parentMap.get(parentId) ?? 0
    }
  })
  emit('update:modelValue', [...result].sort((a, b) => a - b))
}

const toggleMany = (ids: number[], value: boolean) => {
  const next = new Set(checked.value)
  ids.forEach((id) => (value ? next.add(id) : next.delete(id)))
  emitChange(next)
}

const toggleLeaf = (leaf: LeafItem, value: boolean) => toggleMany([leaf.id], value)

const allSelected = (ids: number[]) => ids.every((id) => checked.value.has(id))
const someSelected = (ids: number[]) => ids.some((id) => checked.value.has(id))

const selectAll = () => toggleMany(sections.value.flatMap((section) => section.leafIds), true)
const clearAll = () => emitChange(new Set())
</script>

<template>
  <div class="perm-flat-list">
    <div class="perm-flat-list__toolbar">
      <el-input
        v-model="keyword"
        size="small"
        clearable
        placeholder="搜索名称 / 路径 / 权限标识"
        class="perm-flat-list__search"
      >
        <template #prefix><el-icon><Search /></el-icon></template>
      </el-input>
      <el-select v-model="typeFilter" size="small" class="perm-flat-list__type">
        <el-option label="全部类型" value="" />
        <el-option label="目录" value="catalog" />
        <el-option label="菜单" value="menu" />
        <el-option label="按钮" value="button" />
      </el-select>
      <el-button size="small" @click="selectAll">全选</el-button>
      <el-button size="small" @click="clearAll">清空</el-button>
    </div>

    <div class="perm-flat-list__summary">
      <span>已选 {{ checked.size }} / 共 {{ totalLeafCount }} 项末级权限</span>
      <span v-if="filteredSections.length !== sections.length">部分分区被搜索隐藏</span>
    </div>

    <div ref="viewportRef" class="perm-flat-list__viewport" :style="{ maxHeight: `${height}px` }">
      <template v-for="section in filteredSections" :key="section.id">
        <div class="perm-flat-list__section" @click="toggleCollapse(sectionKey(section.id))">
          <el-icon
            class="perm-flat-list__arrow"
            :class="{ 'is-collapsed': collapsed.has(sectionKey(section.id)) }"
          >
            <ArrowDown />
          </el-icon>
          <el-checkbox
            :model-value="allSelected(section.leafIds)"
            :indeterminate="!allSelected(section.leafIds) && someSelected(section.leafIds)"
            @change="(value) => toggleMany(section.leafIds, Boolean(value))"
            @click.stop
          />
          <span class="perm-flat-list__section-title">{{ section.title }}</span>
          <span class="perm-flat-list__count">{{ section.leafIds.length }} 项</span>
        </div>

        <template v-if="!collapsed.has(sectionKey(section.id))">
          <div v-for="group in section.groups" :key="group.id" class="perm-flat-list__group">
            <div
              v-if="group.title"
              class="perm-flat-list__group-head"
              @click="toggleCollapse(groupKey(section.id, group.id))"
            >
              <el-icon
                class="perm-flat-list__arrow perm-flat-list__arrow--sm"
                :class="{ 'is-collapsed': collapsed.has(groupKey(section.id, group.id)) }"
              >
                <ArrowDown />
              </el-icon>
              <el-checkbox
                :model-value="allSelected(group.leafIds)"
                :indeterminate="!allSelected(group.leafIds) && someSelected(group.leafIds)"
                @change="(value) => toggleMany(group.leafIds, Boolean(value))"
                @click.stop
              />
              <span class="perm-flat-list__group-title">{{ group.title }}</span>
            </div>
            <div
              v-if="!group.title || !collapsed.has(groupKey(section.id, group.id))"
              class="perm-flat-list__leaves"
            >
              <el-checkbox
                v-for="leaf in group.leaves"
                :key="leaf.id"
                :model-value="checked.has(leaf.id)"
                size="small"
                class="perm-flat-list__leaf"
                :title="leaf.permission ? `${leaf.fullPath}（${leaf.permission}）` : leaf.fullPath"
                @change="(value) => toggleLeaf(leaf, Boolean(value))"
              >
                {{ leaf.title }}
              </el-checkbox>
            </div>
          </div>
        </template>
      </template>
      <el-empty
        v-if="!filteredSections.length"
        description="无匹配权限项"
        :image-size="56"
        class="perm-flat-list__empty"
      />
    </div>
  </div>
</template>

<style scoped>
.perm-flat-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.perm-flat-list__toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.perm-flat-list__search {
  flex: 1;
  min-width: 0;
}

.perm-flat-list__type {
  width: 110px;
  flex: none;
}

.perm-flat-list__summary {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.perm-flat-list__viewport {
  overflow-y: auto;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  padding: 4px 12px;
}

.perm-flat-list__section {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 0;
  cursor: pointer;
  user-select: none;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.perm-flat-list__section-title {
  font-weight: 600;
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.perm-flat-list__count {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.perm-flat-list__arrow {
  color: var(--el-text-color-secondary);
  transition: transform 0.2s;
}

.perm-flat-list__arrow.is-collapsed {
  transform: rotate(-90deg);
}

.perm-flat-list__arrow--sm {
  font-size: 12px;
}

.perm-flat-list__group {
  padding: 6px 0 6px 22px;
}

.perm-flat-list__group + .perm-flat-list__group {
  border-top: 1px dashed var(--el-border-color-lighter);
}

.perm-flat-list__group-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  cursor: pointer;
  user-select: none;
}

.perm-flat-list__group-title {
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.perm-flat-list__leaves {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
}

.perm-flat-list__leaf :deep(.el-checkbox__label) {
  font-size: 12px;
  padding-left: 6px;
}
</style>
