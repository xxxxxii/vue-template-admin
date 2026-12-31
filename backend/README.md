# vue-template 后端服务

基于 NestJS 12 + TypeORM 的后端，位于仓库 `backend/` 目录，直接对接同仓库的 `vue-template` 前端工程，数据持久化到本地 MySQL。

## 配置

复制 `.env.example` 为 `.env`，填写 MySQL 连接信息：

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=你的MySQL密码
DB_NAME=vue_template
```

启动时会自动执行 `CREATE DATABASE IF NOT EXISTS vue_template`（字符集 utf8mb4），并由 TypeORM 创建数据表：`sys_user`、`sys_role`、`sys_menu`、`sys_big_screen`、`sys_meta`。

## 启动

```sh
cd backend
npm install
npm run start:dev      # 开发模式，默认 http://localhost:3000/api
```

生产构建：`npm run build && npm run start:prod`。也可在同时包含前后端的上级工作区执行 `./start.sh` 同时启动前后端。

## 读取前端工程

首次启动（`sys_meta` 中无 `seeded` 标记）时从同仓库的前端根目录读取种子数据写入 MySQL（默认自动定位；也可用 `.env` 中的 `FRONTEND_PROJECT_DIR` 覆盖，兼容前端与 `backend` 同级的目录布局）：

- `public/screens.json`：大屏及版本配置初始数据
- `docs/**/*.md`：按前端 `src/utils/documentation.ts` 的 slug / 标题规则生成「文档中心」菜单
- 用户、角色、基础菜单与 `src/mock/` 对齐，并额外提供契约中的 `admin / 123456` 演示账号

需要重新初始化时，清空数据库（`DROP DATABASE vue_template;`）后重启即可重新读取前端工程。

## 接口

统一前缀 `/api`，统一响应 `{ "code": 0, "message": "ok", "data": ... }`；登录后在 `Authorization: Bearer <token>` 中携带令牌。业务失败返回 HTTP 200 + 非 0 `code`。

| 模块 | 路径 |
| --- | --- |
| 认证 | `POST /auth/login`、`GET /auth/user-info`、`GET /auth/permissions`、`POST /auth/logout` |
| 用户 | `GET/POST /users`、`PUT/DELETE /users/:id` |
| 角色 | `GET/POST /roles`、`PUT/DELETE /roles/:id` |
| 菜单 | `GET/POST /menus`、`PUT/DELETE /menus/:id` |
| 大屏 | `GET/POST /big-screens`、`PUT /big-screens`、`GET /big-screens/display`、`PUT/DELETE /big-screens/:id`、`PUT /big-screens/:id/versions/:version/publish`、`PUT .../enable` |
| 状态 | `GET /health`（含 MySQL 连接与各表数量） |

错误码与字段详见 `../docs/api-contract.md` 和 `../docs/big-screen-api.md`。

## 前端联调

`vue-template/.env.development` 已设置为 `VITE_USE_MOCK=false`、`VITE_API_BASE_URL=http://localhost:3000/api`、`VITE_BIG_SCREEN_MODE=remote`。后端已开启 CORS；顶栏 Mock 开关仍可切回前端 Mock（其请求走 `/api` 本地中间件）。
