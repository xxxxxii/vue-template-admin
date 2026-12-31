<script setup lang="ts">
import { computed } from 'vue'

import type { MenuItem } from '@/api/types'
import { useI18n } from '@/locales'
import { getIconComponent } from '@/utils/icons'

const props = defineProps<{
  item: MenuItem
}>()

const { t } = useI18n()
const title = computed(() => t(props.item.title))
const icon = computed(() => getIconComponent(props.item.icon))

/** 后端菜单树已过滤按钮与无权限节点，这里仅做兜底 */
const visibleChildren = computed(() => props.item.children ?? [])

/**
 * 目录始终渲染为可展开子菜单；普通菜单若仅有一个可见子菜单（非目录）则扁平展示
 */
const singleChild = computed<MenuItem | null>(() => {
  if (props.item.type === 'catalog') return null
  return visibleChildren.value.length === 1 ? (visibleChildren.value[0] ?? null) : null
})

const singleChildTitle = computed(() => t(singleChild.value?.title || props.item.title))
const singleChildIcon = computed(() => getIconComponent(singleChild.value?.icon))

const isSubMenu = computed(
  () => visibleChildren.value.length > 1 || (props.item.type === 'catalog' && visibleChildren.value.length > 0),
)

const subMenuIndex = computed(() => props.item.path || `menu-${props.item.id}`)
</script>

<template>
  <!-- 多级菜单：递归渲染子项 -->
  <el-sub-menu v-if="isSubMenu" :index="subMenuIndex">
    <template #title>
      <el-icon v-if="icon">
        <component :is="icon" />
      </el-icon>
      <span class="sidebar-item__label" :title="title">{{ title }}</span>
    </template>
    <SidebarItem v-for="child in visibleChildren" :key="child.id" :item="child" />
  </el-sub-menu>

  <!-- 单个可见子路由：扁平为菜单项，优先展示子项信息 -->
  <el-menu-item v-else-if="singleChild" :index="singleChild.path">
    <el-icon v-if="singleChildIcon || icon">
      <component :is="singleChildIcon || icon" />
    </el-icon>
    <template #title>
      <span class="sidebar-item__label" :title="singleChildTitle">{{ singleChildTitle }}</span>
    </template>
  </el-menu-item>

  <!-- 叶子菜单 -->
  <el-menu-item v-else :index="item.path">
    <el-icon v-if="icon">
      <component :is="icon" />
    </el-icon>
    <template #title>
      <span class="sidebar-item__label" :title="title">{{ title }}</span>
    </template>
  </el-menu-item>
</template>

<style scoped>
.sidebar-item__label {
  display: block;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
