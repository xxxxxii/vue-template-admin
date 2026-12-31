<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowDown, CircleClose, Search } from '@element-plus/icons-vue'
import { getIconComponent, iconComponents, iconNames } from '@/utils/icons'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    placeholder?: string
    disabled?: boolean
    clearable?: boolean
  }>(),
  {
    modelValue: '',
    placeholder: '点击选择图标',
    disabled: false,
    clearable: true,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
}>()

const visible = ref(false)
const keyword = ref('')
const searchInputRef = ref<{ focus: () => void }>()

const filteredIcons = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return q ? iconNames.filter((name) => name.toLowerCase().includes(q)) : iconNames
})

const selectedIcon = computed(() => getIconComponent(props.modelValue))

// 仅用 v-model:visible 控制弹层：若再叠加 @update:visible，编译后会变成数组监听器，
// 不仅触发 el-popover 的 prop 类型警告，还会使其误判为未受控模式
watch(visible, (value) => {
  if (value) nextTick(() => searchInputRef.value?.focus())
  else keyword.value = ''
})

const selectIcon = (name: string) => {
  emit('update:modelValue', name)
  emit('change', name)
  visible.value = false
}

const clear = () => {
  emit('update:modelValue', '')
  emit('change', '')
}
</script>

<template>
  <el-popover
    v-model:visible="visible"
    trigger="click"
    placement="bottom-start"
    :width="360"
    :disabled="disabled"
    popper-class="app-icon-picker__popover"
  >
    <template #reference>
      <div class="app-icon-picker" :class="{ 'is-disabled': disabled }">
        <el-icon v-if="selectedIcon" class="app-icon-picker__selected">
          <component :is="selectedIcon" />
        </el-icon>
        <span v-if="modelValue" class="app-icon-picker__value" :title="modelValue">
          {{ modelValue }}
        </span>
        <span v-else class="app-icon-picker__placeholder">{{ placeholder }}</span>
        <span class="app-icon-picker__suffix">
          <el-icon
            v-if="clearable && modelValue"
            class="app-icon-picker__clear"
            title="清除图标"
            @click.stop="clear"
          >
            <CircleClose />
          </el-icon>
          <el-icon class="app-icon-picker__arrow"><ArrowDown /></el-icon>
        </span>
      </div>
    </template>

    <div class="app-icon-picker__panel">
      <el-input
        ref="searchInputRef"
        v-model="keyword"
        size="small"
        placeholder="搜索图标名称（如 Setting）"
        clearable
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>
      <div class="app-icon-picker__meta">
        <span>共 {{ filteredIcons.length }} 个图标</span>
        <el-button v-if="modelValue" link type="primary" size="small" @click="clear">
          清除已选
        </el-button>
      </div>
      <div class="app-icon-picker__list">
        <button
          v-for="name in filteredIcons"
          :key="name"
          type="button"
          class="app-icon-picker__item"
          :class="{ 'is-active': name === modelValue }"
          :title="name"
          @click="selectIcon(name)"
        >
          <el-icon><component :is="iconComponents[name]" /></el-icon>
        </button>
        <el-empty v-if="!filteredIcons.length" description="无匹配图标" :image-size="48" />
      </div>
    </div>
  </el-popover>
</template>

<style scoped>
.app-icon-picker {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: var(--el-component-size, 32px);
  padding: 0 8px 0 10px;
  border: 1px solid var(--el-input-border-color, var(--el-border-color));
  border-radius: var(--el-input-border-radius, var(--el-border-radius-base));
  background: var(--el-input-bg-color, var(--el-fill-color-blank));
  color: var(--el-input-text-color, var(--el-text-color-regular));
  cursor: pointer;
  transition: border-color 0.2s;
  box-sizing: border-box;
}

.app-icon-picker:hover {
  border-color: var(--el-input-hover-border-color, var(--el-border-color-hover));
}

.app-icon-picker.is-disabled {
  cursor: not-allowed;
  background-color: var(--el-disabled-bg-color);
  color: var(--el-disabled-text-color);
  border-color: var(--el-disabled-border-color);
}

.app-icon-picker__selected {
  flex: none;
  font-size: 16px;
  color: var(--el-color-primary);
}

.app-icon-picker__value,
.app-icon-picker__placeholder {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
}

.app-icon-picker__placeholder {
  color: var(--el-text-color-placeholder);
}

.app-icon-picker__suffix {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  color: var(--el-text-color-placeholder);
}

.app-icon-picker__clear:hover {
  color: var(--el-text-color-secondary);
}

.app-icon-picker__panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.app-icon-picker__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.app-icon-picker__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(36px, 1fr));
  gap: 6px;
  max-height: 240px;
  overflow-y: auto;
  padding: 2px;
}

.app-icon-picker__item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 1;
  padding: 0;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-blank);
  color: var(--el-text-color-regular);
  font-size: 17px;
  cursor: pointer;
  transition: all 0.15s;
}

.app-icon-picker__item:hover {
  border-color: var(--el-color-primary-light-5);
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

.app-icon-picker__item.is-active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}
</style>
