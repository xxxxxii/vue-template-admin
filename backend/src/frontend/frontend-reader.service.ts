import { Injectable, Logger } from '@nestjs/common'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

import type { BigScreen, MenuItem } from '../common/types'

/**
 * 读取同仓库（或同级）vue-template 前端工程的静态资料和文档，
 * 保证后端的菜单、文档中心和大屏初始数据与前端保持一致。
 */
@Injectable()
export class FrontendReaderService {
  private readonly logger = new Logger(FrontendReaderService.name)
  readonly frontendDir: string

  constructor() {
    const configured = process.env.FRONTEND_PROJECT_DIR
    if (configured) {
      this.frontendDir = resolve(configured)
    } else {
      // backend/ 位于前端仓库根目录时：dist/frontend 或 src/frontend 向上三级即仓库根目录
      const repoLayout = resolve(__dirname, '../../..')
      // 兼容 backend 与 vue-template 同级目录的旧布局
      const siblingLayout = resolve(__dirname, '../../../vue-template')
      this.frontendDir = [repoLayout, siblingLayout].find((dir) =>
        existsSync(join(dir, 'package.json')),
      ) ?? repoLayout
    }
    if (!existsSync(this.frontendDir)) {
      this.logger.warn(`未找到前端工程目录：${this.frontendDir}，将使用空的前端种子数据`)
    }
  }

  getFrontendPackage(): { name: string; version: string } {
    const pkgPath = join(this.frontendDir, 'package.json')
    if (!existsSync(pkgPath)) return { name: 'vue-template', version: 'unknown' }
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
        name?: string
        version?: string
      }
      return { name: pkg.name ?? 'vue-template', version: pkg.version ?? 'unknown' }
    } catch {
      return { name: 'vue-template', version: 'unknown' }
    }
  }

  /** 扫描 docs/**\/*.md，与前端 src/utils/documentation.ts 的 slug / 标题规则一致 */
  readDocumentationMenus(): MenuItem[] {
    const docsDir = join(this.frontendDir, 'docs')
    if (!existsSync(docsDir)) return []

    const files: string[] = []
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry)
        if (statSync(full).isDirectory()) walk(full)
        else if (entry.toLowerCase().endsWith('.md')) files.push(full)
      }
    }
    walk(docsDir)

    return files
      .map((file) => {
        const relative = file.slice(docsDir.length + 1).replace(/\\/g, '/')
        const slug = relative
          .replace(/\.md$/i, '')
          .split('/')
          .map((segment) => encodeURIComponent(segment))
          .join('/')
        const fileName = relative.split('/').pop() ?? relative
        const content = readFileSync(file, 'utf8')
        const title = content.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? fileName.replace(/\.md$/i, '')
        return { slug, title }
      })
      .sort((a, b) => a.slug.localeCompare(b.slug))
      .map((doc, index) => ({
        id: 300 + index,
        parentId: 9,
        title: doc.title,
        path: `/docs/${doc.slug}`,
        icon: '',
        permission: `docs:${doc.slug.replaceAll('/', ':')}`,
        type: 'menu' as const,
        sort: index + 1,
        status: 1,
      }))
  }

  /** 读取前端 public/screens.json 作为大屏初始数据 */
  readBigScreens(): BigScreen[] {
    const file = join(this.frontendDir, 'public/screens.json')
    if (!existsSync(file)) return []
    try {
      const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
      return Array.isArray(parsed) ? (parsed as BigScreen[]) : []
    } catch (error) {
      this.logger.warn(`读取 ${file} 失败：${(error as Error).message}`)
      return []
    }
  }
}
